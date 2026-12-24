import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandWordmark } from "@/components/navbar";
import { FadeUp } from "@/components/motion-provider";
import { MagicLinkLoginForm } from "@/components/magic-link-login";
import { formatCnpj, isValidCnpj, stripCnpj } from "@/lib/security/cnpj";
import { getAuthenticatedUser } from "@/lib/security/session";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Entrar",
  description: "Acesse sua conta no Mei Achou com link mágico sem senha.",
  robots: {
    index: false,
    follow: false,
  },
};

interface EntrarPageProps {
  searchParams: Promise<{ cnpj?: string; tipo?: string }>;
}

export default async function EntrarPage({ searchParams }: EntrarPageProps) {
  const params = await searchParams;
  const rawDigits = params.cnpj ? stripCnpj(params.cnpj) : "";
  const validCnpj = rawDigits && isValidCnpj(rawDigits) ? rawDigits : undefined;
  const initialAccountType = params.tipo === "assessoria" ? "assessoria" : "empresa";

  const existingUser = await getAuthenticatedUser().catch(() => null);
  if (existingUser) {
    if (initialAccountType === "assessoria") {
      redirect("/app?tipo=assessoria");
    }
    redirect(validCnpj ? `/app?cnpj=${validCnpj}` : "/app");
  }

  return (
    <main className="flex min-h-svh items-center justify-center px-5 py-10">
      <FadeUp className="surface-card w-full max-w-[440px] p-8 sm:p-9">
        <Link href="/" aria-label="Voltar para o início">
          <BrandWordmark size="sm" />
        </Link>
        <h1 className="mt-5 font-display text-[26px] text-[var(--ink)]">
          Entrar na sua conta
        </h1>
        <p className="mt-1.5 text-[14px] leading-relaxed text-[var(--ink-secondary)]">
          Acesse seu radar de licitações, certidões e kit de proposta sem precisar de senha.
        </p>

        {validCnpj && initialAccountType === "empresa" && (
          <div className="mt-4 rounded-[12px] bg-[var(--brand-soft)] px-3.5 py-2.5 text-[12.5px] text-[var(--brand)]">
            CNPJ <strong className="font-mono-num font-semibold">{formatCnpj(validCnpj)}</strong>{" "}
            salvo — já deixaremos pronto para vincular assim que você entrar.
          </div>
        )}

        <MagicLinkLoginForm
          initialCnpj={validCnpj}
          initialAccountType={initialAccountType}
        />

        <p className="mt-6 text-center text-[12px] text-[var(--ink-muted)]">
          Nunca pedimos senha do gov.br, SICAF ou portais de compras.
        </p>
      </FadeUp>
    </main>
  );
}
