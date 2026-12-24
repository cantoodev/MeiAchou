"use client";

import type { ReactNode } from "react";
import { LazyMotion, MotionConfig, domAnimation } from "framer-motion";

export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation} strict>
        {children}
      </LazyMotion>
    </MotionConfig>
  );
}

/**
 * Entrada suave via CSS puro: garante que o conteúdo nunca fique travado em
 * opacity: 0 durante navegações client-side do Next.js App Router ou zoom.
 */
export function FadeUp({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div
      style={delay > 0 ? { animationDelay: `${delay}s` } : undefined}
      className={`animate-fade-up ${className ?? ""}`.trim()}
    >
      {children}
    </div>
  );
}
