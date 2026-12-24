import { requireStaff } from "@/lib/admin/requireAdmin";
import { usesHostedRadar } from "@/lib/admin/marketRadarHosted";
import { changeRadarWorkers, listRadarWorkers, radarWorkerSecret } from "@/lib/admin/marketRadarQueue";

export const runtime = "nodejs";

export async function GET() {
  const user = await requireStaff();
  if (!user) return Response.json({ error: "Bạn cần đăng nhập VietNamAI và có quyền quản trị." }, { status: 401 });
  if (usesHostedRadar()) return Response.json({ hosted: true }, { headers: { "Cache-Control": "no-store" } });
  return listRadarWorkers(user.email, user.role !== "staff" && Boolean(process.env.LOCALAPPDATA || radarWorkerSecret()));
}

export async function POST(request: Request) {
  const user = await requireStaff();
  if (!user) return Response.json({ error: "Bạn cần đăng nhập VietNamAI và có quyền quản trị." }, { status: 401 });
  return changeRadarWorkers(user.email, await request.json().catch(() => null));
}
