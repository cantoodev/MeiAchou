"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, m } from "framer-motion";
import { LogOut, Shield, ShieldCheck } from "lucide-react";

interface AccountMenuProps {
  userEmail?: string;
  isAdmin?: boolean;
}

export function AccountMenu({ userEmail, isAdmin = false }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    if (open) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [open]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
    } finally {
      setOpen(false);
      // Navegação completa para limpar o Router Cache do Next.js e garantir saída imediata
      window.location.assign("/entrar");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <m.button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.88 }}
        transition={{ type: "spring", stiffness: 500, damping: 28 }}
        aria-label={open ? "Fechar menu da conta" : "Menu da conta"}
        aria-expanded={open}
        className="rail-btn"
      >
        <span className="relative flex h-4 w-4 flex-col items-center justify-center">
          <m.span
            animate={open ? { y: 0, rotate: 45 } : { y: -4.5, rotate: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute h-[1.75px] w-4 rounded-full bg-current"
          />
          <m.span
            animate={open ? { opacity: 0, scaleX: 0 } : { opacity: 1, scaleX: 1 }}
            transition={{ duration: 0.14 }}
            className="absolute h-[1.75px] w-4 rounded-full bg-current"
          />
          <m.span
            animate={open ? { y: 0, rotate: -45 } : { y: 4.5, rotate: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute h-[1.75px] w-4 rounded-full bg-current"
          />
        </span>
      </m.button>

      <AnimatePresence>
        {open && (
          <m.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="surface-elevated origin-top-right absolute right-0 z-50 mt-2.5 w-60 overflow-hidden rounded-[16px] p-2 text-[13.5px]"
          >
            {userEmail && (
              <div className="border-b border-[var(--hairline)] px-3 py-2.5">
                <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                  Conta conectada
                </p>
                <p className="mt-0.5 truncate font-semibold text-[var(--ink)]">{userEmail}</p>
              </div>
            )}

            <div className="py-1">
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[var(--ink)] transition-colors hover:bg-[var(--surface)]"
                >
                  <Shield className="h-4 w-4 text-[var(--brand)]" />
                  <span>Painel Admin</span>
                </Link>
              )}
              <Link
                href="/privacidade"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-[10px] px-3 py-2 text-[var(--ink-secondary)] transition-colors hover:bg-[var(--surface)] hover:text-[var(--ink)]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>Privacidade (LGPD)</span>
              </Link>
            </div>

            <div className="border-t border-[var(--hairline)] pt-1">
              <button
                type="button"
                disabled={signingOut}
                onClick={handleSignOut}
                className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-[var(--danger)] transition-colors hover:bg-[var(--danger-soft)] disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                <span>{signingOut ? "Saindo..." : "Sair da conta"}</span>
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
