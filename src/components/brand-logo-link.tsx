"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

interface BrandLogoLinkProps {
  href: string;
  ariaLabel: string;
  className?: string;
  onSameRouteClick?: () => void;
  children: ReactNode;
}

/**
 * Link inteligente para o logo e itens da navbar:
 * - Se já estiver na rota de destino, evita reload e rola suavemente para o topo.
 * - Se estiver em outra rota, navega normalmente pelo Next.js Link.
 */
export function BrandLogoLink({
  href,
  ariaLabel,
  className,
  onSameRouteClick,
  children,
}: BrandLogoLinkProps) {
  const pathname = usePathname();

  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    const cleanTarget = href.split("#")[0]?.split("?")[0] || "/";
    if (pathname === cleanTarget) {
      event.preventDefault();
      onSameRouteClick?.();
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }
  }

  return (
    <Link href={href} aria-label={ariaLabel} className={className} onClick={handleClick}>
      {children}
    </Link>
  );
}
