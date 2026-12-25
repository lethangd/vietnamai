import { requireStaff } from "@/lib/admin/requireAdmin";
import { accountId, enqueueRadar, radarAction, radarWorkerSecret, readRadar } from "@/lib/admin/marketRadarQueue";
import { callHostedRadar, usesHostedRadar } from "@/lib/admin/marketRadarHosted";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";

export const runtime = "nodejs";

let workerRunning = false;
const connection = z.object({ selection: z.object({ workerId: z.string().uuid(), accountId }).optional() });
const hostedSelection = z.object({ selection: z.object({ accountId: z.string().uuid() }) });

export async function GET(request: Request) {
  const admin = await requireStaff();
  if (!admin) return NextResponse.json({ error: "Bạn cần đăng nhập VietNamAI và có quyền quản trị." }, { status: 401 });
  if (usesHostedRadar()) {
    const query = new URL(request.url).searchParams;
    const job = query.get("job");
    const part = query.get("part");
    if (!z.string().uuid().safeParse(job).success || (part !== null && !/^\d{1,8}$/.test(part))) {
      return NextResponse.json({ error: "Yêu cầu quét không hợp lệ." }, { status: 400 });
    }
    return callHostedRadar(admin, `/jobs/${job}${part === null ? "" : `?part=${part}`}`);
  }
  return readRadar(admin.email, request.url);
}

export async function POST(request: Request) {
  const admin = await requireStaff();
  if (!admin) {
    return NextResponse.json({ error: "Bạn cần đăng nhập VietNamAI và có quyền quản trị." }, { status: 401 });
  }
  const input = await request.json().catch(() => null);
  const parsed = radarAction.safeParse(input);
  if (!parsed.success) {
    return NextResponse.json({ error: "Chọn ít nhất một nguồn và nhập tên mặt hàng hợp lệ." }, { status: 400 });
  }
  const payload = parsed.data.action === "scan"
    ? { ...parsed.data, sources: Array.from(new Set(parsed.data.sources)) }
    : parsed.data;
  if (usesHostedRadar()) {
    const selected = hostedSelection.safeParse(input);
    if (!selected.success) return NextResponse.json({ error: "Chọn một tài khoản Telegram đã kết nối." }, { status: 400 });
    return callHostedRadar(admin, "/jobs", "POST", { ...payload, accountId: selected.data.selection.accountId });
  }
  const selected = connection.safeParse(input);
  if (!selected.success) return NextResponse.json({ error: "Máy quét đã chọn không hợp lệ." }, { status: 400 });
  if (selected.data.selection) return enqueueRadar(admin.email, payload, selected.data.selection);
  if (admin.role === "staff") {
    return NextResponse.json({ error: "Chọn một máy quét bạn đã kết nối trước khi đọc Telegram." }, { status: 403 });
  }
  if (radarWorkerSecret()) return enqueueRadar(admin.email, payload);
  if (process.env.MARKET_RADAR_WORKER_TOKEN) {
    return NextResponse.json({ error: "MARKET_RADAR_WORKER_TOKEN cần dài ít nhất 32 ký tự." }, { status: 503 });
  }
  const localAppData = process.env.LOCALAPPDATA;
  const directory = process.env.VIETNAMAI_RADAR_DIR ?? path.resolve(process.cwd(), "..", "crawl-ai-tele");
  const script = path.join(directory, "radar_web.py");
  const python = localAppData && path.join(localAppData, "VietNamAI-Market-Radar", "venv", "Scripts", "python.exe");
  if (!python || !existsSync(python) || !existsSync(script)) {
    const error = process.env.VERCEL
      ? "Bản deploy chưa kết nối bộ quét Telegram. Hiện có thể quét từ VietNamAI chạy trên máy Windows lưu phiên Telegram."
      : "Market Radar cần VietNamAI chạy trên máy đã thiết lập bộ đọc Telegram. Mở Chay-Radar.cmd trên máy đó để thiết lập.";
    return NextResponse.json({ error }, { status: 503 });
  }
  if (workerRunning) {
    return NextResponse.json({ error: "Đang có một lượt đọc Telegram. Hãy thử lại sau khi lượt đó hoàn thành." }, { status: 409 });
  }

  const worker = spawn(python, [script], {
    cwd: directory, windowsHide: true, env: { ...process.env, PYTHONUTF8: "1", PYTHONDONTWRITEBYTECODE: "1" },
    stdio: ["pipe", "pipe", "ignore"]
  });
  workerRunning = true;
  worker.stdin.on("error", () => {});
  worker.stdin.end(JSON.stringify(payload));
  let cancelled = false;
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    worker.kill();
  }, 2 * 60 * 60_000);

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const stop = () => {
        if (cancelled) return;
        cancelled = true;
        worker.kill();
        controller.close();
      };
      const reportError = (message: string) => {
        controller.enqueue(Buffer.from(`${JSON.stringify({ type: "error", message })}\n`));
      };
      request.signal.addEventListener("abort", stop, { once: true });
      worker.stdout.on("data", (data: Buffer) => {
        if (!cancelled) controller.enqueue(data);
      });
      worker.once("error", () => {
        if (!cancelled) reportError("Không khởi động được bộ đọc Telegram trên máy này.");
      });
      worker.once("close", (code) => {
        request.signal.removeEventListener("abort", stop);
        clearTimeout(timeout);
        workerRunning = false;
        if (cancelled) return;
        if (timedOut) reportError("Đã hết thời gian quét. Thử chọn ít nguồn hơn.");
        else if (code && code !== 0) reportError("Bộ đọc Telegram dừng đột ngột. Hãy chạy lại.");
        controller.close();
      });
    },
    cancel() {
      cancelled = true;
      worker.kill();
    }
  });
  return new Response(body, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" }
  });
}
