import Link from "next/link";
import { NavbarScrollBlur } from "@/components/navbar-scroll-blur";
import { ThemeToggle } from "@/components/theme-toggle";
import { TestCnpjCta } from "@/components/test-cnpj-cta";
import { BrandLogoLink } from "@/components/brand-logo-link";
import { SectionScrollLink } from "@/components/section-scroll-link";

interface NavbarProps {
  variant?: "public" | "app" | "admin" | "minimal";
  isAuthenticated?: boolean;
}

export function BrandWordmark({ size = "md" }: { size?: "sm" | "md" }) {
  return (
    <span
      className={`inline-flex items-baseline whitespace-nowrap tracking-tight ${
        size === "sm" ? "text-[17px]" : "text-[20px]"
      }`}
    >
      <span className="font-sans font-normal italic text-[var(--ink)]">Mei</span>
      <span className="font-display font-semibold text-[var(--brand)]">Achou</span>
    </span>
  );
}

export function Navbar({ variant = "public", isAuthenticated = false }: NavbarProps) {
  const logoHref = isAuthenticated || variant === "app" ? "/app" : "/";
  const logoLabel =
    logoHref === "/app"
      ? "Mei Achou — Voltar ao topo do painel"
      : "Mei Achou — Voltar ao topo da página inicial";

  return (
    <>
      <NavbarScrollBlur />
      <header className="sticky top-4 z-40 mx-auto w-full max-w-[1180px] px-5">
        <div className="flex items-center justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-4">
          {/* Esquerda (fora da pílula): Logo limpa com scroll ao topo ou destino logado */}
          <div className="justify-self-start">
            <BrandLogoLink href={logoHref} ariaLabel={logoLabel}>
              <BrandWordmark />
            </BrandLogoLink>
          </div>

          {/* Centro: ÚNICO elemento com efeito glass escuro (padrão Vamos Orçar) */}
          <div className="hidden justify-self-center sm:block">
            <nav
              aria-label="Navegação principal"
              className="nav-glass-pill flex items-center gap-1 rounded-full p-1.5 text-[13px] text-white/80"
            >
              {(variant === "public" || variant === "minimal") && (
                <>
                  <SectionScrollLink
                    sectionId="diagnostico"
                    className="cursor-pointer rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Diagnóstico
                  </SectionScrollLink>
                  <SectionScrollLink
                    sectionId="como-funciona"
                    className="cursor-pointer rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Como funciona
                  </SectionScrollLink>
                  <SectionScrollLink
                    sectionId="planos"
                    className="cursor-pointer rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Planos
                  </SectionScrollLink>
                  <SectionScrollLink
                    sectionId="duvidas"
                    className="cursor-pointer rounded-full px-3.5 py-1.5 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Dúvidas
                  </SectionScrollLink>
                </>
              )}

              {variant === "app" && (
                <>
                  <BrandLogoLink
                    href="/app"
                    ariaLabel="Painel — voltar ao topo"
                    className="rounded-full bg-white px-4 py-1.5 font-semibold text-[#141618] transition-colors"
                  >
                    Painel
                  </BrandLogoLink>
                  <Link
                    href="/"
                    className="rounded-full px-4 py-1.5 transition-colors hover:text-white"
                  >
                    Consulta CNPJ
                  </Link>
                </>
              )}

              {variant === "admin" && (
                <>
                  <BrandLogoLink
                    href="/admin"
                    ariaLabel="Curadoria — voltar ao topo"
                    className="rounded-full bg-white px-4 py-1.5 font-semibold text-[#141618] transition-colors"
                  >
                    Curadoria
                  </BrandLogoLink>
                  <BrandLogoLink
                    href="/app"
                    ariaLabel="Painel Cliente"
                    className="rounded-full px-4 py-1.5 transition-colors hover:text-white"
                  >
                    Painel Cliente
                  </BrandLogoLink>
                  <BrandLogoLink
                    href="/"
                    ariaLabel="Site público"
                    className="rounded-full px-4 py-1.5 transition-colors hover:text-white"
                  >
                    Site público
                  </BrandLogoLink>
                </>
              )}
            </nav>
          </div>

          {/* Direita (fora da pílula, sem glass): Tema + Entrar/Painel + CTA desktop */}
          <div className="flex items-center gap-2 justify-self-end sm:gap-2.5">
            <ThemeToggle />
            {(variant === "public" || variant === "minimal") && (
              <>
                {isAuthenticated ? (
                  <Link href="/app" className="btn-primary h-10 px-4 text-[13.5px] sm:px-5">
                    Ir para o painel
                  </Link>
                ) : (
                  <>
                    <Link href="/entrar" className="btn-secondary h-10 px-4 text-[13.5px] sm:px-5">
                      Entrar
                    </Link>
                    <TestCnpjCta />
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
}
