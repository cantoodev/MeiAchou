import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { FadeUp } from "@/components/motion-provider";

export const metadata: Metadata = {
  title: "Termos de Uso",
  description: "Termos de uso da plataforma Mei Achou para triagem e organização em compras públicas.",
  alternates: {
    canonical: "/termos",
  },
};

export default function TermosPage() {
  return (
    <div className="min-h-screen">
      <Navbar variant="minimal" />

      <main className="mx-auto max-w-2xl px-5 py-14">
        <FadeUp>
          <Link href="/" className="text-[13px] text-[var(--ink-muted)] hover:text-[var(--ink)]">
            ← Voltar para o Mei Achou
          </Link>
          <h1 className="mt-5 font-display text-[32px] text-[var(--ink)]">Termos de Uso</h1>
          <p className="mt-1.5 text-[13px] text-[var(--ink-muted)]">
            Cobertura nacional · Brasil (27 estados)
          </p>

          <div className="surface-card mt-7 space-y-5 p-8 text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
            <p>
              O <strong className="font-semibold text-[var(--ink)]">Mei Achou</strong> é uma
              ferramenta de organização, triagem e apoio à preparação para compras públicas voltada
              a MEI, ME e EPP.
            </p>
            <p>
              <strong className="font-semibold text-[var(--ink)]">
                O edital oficial sempre prevalece:
              </strong>{" "}
              resumos, semáforos, checklists e cálculos exibidos na plataforma servem apenas como
              apoio à leitura e decisão. Antes de apresentar qualquer proposta, cabe exclusivamente
              à empresa conferir o edital completo, anexos, prazos e exigências diretamente no
              portal oficial do órgão comprador.
            </p>
            <p>
              <strong className="font-semibold text-[var(--ink)]">
                Sem envio automático e sem garantia de vitória:
              </strong>{" "}
              o Mei Achou não envia propostas, não opera robô de lances e não garante habilitação ou
              vitória em qualquer contratação pública. O resultado depende do preço, regularidade
              documental e concorrência.
            </p>
            <p>
              <strong className="font-semibold text-[var(--ink)]">Segurança de acesso:</strong>{" "}
              nunca solicitamos sua senha do gov.br, SICAF ou portais de compras públicas. O acesso
              à área do cliente ocorre por link único enviado ao seu e-mail.
            </p>
          </div>
        </FadeUp>
      </main>
    </div>
  );
}
