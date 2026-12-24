import { runRadarWorkerRequest } from "@/lib/admin/marketRadarQueue";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return runRadarWorkerRequest(request);
}
