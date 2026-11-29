import Image from "next/image";
import Link from "next/link";
import { Sparkles, TrendingDown } from "lucide-react";
import { ContactLink } from "@/components/contact/ContactLink";
import { TrustBadges } from "@/components/home/TrustBadges";
import { AiLogo } from "@/components/products/AiLogo";
import { formatPrice } from "@/lib/catalog/format";
import { BRAND, HERO_SUBTITLE } from "@/lib/site/config";
import type { Category, SiteSettings } from "@/types/domain";

/** Hero căn trái, để trống bên phải cho mặt trống đồng hiện rõ */
export function HomeHero({
  settings,
  categories,
  minPrice
}: {
  settings: SiteSettings;
  categories: Category[];
  minPrice: number | null;
}) {
  return (
    <section data-hero className="relative overflow-hidden">
      <div className="container-page relative z-10 py-6 md:py-20">
        <div className="max-w-4xl">
          <div className="mb-6 hidden items-center gap-3 md:flex">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black/30 ring-1 ring-white/10 backdrop-blur-md">
              <Image src="/images/logo-mark.png" alt="" width={36} height={36} className="h-9 w-9" />
            </span>
            <div className="leading-tight">
              <p className="text-[15px] font-bold tracking-wide">{BRAND}</p>
              <p className="text-[13px] text-zinc-400">Gói AI PRO / PREMIUM • Giá cực tốt</p>
            </div>
          </div>

          <p className="eyebrow hidden uppercase tracking-[0.18em] md:inline-flex">
            <TrendingDown className="h-4 w-4 shrink-0" aria-hidden="true" />
            Sản phẩm AI dành cho người Việt
          </p>

          {/* Khẩu hiệu cỡ lớn là phần trang trí; h1 là câu chào hàng kèm giá để tốt cho tìm kiếm */}
          <p className="text-[30px] font-extrabold leading-[1.15] tracking-tight text-white md:mt-6 md:text-6xl md:leading-[1.08] lg:text-7xl">
            {BRAND} -
            <span className="text-gold-gradient -my-[0.05em] block text-balance">{settings.slogan}</span>
          </p>

          <h1 className="mt-2 max-w-2xl text-pretty text-[17px] font-semibold leading-snug text-zinc-100 md:mt-5 md:text-2xl">
            {settings.hero_title}
            {minPrice ? (
              <>
                {" "}
                —{" "}
                <span className="text-gold-300">
                  <span className="whitespace-nowrap">chỉ từ</span>{" "}
                  <span className="whitespace-nowrap">{formatPrice(minPrice)}/tháng</span>
                </span>
              </>
            ) : null}
          </h1>
          <p className="mt-2 max-w-2xl text-pretty text-[15px] text-zinc-300 md:text-lg">{HERO_SUBTITLE}</p>

          <div className="mt-4 grid gap-2 min-[360px]:grid-cols-[2fr_3fr] sm:flex md:mt-8 md:gap-3">
            <a href="#san-pham" className="btn-gold px-2 sm:px-7 md:min-h-12">
              <Sparkles className="hidden h-5 w-5 sm:block" aria-hidden="true" />
              Xem sản phẩm
            </a>
            <ContactLink channel="zalo" position="hero" className="btn-zalo px-2 sm:px-7 md:min-h-12">
              Nhắn Zalo báo giá
            </ContactLink>
          </div>

          <TrustBadges variant="chips" className="mt-8 hidden md:flex" />

          {categories.length ? (
            <ul
              aria-label="Các AI đang bán"
              className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:mt-6 md:flex-wrap md:px-0"
            >
              {categories.map((c) => (
                <li key={c.id} className="shrink-0">
                  <Link
                    href={`/san-pham/${c.slug}`}
                    prefetch={false}
                    className="btn-outline justify-start py-1.5 pl-1.5 pr-3 text-[13px]"
                  >
                    <AiLogo name={c.name} slug={c.slug} logoUrl={c.logo_url} size={28} />
                    {c.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold-500/30 to-transparent"
      />
    </section>
  );
}
