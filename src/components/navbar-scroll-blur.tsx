"use client";

import { useEffect, useState } from "react";

/**
 * Véu superior em gradiente que aparece suavemente ao rolar a página,
 * dissolvendo o conteúdo que passa por trás da navbar para manter logo,
 * pílula central e ações sempre em destaque sem criar barra dura.
 */
export function NavbarScrollBlur() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      aria-hidden="true"
      data-scrolled={scrolled ? "true" : "false"}
      className="nav-scroll-veil"
    />
  );
}
