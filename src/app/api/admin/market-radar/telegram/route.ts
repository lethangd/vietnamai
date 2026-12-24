import { callHostedRadar, usesHostedRadar } from "@/lib/admin/marketRadarHosted";
import { requireStaff } from "@/lib/admin/requireAdmin";
import { z } from "zod";

export const runtime = "nodejs";

const id = z.string().uuid();
const message = z.discriminatedUnion("action", [
  z.object({ action: z.literal("begin"), name: z.string().trim().min(1).max(60) }),
  z.object({ action: z.literal("cancel"), id }),
  z.object({ action: z.literal("password"), id, password: z.string().min(1).max(256) }),
  z.object({ action: z.literal("unlink"), id })
]);

export async function GET(request: Request) {
  const user = await requireStaff();
  if (!user) return Response.json({ error: "Bạn cần đăng nhập VietNamAI." }, { status: 401 });
  if (!usesHostedRadar()) return Response.json({ error: "Chưa bật bộ quét máy chủ." }, { status: 503 });
  const linkId = new URL(request.url).searchParams.get("link");
  if (linkId === null) return callHostedRadar(user, "/accounts");
  if (!id.safeParse(linkId).success) return Response.json({ error: "Lượt liên kết không hợp lệ." }, { status: 400 });
  return callHostedRadar(user, `/links/${linkId}`);
}

export async function POST(request: Request) {
  const user = await requireStaff();
  if (!user) return Response.json({ error: "Bạn cần đăng nhập VietNamAI." }, { status: 401 });
  if (!usesHostedRadar()) return Response.json({ error: "Chưa bật bộ quét máy chủ." }, { status: 503 });
  const parsed = message.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Thông tin đăng nhập không hợp lệ." }, { status: 400 });
  const input = parsed.data;
  switch (input.action) {
    case "begin": return callHostedRadar(user, "/links", "POST", { name: input.name });
    case "cancel": return callHostedRadar(user, `/links/${input.id}`, "DELETE");
    case "password": return callHostedRadar(user, `/links/${input.id}/password`, "POST", { password: input.password });
    case "unlink": return callHostedRadar(user, `/accounts/${input.id}`, "DELETE");
  }
}
