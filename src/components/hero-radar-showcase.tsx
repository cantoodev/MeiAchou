"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, m, useReducedMotion } from "framer-motion";
import { Lock } from "lucide-react";

interface RadarBlip {
  id: string;
  /** Coordenadas em % alinhadas aos ângulos 45°, 135°, 225° e 315° da varredura */
  x: string;
  y: string;
  /** Posição do popup relativa ao ponto para nunca cortar nas bordas */
  popupClass: string;
  tag: string;
  modality: string;
  score: string;
}

const RADAR_BLIPS: readonly [RadarBlip, RadarBlip, RadarBlip, RadarBlip] = [
  {
    id: "blip-ne",
    x: "72%",
    y: "28%",
    popupClass: "right-0 bottom-full mb-3",
    tag: "Vale participar",
    modality: "Dispensa eletrônica",
    score: "94%",
  },
  {
    id: "blip-se",
    x: "69%",
    y: "69%",
    popupClass: "right-0 top-full mt-3",
    tag: "Exclusivo ME/EPP",
    modality: "Pregão eletrônico",
    score: "91%",
  },
  {
    id: "blip-sw",
    x: "28%",
    y: "72%",
    popupClass: "left-0 top-full mt-3",
    tag: "Alta aderência",
    modality: "Serviço regional",
    score: "88%",
  },
  {
    id: "blip-nw",
    x: "32%",
    y: "32%",
    popupClass: "left-0 bottom-full mb-3",
    tag: "Nova licitação",
    modality: "Compra direta",
    score: "96%",
  },
];

const SWEEP_DURATION_S = 11.2; // volta completa bem fluida e elegante
const STEP_MS = (SWEEP_DURATION_S * 1000) / RADAR_BLIPS.length; // 2800ms por quadrante
const FIRST_HIT_MS = STEP_MS / 2; // 1400ms (feixe cruza 45°)
const VISIBLE_MS = 2150; // tempo visível antes de iniciar o fade-out suave

const RADAR_EDGE_FADE_MASK =
  "radial-gradient(circle at center, rgba(0,0,0,1) 54%, rgba(0,0,0,0.5) 76%, rgba(0,0,0,0) 100%)";

/**
 * Radar flutuante sem borda dura: as bordas externas se dissolvem suavemente no fundo
 * via máscara radial + halo difuso, enquanto as notificações surgem nítidas sobre cada ponto.
 */
export function HeroRadarShowcase() {
  const prefersReducedMotion = useReducedMotion();
  const [activeIdx, setActiveIdx] = useState<number | null>(prefersReducedMotion ? 0 : null);
  const [pingCount, setPingCount] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setActiveIdx(0);
      return;
    }

    let currentIdx = 0;
    let intervalId: number | undefined;
    let hideTimer: number | undefined;

    const triggerHit = () => {
      const hitIdx = currentIdx;
      currentIdx = (currentIdx + 1) % RADAR_BLIPS.length;

      setActiveIdx(hitIdx);
      setPingCount((c) => c + 1);

      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        setActiveIdx((prev) => (prev === hitIdx ? null : prev));
      }, VISIBLE_MS);
    };

    const startTimer = window.setTimeout(() => {
      triggerHit();
      intervalId = window.setInterval(triggerHit, STEP_MS);
    }, FIRST_HIT_MS);

    return () => {
      window.clearTimeout(startTimer);
      if (intervalId !== undefined) window.clearInterval(intervalId);
      if (hideTimer !== undefined) window.clearTimeout(hideTimer);
    };
  }, [prefersReducedMotion]);

  return (
    <div className="relative flex flex-col items-center justify-center py-4 sm:py-6">
      {/* Halo difuso (gaussian blur) ao redor do radar para dissolver no fundo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-full bg-[var(--brand)]/[0.07] blur-3xl dark:bg-[var(--brand)]/[0.16]"
      />

      {/* Palco circular do Radar */}
      <div className="relative mx-auto flex aspect-square w-full max-w-[340px] items-center justify-center select-none sm:max-w-[390px]">
        {/* Camada mascarada: disco, anéis, eixos e feixe dissolvem suavemente nas bordas */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            maskImage: RADAR_EDGE_FADE_MASK,
            WebkitMaskImage: RADAR_EDGE_FADE_MASK,
          }}
        >
          {/* Disco radial translúcido com blur sutil */}
          <div
            className="absolute inset-0 rounded-full blur-[2px]"
            style={{
              background:
                "radial-gradient(circle at center, color-mix(in srgb, var(--surface) 78%, transparent) 0%, color-mix(in srgb, var(--surface) 45%, transparent) 55%, transparent 100%)",
            }}
          />

          {/* Anéis concêntricos e eixos (sem borda externa dura) */}
          <div className="absolute inset-[10%] rounded-full border border-[var(--brand)]/18 dark:border-[var(--brand)]/28" />
          <div className="absolute inset-[24%] rounded-full border border-[var(--brand)]/22 dark:border-[var(--brand)]/32" />
          <div className="absolute inset-[38%] rounded-full border border-[var(--brand)]/26 dark:border-[var(--brand)]/36" />
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--brand)]/14 dark:bg-[var(--brand)]/22" />
          <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[var(--brand)]/14 dark:bg-[var(--brand)]/22" />

          {/* Feixe giratório do radar (100% GPU via transform rotate) */}
          {!prefersReducedMotion && (
            <m.div
              className="absolute inset-0 rounded-full will-change-transform"
              style={{
                background:
                  "conic-gradient(from 0deg, transparent 0deg, transparent 278deg, color-mix(in srgb, var(--brand) 5%, transparent) 318deg, color-mix(in srgb, var(--brand) 26%, transparent) 354deg, color-mix(in srgb, var(--brand) 74%, transparent) 360deg)",
              }}
              animate={{ rotate: 360 }}
              transition={{
                duration: SWEEP_DURATION_S,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          )}
        </div>

        {/* Núcleo central nítido */}
        <div className="relative z-10 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--brand)] shadow-[0_0_22px_rgba(0,0,238,0.45)]">
          <span className="h-2 w-2 rounded-full bg-white" />
        </div>

        {/* Pontos de licitação + notificação com fade-in / fade-out suave */}
        {RADAR_BLIPS.map((blip, idx) => {
          const isHit = idx === activeIdx;
          return (
            <div
              key={blip.id}
              style={{ left: blip.x, top: blip.y }}
              className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 ${
                isHit ? "z-30" : "z-20"
              }`}
            >
              {/* Onda de pulso lenta e suave quando o feixe cruza a bolinha */}
              {isHit && !prefersReducedMotion && (
                <m.span
                  key={`${blip.id}-ring-${pingCount}`}
                  initial={{ scale: 0.75, opacity: 0.75 }}
                  animate={{ scale: 3.6, opacity: 0 }}
                  transition={{ duration: 1.8, ease: "easeOut" }}
                  className="absolute inset-0 rounded-full border-2 border-[var(--brand)]"
                />
              )}

              {/* Bolinha do radar */}
              <m.span
                animate={{
                  scale: isHit ? 1.28 : 0.88,
                  opacity: isHit ? 1 : 0.36,
                }}
                transition={{ duration: 0.5, ease: "easeInOut" }}
                className="block h-3.5 w-3.5 rounded-full border-2 border-[var(--surface)] bg-[var(--brand)] shadow-[0_0_16px_rgba(0,0,238,0.55)]"
              />

              {/* Notificação flutuante com fade-in / fade-out suave */}
              <AnimatePresence>
                {isHit && (
                  <m.div
                    key={`${blip.id}-toast`}
                    initial={{ opacity: 0, scale: 0.92, y: 8 }}
                    animate={{
                      opacity: 1,
                      scale: 1,
                      y: 0,
                      transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
                    }}
                    exit={{
                      opacity: 0,
                      scale: 0.96,
                      y: -4,
                      transition: { duration: 0.55, ease: "easeInOut" },
                    }}
                    className={`absolute ${blip.popupClass} w-max max-w-[220px] rounded-[14px] bg-[var(--surface)] px-3.5 py-2.5 shadow-[0_16px_38px_-12px_rgba(0,0,0,0.22)] ring-1 ring-black/[0.06] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.6)] dark:ring-white/[0.1]`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--brand)]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand)]" />
                        {blip.tag}
                      </span>
                      <span className="font-mono-num text-[11px] font-semibold text-[var(--ink)]">
                        {blip.score}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3 text-[11.5px] text-[var(--ink-secondary)]">
                      <span className="font-medium text-[var(--ink)]">{blip.modality}</span>
                      <span className="inline-flex items-center gap-1 text-[10px] text-[var(--ink-muted)]">
                        <Lock className="h-2.5 w-2.5" />
                        No painel
                      </span>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Legenda discreta abaixo do radar */}
      <div className="mt-4 inline-flex items-center gap-2 text-[12px] font-medium text-[var(--ink-secondary)]">
        <span className="h-2 w-2 rounded-full bg-[var(--brand)]" />
        <span>Radar PNCP · 27 estados · 0 senhas</span>
      </div>
    </div>
  );
}
