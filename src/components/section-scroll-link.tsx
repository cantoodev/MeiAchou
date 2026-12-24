"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";

const SCROLL_TARGET_KEY = "meiachou-scroll-target";

function scrollToSection(sectionId: string) {
  const el = document.getElementById(sectionId);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  if (window.location.hash) {
    window.history.replaceState(
      null,
      "",
      window.location.pathname + window.location.search,
    );
  }
}

interface SectionScrollLinkProps {
  sectionId: string;
  className?: string;
  children: ReactNode;
}

export function SectionScrollLink({
  sectionId,
  className,
  children,
}: SectionScrollLinkProps) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname !== "/") return;
    const pending = window.sessionStorage.getItem(SCROLL_TARGET_KEY);
    if (pending !== sectionId) return;

    window.sessionStorage.removeItem(SCROLL_TARGET_KEY);
    const timer = window.setTimeout(() => {
      scrollToSection(sectionId);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [pathname, sectionId]);

  function handleClick() {
    if (pathname === "/") {
      scrollToSection(sectionId);
      return;
    }
    window.sessionStorage.setItem(SCROLL_TARGET_KEY, sectionId);
    router.push("/");
  }

  return (
    <button type="button" onClick={handleClick} className={className}>
      {children}
    </button>
  );
}
