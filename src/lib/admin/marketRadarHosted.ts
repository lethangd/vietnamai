import { createHash } from "node:crypto";
import type { AdminPayload } from "@/lib/admin/session";

export function usesHostedRadar() {
  return process.env.MARKET_RADAR_MODE === "hosted" && Boolean(process.env.HOSTED_RADAR_URL?.trim());
}

function hostedOrigin() {
  try {
    const url = new URL(process.env.HOSTED_RADAR_URL?.trim() ?? "");
    const local = process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export async function callHostedRadar(user: AdminPayload, path: string, method = "GET", body?: object) {
  const url = hostedOrigin();
  const token = process.env.HOSTED_RADAR_TOKEN?.trim();
  const respond = (value: object, status: number) => Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
  if (!url || !token || token.length < 32) {
    return respond({ error: "Chưa cấu hình đầy đủ kết nối bộ quét máy chủ." }, 503);
  }
  const principal = user.role === "staff" ? `staff:${user.sub}` : `owner:${user.email.toLowerCase()}`;
  const owner = createHash("sha256").update(principal).digest("hex");
  const wakesRender = method === "GET" && path === "/accounts" && new URL(url).hostname.endsWith(".onrender.com");
  const waiting = () => respond({ error: "Render đang khởi động bộ quét. Vui lòng chờ trong giây lát.", code: "radar_warming" }, 503);
  try {
    const response = await fetch(`${url}${path}`, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { Authorization: `Bearer ${token}`, "X-Radar-Owner": owner, "Content-Type": "application/json" },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15_000)
    });
    const data = await response.json().catch(() => null);
    if (wakesRender && !data && (response.ok || response.status >= 502)) return waiting();
    if (!data) return respond({ error: "Máy chủ quét trả về phản hồi không hợp lệ." }, 502);
    if (response.ok) return respond(data, response.status);
    if (response.status === 401) return respond({ error: "Máy chủ quét chưa xác thực được VietNamAI. Kiểm tra cấu hình kết nối." }, 502);
    return respond({ error: typeof data.detail === "string" ? data.detail : "Máy chủ quét chưa xử lý được yêu cầu." }, response.status);
  } catch {
    if (wakesRender) return waiting();
    return respond({ error: "Không kết nối được bộ quét máy chủ. Hãy kiểm tra dịch vụ đang chạy." }, 502);
  }
}
