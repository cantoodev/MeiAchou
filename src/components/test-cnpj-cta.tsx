"use client";

import Link from "next/link";
import type { MouseEvent } from "react";

interface TestCnpjCtaProps {
  className?: string;
  label?: string;
}

export function TestCnpjCta({
  className = "btn-primary hidden h-10 px-5 text-[13.5px] sm:inline-flex",
  label = "Testar CNPJ",
}: TestCnpjCtaProps) {
  function handleClick(e: MouseEvent<HTMLAnchorElement>) {
    if (typeof window !== "undefined" && window.location.pathname === "/") {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      window.setTimeout(() => {
        const input = document.getElementById("cnpj-input") as HTMLInputElement | null;
        input?.focus({ preventScroll: true });
      }, 280);
    }
  }

  return (
    <Link href="/#inicio" onClick={handleClick} className={className}>
      {label}
    </Link>
  );
}
