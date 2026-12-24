import Link from "next/link";
import { BrandWordmark } from "@/components/navbar";

export function SiteFooter() {
  return (
    <footer className="mt-14 border-t border-[var(--hairline)]">
      <div className="mx-auto flex max-w-[1180px] flex-col justify-between gap-4 px-5 py-7 text-[12.5px] text-[var(--ink-muted)] sm:flex-row sm:items-center">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
          <Link href="/" aria-label="Mei Achou">
            <BrandWordmark size="sm" />
          </Link>
          <span className="hidden text-[var(--hairline)] sm:inline" aria-hidden="true">
            |
          </span>
          <p className="leading-relaxed">
            Radar nacional de compras públicas sem achismo · © 2026 Mei Achou
          </p>
        </div>

        <nav
          aria-label="Links institucionais"
          className="flex flex-wrap items-center gap-5"
        >
          <Link href="/termos" className="transition-colors hover:text-[var(--ink)]">
            Termos
          </Link>
          <Link href="/privacidade" className="transition-colors hover:text-[var(--ink)]">
            Privacidade (LGPD)
          </Link>
          <Link href="/app" className="transition-colors hover:text-[var(--ink)]">
            Painel
          </Link>
        </nav>
      </div>
    </footer>
  );
}
