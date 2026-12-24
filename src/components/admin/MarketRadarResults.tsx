"use client";

import { Field, fieldClass } from "@/components/admin/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getOfferView, type Offer, type OfferFilters, type Warranty } from "@/lib/marketRadar";
import { formatVnd } from "@/lib/money";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import { useMemo, useState } from "react";

const PAGE_SIZE = 20;
const selectClass = `${fieldClass} h-9 [color-scheme:dark]`;
const LABELS: Record<Warranty, string> = {
  stated: "Có ghi bảo hành",
  none: "Ghi không bảo hành",
  unknown: "Chưa ghi bảo hành"
};

function priceText(offer: Offer) {
  const amount = Number(offer.price);
  const price = offer.currency === "vnd" ? formatVnd(amount)
    : `${amount.toLocaleString("vi-VN", { maximumFractionDigits: 8 })} ${offer.currency.toUpperCase()}`;
  return offer.fromPrice ? `Từ ${price}` : price;
}

function OfferLink({ offer }: { offer: Offer }) {
  if (!offer.link) return null;
  return (
    <a className="inline-flex items-center gap-1 whitespace-nowrap text-sm text-gold-200 hover:underline"
      href={offer.link} target="_blank" rel="noreferrer">
      Mở bài gốc <ExternalLink aria-hidden="true" className="size-3.5" />
    </a>
  );
}

function PriceSummary({ label, offer }: { label: string; offer?: Offer }) {
  return (
    <Card className="flex min-w-0 flex-col gap-1 p-4 sm:p-5">
      <h3 className="text-sm font-medium text-zinc-300">{label}</h3>
      {offer ? (
        <>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-gold-200">{priceText(offer)}</p>
          <p className="break-words text-sm text-zinc-200">{offer.name}</p>
          <p className="break-words text-sm text-zinc-400">{offer.seller || offer.source} · {offer.warranty || LABELS[offer.warrantyStatus]}</p>
          <div className="mt-auto pt-1"><OfferLink offer={offer} /></div>
        </>
      ) : <p className="mt-1 text-sm text-zinc-400">Chưa thấy trong bộ lọc.</p>}
    </Card>
  );
}

export function MarketRadarResults({ offers }: { offers: Offer[] }) {
  const currencies = useMemo(() => Array.from(new Set(offers.map((offer) => offer.currency))).sort(), [offers]);
  const [filters, setFilters] = useState<OfferFilters>(() => {
    const currency = currencies.includes("vnd") ? "vnd" : currencies[0] ?? "";
    return { currency, duration: "", warranty: "", search: "", sort: "lowest",
      fromPrice: !offers.some((offer) => offer.currency === currency && !offer.fromPrice) };
  });
  const [page, setPage] = useState(0);
  const view = useMemo(() => getOfferView(offers, filters), [offers, filters]);
  const { rows } = view;
  const durations = useMemo(() => Array.from(new Set(offers.map((offer) => offer.duration || "Chưa ghi")))
    .sort((a, b) => a.localeCompare(b, "vi", { numeric: true })), [offers]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const start = page * PAGE_SIZE;

  function update(change: Partial<OfferFilters>) {
    setFilters((previous) => ({ ...previous, ...change }));
    setPage(0);
  }

  if (!offers.length) return <Card className="p-4 text-sm text-zinc-400">Chưa thấy báo giá phù hợp trong dữ liệu đã đọc.</Card>;

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3" aria-label="Tóm tắt theo bộ lọc">
        <PriceSummary label="Giá thấp nhất" offer={view.lowest} />
        <PriceSummary label="Thấp nhất có ghi bảo hành" offer={view.lowestWithWarranty} />
        <PriceSummary label="Giá cao nhất" offer={view.highest} />
      </div>
      <Card className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Loại tiền">
          <select aria-label="Loại tiền" className={selectClass} value={filters.currency} onChange={(event) => {
            const currency = event.target.value;
            update({ currency, fromPrice: !offers.some((offer) => offer.currency === currency && !offer.fromPrice) });
          }}>
            {currencies.map((currency) => <option key={currency} value={currency}>{currency.toUpperCase()}</option>)}
          </select>
        </Field>
        <Field label="Thời hạn">
          <select aria-label="Thời hạn" className={selectClass} value={filters.duration} onChange={(event) => update({ duration: event.target.value })}>
            <option value="">Tất cả</option>
            {durations.map((duration) => <option key={duration} value={duration}>{duration}</option>)}
          </select>
        </Field>
        <Field label="Bảo hành">
          <select aria-label="Bảo hành" className={selectClass} value={filters.warranty} onChange={(event) => update({ warranty: event.target.value as OfferFilters["warranty"] })}>
            <option value="">Tất cả</option>
            {Object.entries(LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </Field>
        <Field label="Loại báo giá">
          <select aria-label="Loại báo giá" className={selectClass} value={filters.fromPrice ? "from" : "exact"} onChange={(event) => update({ fromPrice: event.target.value === "from" })}>
            <option value="exact">Giá cụ thể</option>
            <option value="from">Giá từ</option>
          </select>
        </Field>
        <Field label="Tìm trong kết quả">
          <input className={`${fieldClass} h-9`} placeholder="Tên gói, người bán hoặc nguồn" value={filters.search}
            onChange={(event) => update({ search: event.target.value })} />
        </Field>
        <Field label="Sắp xếp">
          <select aria-label="Sắp xếp" className={selectClass} value={filters.sort} onChange={(event) => update({ sort: event.target.value as OfferFilters["sort"] })}>
            <option value="lowest">Giá thấp đến cao</option>
            <option value="highest">Giá cao đến thấp</option>
            <option value="newest">Bài mới nhất</option>
          </select>
        </Field>
      </Card>
      {rows.length ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="bg-white/[0.04] text-xs text-zinc-400">
                <tr>{["Gói", "Giá", "Bảo hành", "Người bán và nguồn"].map((column) => <th key={column} scope="col" className="px-4 py-3 font-medium">{column}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {rows.slice(start, start + PAGE_SIZE).map((offer, index) => (
                  <tr key={`${offer.link ?? offer.source}-${offer.price}-${index}`} className="align-top">
                    <td className="max-w-xs px-4 py-3">
                      <p className="break-words font-medium text-zinc-100">{offer.name}</p>
                      <p className="mt-1 text-xs text-zinc-400">{offer.duration || "Thời hạn chưa ghi"}</p>
                      <details className="mt-1 text-xs text-zinc-400">
                        <summary className="cursor-pointer">Dòng báo giá</summary>
                        <p className="mt-1 break-words">{offer.text}</p>
                      </details>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold tabular-nums text-gold-200">{priceText(offer)}</td>
                    <td className="px-4 py-3 text-zinc-300">{offer.warranty || LABELS[offer.warrantyStatus]}</td>
                    <td className="max-w-56 px-4 py-3">
                      {offer.seller ? <p className="break-words text-zinc-200">{offer.seller}</p> : null}
                      <p className="break-words text-xs text-zinc-400">{offer.source}</p>
                      <p className="mt-1 text-xs text-zinc-400">{new Date(offer.postedAt).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</p>
                      <div className="mt-1"><OfferLink offer={offer} /></div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-2">
            <p className="text-sm text-zinc-400" aria-live="polite">{start + 1}–{Math.min(start + PAGE_SIZE, rows.length)} / {rows.length} báo giá</p>
            {pages > 1 ? (
              <div className="flex items-center gap-2">
                <Button type="button" size="sm" variant="outline" aria-label="Trang trước" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></Button>
                <span className="text-sm tabular-nums text-zinc-300">{page + 1}/{pages}</span>
                <Button type="button" size="sm" variant="outline" aria-label="Trang sau" disabled={page + 1 === pages} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></Button>
              </div>
            ) : null}
          </div>
        </Card>
      ) : <Card className="p-4 text-sm text-zinc-400">Không có báo giá khớp bộ lọc.</Card>}
    </div>
  );
}
