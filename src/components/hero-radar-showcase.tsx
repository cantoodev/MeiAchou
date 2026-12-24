"use client";

import { m } from "framer-motion";
import { Compass, Lock, ShieldCheck } from "lucide-react";

/**
 * Vitrine minimalista do Hero: comunica velocidade e clareza do Radar
 * sem expor dados sensíveis ou excesso de texto (detalhes reais só no painel).
 */
export function HeroRadarShowcase() {
  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[36px] bg-[var(--brand)]/[0.07] blur-3xl dark:bg-[var(--brand)]/[0.14]"
      />

      <div className="surface-card relative overflow-hidden p-6 shadow-[0_30px_70px_-32px_rgba(0,0,0,0.22)]">
        {/* Cabeçalho limpo */}
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--ink)]">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-white">
              <Compass className="h-3.5 w-3.5" />
            </span>
            Radar PNCP
          </span>
          <span className="rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand)]">
            27 estados
          </span>
        </div>

        {/* 3 cartões limpos com teaser visual (informações sensíveis ocultas até ativar) */}
        <div className="mt-5 space-y-2.5">
          {[
            { tag: "Vale participar", score: "94%", highlight: true },
            { tag: "Exclusivo ME/EPP", score: "88%", highlight: false },
            { tag: "Alta aderência", score: "82%", highlight: false },
          ].map((row, idx) => (
            <m.div
              key={row.tag}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.08 + idx * 0.07, ease: "easeOut" }}
              className={`rounded-[16px] p-4 ${
                row.highlight ? "bg-[var(--brand)] text-white" : "bg-[var(--bg)] text-[var(--ink)]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                    row.highlight
                      ? "bg-white/20 text-white"
                      : "bg-[var(--brand-soft)] text-[var(--brand)]"
                  }`}
                >
                  {row.tag}
                </span>
                <span
                  className={`font-mono-num text-[12px] font-semibold ${
                    row.highlight ? "text-white" : "text-[var(--brand)]"
                  }`}
                >
                  {row.score}
                </span>
              </div>

              {/* Linhas estilizadas representando o objeto e valor (dados reais só no painel) */}
              <div className="mt-3 space-y-2">
                <div
                  className={`h-2.5 w-4/5 rounded-full ${
                    row.highlight ? "bg-white/30" : "bg-[var(--ink)]/10"
                  }`}
                />
                <div className="flex items-center justify-between gap-4">
                  <div
                    className={`h-2 w-2/5 rounded-full ${
                      row.highlight ? "bg-white/20" : "bg-[var(--ink)]/8"
                    }`}
                  />
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-medium ${
                      row.highlight ? "text-white/80" : "text-[var(--ink-muted)]"
                    }`}
                  >
                    <Lock className="h-3 w-3" />
                    No painel
                  </span>
                </div>
              </div>
            </m.div>
          ))}
        </div>

        {/* Rodapé discreto de confiança */}
        <div className="mt-4 flex items-center justify-between rounded-[14px] bg-[var(--bg)] px-4 py-2.5 text-[11.5px] text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand)]" />
            Dados completos liberados ao entrar
          </span>
          <span className="font-mono-num font-semibold text-[var(--brand)]">0 senhas</span>
        </div>
      </div>
    </div>
  );
}
