"use client";

import { Menu, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ContactLink } from "@/components/contact/ContactLink";
import { cn } from "@/lib/cn";
import { BRAND } from "@/lib/site/config";

const NAV = [
  { href: "/san-pham", label: "Sản phẩm" },
  { href: "/chinh-sach", label: "Chính sách" },
  { href: "/lien-he", label: "Liên hệ" }
];

export function SiteHeader({ tagline }: { tagline: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const link = (item: (typeof NAV)[number]) => (
    <Link
      key={item.href}
      href={item.href}
      onClick={() => setOpen(false)}
      aria-current={pathname.startsWith(item.href) ? "page" : undefined}
      className={cn(
        "btn justify-start hover:bg-zinc-800/60 md:justify-center",
        pathname.startsWith(item.href) ? "text-gold-300" : "text-zinc-300 hover:text-white"
      )}
    >
      {item.label}
    </Link>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/50 bg-black/90 md:bg-black/80 md:backdrop-blur-xl">
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-gold-500/30 to-transparent"
      />
      <div className="container-page flex h-16 items-center justify-between gap-2">
        <Link href="/" className="group flex min-h-11 items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lacquer-700/30 shadow-lacquer-glow transition group-hover:bg-lacquer-700/50 md:h-10 md:w-10">
            <Image src="/images/logo-mark.png" alt="" width={28} height={28} priority className="h-6 w-6 md:h-7 md:w-7" />
          </span>
          <span className="leading-tight">
            <span className="block whitespace-nowrap text-sm font-bold tracking-wide">{BRAND}</span>
            <span className="hidden text-[11px] text-zinc-400 sm:block">{tagline}</span>
          </span>
        </Link>

        <nav aria-label="Menu chính" className="hidden items-center gap-1 md:flex">
          {NAV.map(link)}
        </nav>

        <div className="flex items-center gap-1">
          <ContactLink channel="zalo" position="header" className="btn-zalo px-3 text-sm">
            <span>
              <span className="max-[359px]:hidden">Nhắn </span>Zalo
            </span>
          </ContactLink>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Đóng menu" : "Mở menu"}
            className="flex h-11 w-11 items-center justify-center rounded-btn hover:bg-zinc-800 md:hidden"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open ? (
        <nav id="mobile-menu" aria-label="Menu" className="border-t border-zinc-800 bg-black md:hidden">
          <div className="container-page flex flex-col py-2">{NAV.map(link)}</div>
        </nav>
      ) : null}
    </header>
  );
}
