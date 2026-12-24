import { getSupabaseServiceClient } from "@/lib/supabase/serviceClient";
import { timingSafeEqual } from "node:crypto";
import { z } from "zod";

export const runtime = "nodejs";

const bucketName = "market-radar-sessions";
const id = z.string().uuid();
const account = z.object({
  id, name: z.string().trim().min(1).max(60),
  telegramId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  session: z.string().min(100).max(8192).regex(/^gAAAA[A-Za-z0-9_-]+={0,2}$/)
});
const command = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list") }),
  z.object({ action: z.literal("get"), id }),
  z.object({ action: z.literal("put"), account }),
  z.object({ action: z.literal("remove"), id })
]);

type StorageError = { message: string; statusCode?: string | number; status?: string | number } | null;

function missing(error: StorageError) {
  return error && (String(error.statusCode ?? error.status) === "404" || /^(bucket|object) (not found|does not exist)$/i.test(error.message));
}

function json(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const secret = process.env.HOSTED_RADAR_TOKEN?.trim();
  const owner = request.headers.get("x-radar-owner") ?? "";
  const authorization = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret ?? ""}`);
  if (!secret || secret.length < 32 || !/^[0-9a-f]{64}$/.test(owner) ||
    authorization.length !== expected.length || !timingSafeEqual(authorization, expected)) {
    return json({ error: "Máy quét chưa được xác thực." }, 401);
  }
  const parsed = command.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Yêu cầu lưu phiên không hợp lệ." }, 400);

  try {
    const storage = getSupabaseServiceClient().storage;
    const input = parsed.data;
    let container = await storage.getBucket(bucketName);
    if (missing(container.error)) {
      if (input.action === "list") return json({ accounts: [] });
      if (input.action === "get") return json({ account: null });
      if (input.action === "remove") return json({ ok: true });
      await storage.createBucket(bucketName, { public: false, fileSizeLimit: 16384, allowedMimeTypes: ["application/json"] });
      container = await storage.getBucket(bucketName);
    }
    if (container.error || container.data?.public !== false) throw new Error("Private bucket unavailable");
    const store = storage.from(bucketName);
    const key = (accountId: string) => `${owner}/${accountId}.json`;
    const read = async (accountId: string) => {
      const { data, error } = await store.download(key(accountId));
      if (missing(error)) return null;
      if (error || !data) throw new Error("Session unavailable");
      const decoded = account.parse(JSON.parse(await data.text()));
      if (decoded.id !== accountId) throw new Error("Invalid session identifier");
      return decoded;
    };

    if (input.action === "get") return json({ account: await read(input.id) });
    if (input.action === "put") {
      const payload = new Blob([JSON.stringify(input.account)], { type: "application/json" });
      const { error } = await store.upload(key(input.account.id), payload, { upsert: true });
      if (error) throw error;
      return json({ ok: true });
    }
    if (input.action === "remove") {
      const { error } = await store.remove([key(input.id)]);
      if (error && !missing(error)) throw error;
      return json({ ok: true });
    }

    const accounts: { id: string; name: string; telegramId: number }[] = [];
    for (let offset = 0; ; offset += 25) {
      const { data, error } = await store.list(owner, { limit: 25, offset, sortBy: { column: "name", order: "asc" } });
      if (error || !data) throw new Error("Cannot list sessions");
      const fetched = await Promise.all(data.flatMap((entry) => {
        const candidate = entry.name.replace(/\.json$/, "");
        return entry.name.endsWith(".json") && id.safeParse(candidate).success ? [read(candidate)] : [];
      }));
      for (const item of fetched) {
        if (item) accounts.push({ id: item.id, name: item.name, telegramId: item.telegramId });
      }
      if (data.length < 25) break;
    }
    accounts.sort((a, b) => a.name.localeCompare(b.name, "vi") || a.id.localeCompare(b.id));
    return json({ accounts });
  } catch {
    return json({ error: "Kho lưu phiên Telegram riêng tư trên Supabase chưa sẵn sàng." }, 503);
  }
}
