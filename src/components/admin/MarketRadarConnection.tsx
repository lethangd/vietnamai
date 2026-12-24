"use client";

import { Field, Notice, fieldClass } from "@/components/admin/ui";
import { MarketRadarHostedConnection } from "@/components/admin/MarketRadarHostedConnection";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getAdminToken } from "@/lib/admin/AdminAuthProvider";
import { Download } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Account = { id: string; name: string };
type Worker = { id: string; name: string; last_seen_at: string | null; accounts: Account[] };
export type RadarSelection = { workerId?: string; accountId: string };
const DIRECT = "direct";
const selectClass = `${fieldClass} h-10 [color-scheme:dark]`;
const workerFiles = "/market-radar";

async function workerRequest(body?: object) {
  const response = await fetch("/api/admin/market-radar/workers", {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken() ?? ""}` },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "Không kết nối được danh sách máy quét.");
  return data;
}

export function MarketRadarConnection({ busy, onChange }: {
  busy: boolean;
  onChange: (selection: RadarSelection | null, ready: boolean) => void;
}) {
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [hosted, setHosted] = useState(false);
  const [direct, setDirect] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [workerId, setWorkerId] = useState("");
  const [accountId, setAccountId] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirmRevoke, setConfirmRevoke] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const codeInput = useRef<HTMLInputElement>(null);
  const refreshRequest = useRef(0);
  const worker = workers.find((item) => item.id === workerId);
  const account = worker?.accounts.find((item) => item.id === accountId);
  const online = !!worker?.last_seen_at && Date.now() - Date.parse(worker.last_seen_at) <= 45_000;

  const refresh = useCallback(async () => {
    const version = ++refreshRequest.current;
    try {
      const data = await workerRequest() as { hosted: true } | { hosted?: never; direct: boolean; workers: Worker[] };
      if (version !== refreshRequest.current) return;
      if (data.hosted) {
        setHosted(true);
        return;
      }
      setWorkers(data.workers);
      setDirect(data.direct);
      setWorkerId((id) => data.workers.some((item) => item.id === id) || (id === DIRECT && data.direct)
        ? id : data.workers[0]?.id ?? (data.direct ? DIRECT : ""));
    } catch (cause) {
      if (version !== refreshRequest.current) return;
      setError(cause instanceof Error ? cause.message : "Không tải được danh sách máy quét.");
    } finally {
      if (version === refreshRequest.current) setLoaded(true);
    }
  }, []);

  useEffect(() => {
    if (hosted) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 8000);
    return () => {
      clearInterval(timer);
      refreshRequest.current += 1;
    };
  }, [hosted, refresh]);

  const accountOptions = worker?.accounts;
  useEffect(() => {
    setAccountId((id) => accountOptions?.some((item) => item.id === id) ? id : accountOptions?.[0]?.id ?? "");
  }, [accountOptions]);

  const selectedAccount = account?.id;
  useEffect(() => {
    if (hosted) return;
    onChange(selectedAccount ? { workerId, accountId: selectedAccount } : null,
      workerId === DIRECT ? direct : Boolean(online && selectedAccount));
  }, [direct, hosted, onChange, online, selectedAccount, workerId]);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const data = await workerRequest({ action: "create", name });
      const encoded = btoa(JSON.stringify({ url: window.location.origin, token: data.token })).replaceAll("+", "-")
        .replaceAll("/", "_").replace(/=+$/, "");
      refreshRequest.current += 1;
      setWorkers((previous) => [...previous, data.worker]);
      setWorkerId(data.worker.id);
      setAccountId("");
      setCode(`mr1.${encoded}`);
      setName("");
      setCopied(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không tạo được mã kết nối.");
    } finally {
      setSaving(false);
    }
  }

  async function revoke() {
    if (!worker || saving) return;
    setSaving(true);
    setError("");
    try {
      await workerRequest({ action: "revoke", id: worker.id });
      await refresh();
      setCode("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không ngắt được kết nối.");
    } finally {
      setSaving(false);
      setConfirmRevoke(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      codeInput.current?.select();
    }
  }

  if (hosted) return <MarketRadarHostedConnection busy={busy} onChange={onChange} />;

  return (
    <Card className="space-y-3 p-4 sm:p-5" aria-label="Máy quét và tài khoản Telegram">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-zinc-100">Máy quét và tài khoản Telegram</h2>
          <p className="text-sm text-zinc-400">Mở bộ quét trên Windows và giữ cửa sổ CMD mở khi quét.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={busy || saving} onClick={() => { setError(""); void refresh(); }}>Làm mới kết nối</Button>
          <Button type="button" variant="outline" size="sm" disabled={busy || saving} onClick={() => { setAdding(!adding); setCode(""); }}>Thêm máy quét</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <a className="inline-flex items-center gap-1.5 font-medium text-gold-300 hover:underline"
          href={`${workerFiles}/May-Quet-Market-Radar.zip`} download>
          <Download className="size-4" aria-hidden="true" /> Tải bộ quét Windows (.zip)
        </a>
        <a className="text-zinc-300 hover:underline" href={`${workerFiles}/Huong-dan-Market-Radar.pdf`} target="_blank" rel="noreferrer">
          Xem hướng dẫn (PDF)
        </a>
      </div>
      <Notice error={error} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Máy quét">
          <select aria-label="Máy quét" className={selectClass} value={workerId} disabled={busy || saving || (!workers.length && !direct)}
            onChange={(event) => { setWorkerId(event.target.value); setAccountId(""); setConfirmRevoke(false); setCode(""); }}>
            <option value="" disabled>{loaded ? "Chưa có máy quét" : "Đang tải…"}</option>
            {direct ? <option value={DIRECT}>Kết nối ban đầu</option> : null}
            {workers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
        <Field label="Tài khoản Telegram">
          <select aria-label="Tài khoản Telegram" className={selectClass} value={workerId === DIRECT ? "default" : accountId} disabled={busy || saving || !worker?.accounts.length}
            onChange={(event) => setAccountId(event.target.value)}>
            <option value="" disabled>{worker && online ? "Chưa có tài khoản Telegram" : "Chưa có tài khoản"}</option>
            {workerId === DIRECT ? <option value="default">Tài khoản ban đầu</option> : null}
            {worker?.accounts.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </Field>
      </div>
      {worker ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-zinc-400" role="status">
            {online ? "Máy quét đang trực tuyến" : worker.last_seen_at ? "Máy quét đang ngoại tuyến" : "Máy quét chưa kết nối"}
          </p>
          {confirmRevoke ? (
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="sm" disabled={saving || busy} onClick={() => setConfirmRevoke(false)}>Hủy</Button>
              <Button type="button" variant="outline" size="sm" disabled={saving || busy} onClick={() => void revoke()}>Xác nhận ngắt</Button>
            </div>
          ) : <Button type="button" variant="ghost" size="sm" disabled={saving || busy} onClick={() => setConfirmRevoke(true)}>Ngắt kết nối</Button>}
        </div>
      ) : null}
      {worker && !online && worker.last_seen_at ? (
        <p className="text-sm text-zinc-400">Mở lại <code>Chay-Worker-Radar.cmd</code> trên máy Windows đã kết nối.</p>
      ) : null}
      <p className="text-sm text-zinc-400">Để thêm tài khoản, mở <code>Them-Tai-Khoan-Telegram.cmd</code> trên Windows, rồi bấm <strong>Làm mới kết nối</strong>.</p>
      {adding ? (
        <div className="space-y-3 rounded-xl border border-white/10 p-3">
          {code ? (
            <>
              <Field label="Mã kết nối">
                <input aria-label="Mã kết nối" value={code} readOnly ref={codeInput} type="password" className={`${fieldClass} h-10 font-mono`} />
              </Field>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" onClick={() => void copy()}>{copied ? "Đã sao chép" : "Sao chép mã"}</Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => { setCode(""); setAdding(false); }}>Xong</Button>
              </div>
              <p className="text-sm text-zinc-400">Mở <code>Ket-Noi-May-Quet.cmd</code> trên máy Windows. Dán mã bằng Ctrl+V rồi Enter.</p>
            </>
          ) : (
            <form onSubmit={create} className="flex flex-wrap items-end gap-2">
              <div className="min-w-44 flex-1">
                <Field label="Tên máy quét">
                  <input aria-label="Tên máy quét" value={name} maxLength={60} onChange={(event) => setName(event.target.value)}
                    placeholder="Ví dụ Máy cửa hàng" className={`${fieldClass} h-10`} />
                </Field>
              </div>
              <Button type="submit" disabled={saving || busy || !name.trim()}>Tạo mã kết nối</Button>
            </form>
          )}
        </div>
      ) : null}
    </Card>
  );
}
