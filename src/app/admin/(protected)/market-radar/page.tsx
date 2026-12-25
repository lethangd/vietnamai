"use client";

import { Field, Notice, fieldClass } from "@/components/admin/ui";
import { MarketRadarConnection, type RadarSelection } from "@/components/admin/MarketRadarConnection";
import { MarketRadarResults } from "@/components/admin/MarketRadarResults";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { getAdminToken } from "@/lib/admin/AdminAuthProvider";
import type { Offer } from "@/lib/marketRadar";
import { Radar, Search } from "lucide-react";
import { useCallback, useRef, useState } from "react";

type Source = { id: string; name: string };
type Report = { type: "report"; scanned: number; total: number; matches: number; offers: Offer[]; failures: { name: string; error: string }[] };
type Event = Report | { type: "error"; message: string }
  | { type: "catalog"; sources: Source[]; includePrivate?: boolean }
  | { type: "progress"; name: string; completed: number; total: number };

const SUGGESTIONS = ["ChatGPT Plus", "CapCut Pro", "Claude Pro", "Gemini Pro", "Canva Pro"];
const TOPIC = /^https:\/\/t\.me\/(?:[a-z][a-z0-9_]{3,31}|c\/[1-9]\d*)\/[1-9]\d*\/?$/i;
const RADAR_API = "/api/admin/market-radar";

async function readRadarJob(jobId: string, onEvent: (event: Event) => void, onStatus: (status: string) => void) {
  const url = `${RADAR_API}?job=${encodeURIComponent(jobId)}`;
  async function read<T>(address: string): Promise<T> {
    const response = await fetch(address, { headers: { Authorization: `Bearer ${getAdminToken() ?? ""}` }, cache: "no-store" });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) throw new Error(data?.error ?? "Không tải được trạng thái máy quét.");
    return data;
  }
  onStatus("Đang gửi yêu cầu tới bộ quét…");
  const deadline = Date.now() + 125 * 60_000;
  while (Date.now() < deadline) {
    const job = await read<{ state: string; progress: Event | null; result: Event | null; parts: number }>(url);
    if (job.state === "done" && job.result) {
      if (job.result.type === "error") throw new Error(job.result.message);
      if (job.result.type === "report") {
        const offers: Offer[] = [];
        for (let part = 0; part < job.parts; part += 1) {
          onStatus(`Đang tải kết quả ${part + 1}/${job.parts}…`);
          const chunk = await read<{ offers: Offer[] }>(`${url}&part=${part}`);
          offers.push(...chunk.offers);
        }
        onEvent({ ...job.result, offers });
      } else {
        onEvent(job.result);
      }
      return;
    }
    if (job.progress) onEvent(job.progress);
    else if (job.state === "running") onStatus("Bộ quét đã nhận yêu cầu…");
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  throw new Error("Đã hết thời gian chờ kết quả từ bộ quét.");
}

async function requestRadar(payload: object, onEvent: (event: Event) => void, onStatus: (status: string) => void) {
  const response = await fetch(RADAR_API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken() ?? ""}` },
    body: JSON.stringify(payload)
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error ?? "Không kết nối được Market Radar.");
  }
  if (response.status === 202) {
    const { jobId } = await response.json() as { jobId: string };
    return readRadarJob(jobId, onEvent, onStatus);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let complete = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.trim()) continue;
        const event = JSON.parse(line) as Event;
        if (event.type === "error") throw new Error(event.message);
        complete ||= event.type === "catalog" || event.type === "report";
        onEvent(event);
      }
    }
    if (!complete) throw new Error("Kết nối kết thúc trước khi có kết quả.");
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export default function MarketRadarPage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [sourceSearch, setSourceSearch] = useState("");
  const [topicLink, setTopicLink] = useState("");
  const [product, setProduct] = useState("");
  const [reportedProduct, setReportedProduct] = useState("");
  const [busy, setBusy] = useState<"list" | "scan" | null>(null);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [connection, setConnection] = useState<RadarSelection | null>(null);
  const [connectionReady, setConnectionReady] = useState(false);
  const previousConnection = useRef("direct");
  const selectedIds = new Set(selected);
  const visible = sources.filter((source) => source.name.toLowerCase().includes(sourceSearch.trim().toLowerCase()));

  const changeConnection = useCallback((selection: RadarSelection | null, ready: boolean) => {
    setConnection(selection);
    setConnectionReady(ready);
    const key = selection ? `${selection.workerId ?? "hosted"}/${selection.accountId}` : "direct";
    if (key !== previousConnection.current) {
      previousConnection.current = key;
      setSources([]);
      setSelected([]);
      setSourceSearch("");
      setTopicLink("");
      setReport(null);
      setError("");
    }
  }, []);

  async function loadSources(includePrivate: boolean) {
    setBusy("list");
    setError("");
    try {
      await requestRadar({ action: "list", includePrivate, selection: connection ?? undefined }, (event) => {
        if (event.type !== "catalog") return;
        if (includePrivate && !event.includePrivate) {
          setError("Bộ quét cũ chỉ tải nhóm và kênh. Tải lại ZIP, giải nén và mở Chay-Worker-Radar.cmd trong thư mục mới để quét mọi hộp thoại.");
        }
        const ids = new Set(event.sources.map((source) => source.id));
        const nextSources = [...event.sources, ...sources.filter((source) => source.id.startsWith("topic:") && !ids.has(source.id))];
        setSources(nextSources);
        const allSelected = includePrivate || sources.every((source) => selectedIds.has(source.id));
        setSelected(nextSources.filter((source) => allSelected || selectedIds.has(source.id)).map((source) => source.id));
      }, setProgress);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không tải được danh sách hộp thoại Telegram.");
    } finally {
      setBusy(null);
      setProgress("");
    }
  }

  function addTopic() {
    const link = topicLink.trim().replace(/\/$/, "");
    if (!TOPIC.test(link)) {
      setError("Dùng link topic dạng https://t.me/ten_nhom/123 hoặc https://t.me/c/123/456.");
      return;
    }
    const id = `topic:${link}`;
    if (!sources.some((source) => source.id === id)) setSources([...sources, { id, name: link.slice(13) }]);
    if (!selected.includes(id)) setSelected([...selected, id]);
    setTopicLink("");
    setSourceSearch("");
    setError("");
  }

  async function findPrices(event: React.FormEvent) {
    event.preventDefault();
    const query = product.trim();
    if (busy || !connectionReady || query.length < 2 || !selected.length) return;
    setBusy("scan");
    setError("");
    setReport(null);
    setProgress("Đang kết nối Telegram…");
    setReportedProduct(query);
    try {
      await requestRadar({ action: "scan", product: query, sources: selected, selection: connection ?? undefined }, (update) => {
        if (update.type === "progress") setProgress(`Đã xử lý ${update.completed}/${update.total} nguồn · ${update.name}`);
        if (update.type === "report") setReport(update);
      }, setProgress);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không quét được báo giá.");
    } finally {
      setBusy(null);
      setProgress("");
    }
  }

  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-zinc-50"><Radar className="size-6 text-gold-300" aria-hidden="true" /> Market Radar</h1>
        <p className="mt-1 text-sm text-zinc-400">Tìm báo giá thấp nhất trong 7 ngày từ các nguồn Telegram bạn chọn.</p>
      </header>
      <MarketRadarConnection busy={!!busy} onChange={changeConnection} />
      <Notice error={error} />
      <Card className="p-4 sm:p-5">
        <form onSubmit={findPrices} className="space-y-4">
          <Field label="Mặt hàng">
            <input className={`${fieldClass} h-11`} placeholder="Ví dụ ChatGPT Plus" value={product} maxLength={100}
              onChange={(event) => setProduct(event.target.value)} disabled={!!busy} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((name) => (
              <Button type="button" variant="outline" size="sm" key={name} aria-pressed={product === name}
                disabled={!!busy} onClick={() => setProduct(name)}>{name}</Button>
            ))}
          </div>
          <section className="space-y-3 border-t border-white/10 pt-4" aria-label="Nguồn Telegram">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-medium text-zinc-100">Nguồn Telegram</h2>
                {sources.length > 0 && <p className="text-sm text-zinc-400">Đã chọn {selected.length}/{sources.length} nguồn</p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {busy === "list" ? <Spinner /> : null}
                <Button type="button" variant="outline" size="sm" onClick={() => void loadSources(false)} disabled={!!busy || !connectionReady}>
                  Tải nhóm và kênh
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => void loadSources(true)} disabled={!!busy || !connectionReady}>
                  Tải mọi hộp thoại
                </Button>
              </div>
            </div>
            <p className="text-xs text-zinc-400">Tải mọi hộp thoại sẽ chọn cả nhóm, kênh, chat riêng và bot. Báo giá khớp sẽ được gửi về VietNamAI.</p>
            {sources.length ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <input aria-label="Tìm nguồn" className={`${fieldClass} h-9 min-w-48 flex-1`} value={sourceSearch} disabled={!!busy}
                    placeholder="Tìm hộp thoại hoặc topic" onChange={(event) => setSourceSearch(event.target.value)} />
                  <Button type="button" variant="outline" size="sm" disabled={!!busy || selected.length === sources.length}
                    onClick={() => setSelected(sources.map((source) => source.id))}>
                    Chọn tất cả
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled={!!busy || !selected.length}
                    onClick={() => setSelected([])}>Bỏ chọn tất cả</Button>
                </div>
                <div className="max-h-56 overflow-y-auto rounded-xl border border-white/10 px-3 py-1">
                  {visible.map((source) => (
                    <label key={source.id} className="flex min-h-9 items-center gap-2 border-b border-white/5 py-1.5 text-sm text-zinc-200 last:border-0">
                      <input type="checkbox" className="size-4 shrink-0 accent-amber-400" checked={selectedIds.has(source.id)}
                        disabled={!!busy}
                        onChange={(event) => setSelected(event.target.checked ? [...selected, source.id] : selected.filter((id) => id !== source.id))} />
                      <span className="break-words">{source.name}{/^\d+$/.test(source.id) && <span className="text-zinc-400"> · Chat riêng</span>}</span>
                    </label>
                  ))}
                  {!visible.length ? <p className="py-2 text-sm text-zinc-500">Không có nguồn khớp từ khóa.</p> : null}
                </div>
              </>
            ) : null}
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-48 flex-1">
                <Field label="Thêm một topic bằng link">
                  <input className={`${fieldClass} h-9`} placeholder="https://t.me/ten_nhom/123" value={topicLink} disabled={!!busy}
                    onChange={(event) => setTopicLink(event.target.value)} />
                </Field>
              </div>
              <Button type="button" variant="outline" size="sm" disabled={!!busy || !connectionReady || !topicLink.trim()} onClick={addTopic}>Thêm topic</Button>
            </div>
          </section>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={!!busy || !connectionReady || product.trim().length < 2 || !selected.length}>
              {busy === "scan" ? <Spinner /> : <Search aria-hidden="true" className="size-4" />} Quét và tìm giá
            </Button>
            <p role="status" className="text-sm text-zinc-400">{progress}</p>
          </div>
        </form>
      </Card>
      {report ? (
        <section className="space-y-3" aria-label="Kết quả">
          <div>
            <h2 className="text-lg font-semibold text-zinc-100">Kết quả · {reportedProduct}</h2>
            <p className="text-sm text-zinc-400">Quét xong {report.scanned}/{report.total} nguồn · {report.matches} dòng báo giá khớp. Các mức giá tóm tắt cập nhật theo bộ lọc.</p>
          </div>
          {report.failures.length ? (
            <details className="rounded-xl border border-amber-400/25 bg-amber-200/[0.06] p-3 text-sm text-amber-100">
              <summary className="cursor-pointer">{report.failures.length} nguồn quét chưa xong</summary>
              <ul className="mt-2 space-y-1">{report.failures.map((item, index) => <li key={index}>{item.name} · {item.error}</li>)}</ul>
            </details>
          ) : null}
          <MarketRadarResults offers={report.offers} />
        </section>
      ) : null}
    </div>
  );
}
