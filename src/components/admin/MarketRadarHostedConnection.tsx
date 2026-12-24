"use client";

import { Field, Notice, fieldClass } from "@/components/admin/ui";
import type { RadarSelection } from "@/components/admin/MarketRadarConnection";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getAdminToken } from "@/lib/admin/AdminAuthProvider";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";

type Account = { id: string; name: string };
type LinkStatus = {
  state: "starting" | "qr" | "password" | "verifying" | "expired" | "error" | "done";
  qr: string | null;
  message: string | null;
  accountId: string | null;
};

class RadarWarming extends Error {}

async function telegramRequest<T>(body?: object, link?: string): Promise<T> {
  const response = await fetch(`/api/admin/market-radar/telegram${link ? `?link=${encodeURIComponent(link)}` : ""}`, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${getAdminToken() ?? ""}` },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await response.json().catch(() => null);
  if (data?.code === "radar_warming") throw new RadarWarming(data.error);
  if (!response.ok || !data) throw new Error(data?.error ?? "Không kết nối được Telegram.");
  return data;
}

export function MarketRadarHostedConnection({ busy, onChange }: {
  busy: boolean;
  onChange: (selection: RadarSelection | null, ready: boolean) => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState("");
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState("");
  const [link, setLink] = useState("");
  const [status, setStatus] = useState<LinkStatus | null>(null);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loadingAccounts, setLoadingAccounts] = useState(true);
  const [warming, setWarming] = useState(false);
  const [reload, setReload] = useState(0);

  const refresh = useCallback(async (preferred?: string) => {
    const data = await telegramRequest<{ accounts: Account[] }>();
    setAccounts(data.accounts);
    setAccountId((current) => {
      const selected = preferred ?? current;
      return data.accounts.some((account) => account.id === selected) ? selected : (data.accounts[0]?.id ?? "");
    });
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const deadline = Date.now() + 120_000;
    async function load() {
      try {
        await refresh();
      } catch (cause) {
        if (stopped) return;
        if (cause instanceof RadarWarming && Date.now() < deadline) {
          setWarming(true);
          timer = setTimeout(() => void load(), 3500);
          return;
        }
        setError(cause instanceof RadarWarming ? "Render chưa khởi động xong. Bấm Thử lại hoặc kiểm tra dịch vụ trong Render Dashboard."
          : cause instanceof Error ? cause.message : "Không tải được tài khoản Telegram.");
      }
      if (!stopped) {
        setWarming(false);
        setLoadingAccounts(false);
      }
    }
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [refresh, reload]);

  useEffect(() => {
    onChange(accountId ? { accountId } : null, Boolean(accountId));
  }, [accountId, onChange]);

  useEffect(() => {
    if (!link) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const remote = await telegramRequest<LinkStatus>(undefined, link);
        if (stopped) return;
        setStatus(remote);
        if (remote.state === "done") {
          await refresh(remote.accountId ?? undefined);
          if (stopped) return;
          setSuccess(remote.message ?? "Đã kết nối tài khoản Telegram.");
          setLink("");
          setAdding(false);
          setName("");
        } else if (remote.state !== "error" && remote.state !== "expired") {
          timer = setTimeout(() => void poll(), 1500);
        }
      } catch (cause) {
        if (stopped) return;
        setError(cause instanceof Error ? cause.message : "Không kiểm tra được trạng thái mã QR.");
      }
    }
    void poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [link, refresh]);

  async function useRequest(action: () => Promise<void>) {
    if (saving || busy) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      await action();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Không kết nối được Telegram.");
    } finally {
      setSaving(false);
    }
  }

  function begin(event: React.FormEvent) {
    event.preventDefault();
    void useRequest(async () => {
      const data = await telegramRequest<{ id: string }>({ action: "begin", name });
      setStatus(null);
      setLink(data.id);
    });
  }

  function cancel() {
    if (!link) {
      setAdding(false);
      return;
    }
    void useRequest(async () => {
      if (status?.state !== "expired" && status?.state !== "error") await telegramRequest({ action: "cancel", id: link });
      setLink("");
      setStatus(null);
      setPassword("");
      setAdding(false);
    });
  }

  function sendPassword(event: React.FormEvent) {
    event.preventDefault();
    void useRequest(async () => {
      const submitted = password;
      setPassword("");
      await telegramRequest({ action: "password", id: link, password: submitted });
      setStatus((current) => current && { ...current, state: "verifying", message: null });
    });
  }

  const terminal = status?.state === "expired" || status?.state === "error";

  return (
    <Card className="space-y-4 p-4 sm:p-5" aria-label="Tài khoản Telegram trên Market Radar">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-zinc-100">Tài khoản Telegram</h2>
          <p className="text-sm text-zinc-400">Kết nối bằng mã QR rồi chọn tài khoản muốn dùng để quét.</p>
        </div>
        <Button type="button" variant="outline" size="sm" disabled={busy || saving || adding || loadingAccounts}
          onClick={() => { setAdding(true); setError(""); setSuccess(""); }}>Thêm tài khoản Telegram</Button>
      </div>
      {loadingAccounts ? <p role="status" className="text-sm text-zinc-300">
        {warming ? "Đang khởi động bộ quét Render. Lượt đầu có thể mất khoảng một phút." : "Đang tải tài khoản Telegram…"}
      </p> : null}
      <Notice error={error} success={success} />
      {error && !loadingAccounts && !adding ? <Button type="button" variant="outline" size="sm" disabled={busy || saving} onClick={() => {
        setError("");
        setLoadingAccounts(true);
        setReload((previous) => previous + 1);
      }}>Thử lại</Button> : null}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-48 flex-1">
          <Field label="Tài khoản dùng để quét">
            <select aria-label="Tài khoản dùng để quét" className={`${fieldClass} h-10 [color-scheme:dark]`} value={accountId}
              disabled={busy || saving || !accounts.length} onChange={(event) => { setConfirm(false); setAccountId(event.target.value); }}>
              <option value="" disabled>Chưa có tài khoản Telegram</option>
              {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
            </select>
          </Field>
        </div>
        {accountId ? confirm ? (
          <>
            <Button type="button" variant="ghost" disabled={busy || saving} onClick={() => setConfirm(false)}>Giữ kết nối</Button>
            <Button type="button" variant="outline" disabled={busy || saving} onClick={() => void useRequest(async () => {
              await telegramRequest({ action: "unlink", id: accountId });
              await refresh();
              setConfirm(false);
              setSuccess("Đã ngắt kết nối tài khoản Telegram.");
            })}>Xác nhận ngắt</Button>
          </>
        ) : <Button type="button" variant="ghost" disabled={busy || saving} onClick={() => setConfirm(true)}>Ngắt kết nối</Button> : null}
      </div>
      {adding ? (
        <div className="space-y-3 rounded-xl border border-white/10 p-3 sm:p-4" aria-label="Liên kết Telegram bằng QR">
          {!link || terminal ? (
            <form className="flex flex-wrap items-end gap-2" onSubmit={begin}>
              <div className="min-w-48 flex-1">
                <Field label="Tên gợi nhớ">
                  <input aria-label="Tên gợi nhớ" className={`${fieldClass} h-10`} placeholder="Ví dụ Nguồn hàng quốc tế"
                    value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
                </Field>
              </div>
              <Button type="submit" disabled={busy || saving || !name.trim()}>{terminal ? "Tạo mã QR mới" : "Tạo mã QR"}</Button>
            </form>
          ) : null}
          {link && (!status || status.state === "starting") ? <p role="status" className="text-sm text-zinc-300">Đang tạo mã QR…</p> : null}
          {status?.state === "qr" && status.qr ? (
            <div className="flex flex-wrap items-start gap-5">
              <Image className="rounded-xl bg-white" src={status.qr} width={176} height={176} alt="Mã QR để liên kết Telegram" unoptimized />
              <div className="max-w-md space-y-2 text-sm text-zinc-300">
                <p className="font-medium text-zinc-100">Quét mã bằng điện thoại đang đăng nhập Telegram</p>
                <p>Trong Telegram, mở <strong>Cài đặt → Thiết bị → Liên kết thiết bị máy tính</strong>, rồi hướng máy ảnh về mã QR.</p>
                <p>Mã sẽ tự làm mới trong lúc chờ.</p>
              </div>
            </div>
          ) : null}
          {status?.state === "password" ? (
            <form className="flex flex-wrap items-end gap-2" onSubmit={sendPassword}>
              <div className="min-w-48 flex-1">
                <Field label="Mật khẩu xác minh hai bước của Telegram">
                  <input aria-label="Mật khẩu xác minh hai bước của Telegram" className={`${fieldClass} h-10`} type="password"
                    value={password} autoComplete="current-password" maxLength={256} onChange={(event) => setPassword(event.target.value)} />
                </Field>
              </div>
              <Button type="submit" disabled={busy || saving || !password}>Xác nhận Telegram</Button>
            </form>
          ) : null}
          {status?.state === "verifying" ? <p role="status" className="text-sm text-zinc-300">Đang xác minh với Telegram…</p> : null}
          {status?.message && status.state !== "done" ? <p role="status" className="text-sm text-amber-200">{status.message}</p> : null}
          <Button type="button" variant="ghost" size="sm" disabled={busy || saving} onClick={cancel}>Hủy liên kết</Button>
        </div>
      ) : null}
    </Card>
  );
}
