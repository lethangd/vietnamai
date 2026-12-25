import { getSupabaseServiceClient } from "@/lib/supabase/serviceClient";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const sourceId = z.string().max(150).regex(/^(?:-?[1-9]\d{0,19}|topic:https:\/\/t\.me\/(?:[a-z][a-z0-9_]{3,31}|c\/[1-9]\d*)\/[1-9]\d*)$/i);
export const radarAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("list"), includePrivate: z.boolean().optional() }),
  z.object({ action: z.literal("scan"), product: z.string().trim().min(2).max(100), sources: z.array(sourceId).min(1) })
]);

const nonNegative = z.number().int().nonnegative();
const progress = z.object({ type: z.literal("progress"), completed: nonNegative, total: nonNegative, name: z.string() });
const result = z.object({ type: z.enum(["catalog", "report", "error"]) }).passthrough();
const jobId = z.string().uuid();
export const accountId = z.union([z.literal("default"), z.string().uuid()]);
const accountCatalog = z.array(z.object({ id: accountId, name: z.string().trim().min(1).max(60) })).max(100);
const workerAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("claim"), accounts: accountCatalog.optional() }),
  z.object({ action: z.literal("heartbeat"), id: jobId, progress: progress.optional() }),
  z.object({ action: z.literal("part"), id: jobId, part: nonNegative, offers: z.array(z.unknown()).max(500) }),
  z.object({ action: z.literal("finish"), id: jobId, parts: nonNegative, result })
]);

type RadarAction = z.infer<typeof radarAction>;
type WorkerAction = z.infer<typeof workerAction>;
type DatabaseError = { code: string } | null;

const jobs = "market_radar_jobs";
const parts = "market_radar_job_parts";
const workers = "market_radar_workers";
const after = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();
const json = (body: object, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

function databaseError(error: DatabaseError) {
  if (error?.code === "42P01" || error?.code === "PGRST205") {
    return json({ error: "Hãy chạy hai migration Market Radar trên Supabase (market_radar_queue.sql và market_radar_workers.sql)." }, 503);
  }
  return json({ error: "Không truy cập được hàng đợi Market Radar. Kiểm tra cấu hình Supabase của VietNamAI." }, 503);
}

export function radarWorkerSecret() {
  const value = process.env.MARKET_RADAR_WORKER_TOKEN?.trim();
  return value && value.length >= 32 ? value : null;
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function listRadarWorkers(email: string, direct: boolean) {
  const db = getSupabaseServiceClient();
  const { data, error } = await db.from(workers).select("id,name,last_seen_at,accounts")
    .eq("owner_email", email).is("revoked_at", null).order("created_at");
  return error ? databaseError(error) : json({ workers: data, direct });
}

export async function changeRadarWorkers(email: string, input: unknown) {
  const action = z.discriminatedUnion("action", [
    z.object({ action: z.literal("create"), name: z.string().trim().min(1).max(60) }),
    z.object({ action: z.literal("revoke"), id: jobId })
  ]).safeParse(input);
  if (!action.success) return json({ error: "Nhập tên máy quét hoặc chọn kết nối hợp lệ." }, 400);
  const db = getSupabaseServiceClient();
  if (action.data.action === "create") {
    const token = `vr_${randomBytes(32).toString("base64url")}`;
    const { data, error } = await db.from(workers).insert({ owner_email: email, name: action.data.name,
      token_hash: tokenHash(token) }).select("id,name,last_seen_at,accounts").single();
    return error ? databaseError(error) : json({ worker: data, token }, 201);
  }
  const { data, error } = await db.from(workers).update({ revoked_at: after(0) })
    .eq("owner_email", email).eq("id", action.data.id).is("revoked_at", null).select("id").maybeSingle();
  if (error) return databaseError(error);
  return data ? json({ ok: true }) : json({ error: "Không tìm thấy kết nối đang hoạt động." }, 404);
}

export async function enqueueRadar(email: string, request: RadarAction, selection?: { workerId: string; accountId: string }) {
  const db = getSupabaseServiceClient();
  if (selection) {
    const worker = await db.from(workers).select("accounts,last_seen_at").eq("id", selection.workerId)
      .eq("owner_email", email).is("revoked_at", null).maybeSingle();
    if (worker.error) return databaseError(worker.error);
    if (!worker.data) return json({ error: "Kết nối máy quét không còn khả dụng." }, 404);
    if (!worker.data.last_seen_at || Date.now() - Date.parse(worker.data.last_seen_at) > 45_000) {
      return json({ error: "Máy quét đang ngoại tuyến. Hãy mở Chay-Worker-Radar.cmd trên máy đó." }, 409);
    }
    const accounts = accountCatalog.safeParse(worker.data.accounts);
    if (!accounts.success || !accounts.data.some((account) => account.id === selection.accountId)) {
      return json({ error: "Tài khoản Telegram này chưa có trên máy quét. Hãy làm mới danh sách." }, 409);
    }
  }
  const cleanup = await db.from(jobs).delete().lte("expires_at", after(0));
  if (cleanup.error) return databaseError(cleanup.error);
  const { data, error } = await db.from(jobs).insert({
    owner_email: email, request: selection ? { ...request, accountId: selection.accountId } : request,
    ...(selection ? { worker_id: selection.workerId } : {}), expires_at: after(90)
  }).select("id").single();
  if (error?.code === "23505") return json({ error: "Đang có yêu cầu đọc Telegram. Hãy đợi lượt đó hoàn thành." }, 409);
  if (error || !data) return databaseError(error);
  return json({ jobId: data.id }, 202);
}

export async function readRadar(email: string, url: string) {
  const query = new URL(url).searchParams;
  const id = jobId.safeParse(query.get("job"));
  const part = query.get("part");
  if (!id.success || (part !== null && !/^(0|[1-9]\d{0,7})$/.test(part))) return json({ error: "Yêu cầu không hợp lệ." }, 400);

  const db = getSupabaseServiceClient();
  const { data, error } = await db.from(jobs).select("state,progress,result,parts,expires_at")
    .eq("owner_email", email).eq("id", id.data).maybeSingle();
  if (error) return databaseError(error);
  if (!data) return json({ error: "Yêu cầu đã hết hạn hoặc không còn tồn tại." }, 404);
  if (Date.parse(data.expires_at) <= Date.now()) {
    const error = data.state === "queued"
      ? "Máy quét chưa nhận yêu cầu. Kiểm tra Chay-Worker-Radar.cmd đang mở trên máy Windows."
      : "Kết nối với máy quét đã hết hạn. Hãy thử lại.";
    return json({ error }, 410);
  }
  if (part === null) return json({ state: data.state, progress: data.progress, result: data.result, parts: data.parts });
  if (data.state !== "done" || Number(part) >= data.parts) return json({ error: "Phần kết quả chưa sẵn sàng." }, 404);

  const chunk = await db.from(parts).select("offers").eq("job_id", id.data).eq("part", Number(part)).maybeSingle();
  if (chunk.error) return databaseError(chunk.error);
  return chunk.data ? json(chunk.data) : json({ error: "Không tìm thấy phần kết quả." }, 404);
}

async function claimJob(db: ReturnType<typeof getSupabaseServiceClient>, workerId: string | null) {
  const filter = workerId ? "eq" : "is";
  const worker = workerId ?? "null";
  const next = await db.from(jobs).select("id,request").filter("worker_id", filter, worker).eq("state", "queued")
    .gt("expires_at", after(0)).order("created_at").limit(1).maybeSingle();
  if (next.error) return databaseError(next.error);
  if (!next.data) return json({ job: null });
  const { data, error } = await db.from(jobs).update({ state: "running", expires_at: after(120) }).filter("worker_id", filter, worker)
    .eq("id", next.data.id).eq("state", "queued").gt("expires_at", after(0)).select("id,request").maybeSingle();
  return error ? databaseError(error) : json({ job: data });
}

async function updateJob(db: ReturnType<typeof getSupabaseServiceClient>, workerId: string | null, action: Exclude<WorkerAction, { action: "claim" }>) {
  const missing = () => json({ error: "Yêu cầu đã hết hạn hoặc đã hoàn thành." }, 409);
  const filter = workerId ? "eq" : "is";
  const worker = workerId ?? "null";
  const active = await db.from(jobs).select("id").filter("worker_id", filter, worker).eq("id", action.id).eq("state", "running")
    .gt("expires_at", after(0)).maybeSingle();
  if (active.error) return databaseError(active.error);
  if (!active.data) return missing();
  if (action.action === "part") {
    const { error } = await db.from(parts).upsert({ job_id: action.id, part: action.part, offers: action.offers });
    return error ? databaseError(error) : json({ ok: true });
  }
  if (action.action === "finish" && action.parts) {
    const { error, count } = await db.from(parts).select("part", { count: "exact", head: true })
      .eq("job_id", action.id).lt("part", action.parts);
    if (error) return databaseError(error);
    if (count !== action.parts) return json({ error: "Kết quả chưa được tải lên đầy đủ." }, 409);
  }
  const change = action.action === "heartbeat"
    ? { expires_at: after(120), ...(action.progress ? { progress: action.progress } : {}) }
    : { state: "done", expires_at: after(1800), result: action.result, parts: action.parts };
  const { data, error } = await db.from(jobs).update(change).filter("worker_id", filter, worker).eq("id", action.id)
    .eq("state", "running").gt("expires_at", after(0)).select("id").maybeSingle();
  if (error) return databaseError(error);
  return data ? json({ ok: true }) : missing();
}

export async function runRadarWorkerRequest(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const secret = radarWorkerSecret();
  const expected = Buffer.from(secret ?? "");
  const actual = Buffer.from(token);
  const legacy = !!secret && actual.length === expected.length && timingSafeEqual(actual, expected);
  if (!legacy && !/^vr_[\w-]{43}$/.test(token)) return json({ error: "Mã máy quét không hợp lệ." }, 401);
  const parsed = workerAction.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Yêu cầu từ máy quét không hợp lệ." }, 400);
  const db = getSupabaseServiceClient();
  let id: string | null = null;
  if (!legacy) {
    const connection = await db.from(workers).select("id").eq("token_hash", tokenHash(token)).is("revoked_at", null).maybeSingle();
    if (connection.error) return databaseError(connection.error);
    if (!connection.data) return json({ error: "Kết nối máy quét đã bị ngắt hoặc mã không khớp." }, 401);
    id = connection.data.id;
    if (parsed.data.action === "claim" || parsed.data.action === "heartbeat") {
      const accountData = parsed.data.action === "claim" && parsed.data.accounts ? { accounts: parsed.data.accounts } : {};
      const update = await db.from(workers).update({ ...accountData, last_seen_at: after(0) })
        .eq("id", id).is("revoked_at", null).select("id").maybeSingle();
      if (update.error) return databaseError(update.error);
      if (!update.data) return json({ error: "Kết nối máy quét đã bị ngắt." }, 401);
    }
  }
  return parsed.data.action === "claim" ? claimJob(db, id) : updateJob(db, id, parsed.data);
}
