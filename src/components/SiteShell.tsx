"use client";

import Link from "next/link";
import { Activity, LayoutDashboard, QrCode, ShieldCheck, Smartphone, Sprout, Store } from "lucide-react";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  ["/", "Monitor", Activity],
  ["/quan-ly", "Quản lý 2 cấp", ShieldCheck],
  ["/dashboard", "Điều hành", LayoutDashboard],
  ["/field", "Đồng ruộng", Smartphone],
  ["/trace", "Truy xuất QR", QrCode],
  ["/gian-hang", "Gian hàng", Store],
] as const;

export function SiteShell({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? "/";
  return (
    <>
      <header className="liquid-header sticky top-0 z-40 text-[var(--monitor-chrome-text)]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 focus-visible:rounded-lg focus-visible:outline-[var(--gold-400)]"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F6C445]/45 bg-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)]">
              <Sprout className="h-5 w-5 text-[var(--gold-400)]" aria-hidden="true" />
            </span>
            <div className="hidden items-center gap-2 sm:flex">
              <span className="whitespace-nowrap text-sm font-extrabold tracking-tight text-white lg:text-base">
                Luagao ST25
              </span>
              <span className="hidden rounded-full border border-[var(--glass-border-dark)] bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-[#E6F9EE] xl:inline-block">
                Đồng Tiến
              </span>
            </div>
          </Link>

          <nav
            aria-label="Điều hướng chính"
            className="min-w-0 flex-1 overflow-x-auto rounded-full border border-[var(--glass-border-dark)] bg-white/8 px-1 py-0.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:flex-initial"
          >
            <div className="flex w-max items-center gap-0.5 sm:gap-1">
              {NAV_ITEMS.map(([href, label, Icon]) => {
                const active = href === "/" ? path === "/" : path === href || path.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className="touch-target inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-transparent px-2.5 py-1.5 text-xs font-bold text-white/95 hover:bg-white/14 hover:text-white aria-[current=page]:border-[#F6C445]/55 aria-[current=page]:bg-white/18 aria-[current=page]:text-white aria-[current=page]:shadow-[inset_0_1px_0_rgba(255,255,255,0.32)] xl:px-3"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-[var(--gold-400)]" aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                );
              })}
            </div>
          </nav>

          <div className="hidden shrink-0 items-center xl:flex">
            <span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[var(--glass-border-dark)] bg-white/10 px-3 py-1 text-[11px] font-bold text-[#F0FDF4] shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]">
              <span className="led-dot led-ok led-pulse" aria-hidden="true" />
              <span>AIoT · 5,0 ha</span>
            </span>
          </div>
        </div>
      </header>

      <main className="monitor-grid-bg flex-1 pb-6">{children}</main>
    </>
  );
}
