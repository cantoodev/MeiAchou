import type { Metadata } from "next";
import Link from "next/link";
import { Navbar } from "@/components/navbar";
import { FadeUp } from "@/components/motion-provider";

export const metadata: Metadata = {
  title: "Política de Privacidade (LGPD)",
  description: "Política de privacidade e tratamento de dados (LGPD) da plataforma Mei Achou.",
  alternates: {
    canonical: "/privacidade",
  },
};

export default function PrivacidadePage() {
  return (
    <div className="min-h-screen">
      <Navbar variant="minimal" />

      <main className="mx-auto max-w-2xl px-5 py-14">
        <FadeUp>
          <Link href="/" className="text-[13px] text-[var(--ink-muted)] hover:text-[var(--ink)]">
            ← Voltar para o Mei Achou
          </Link>
          <h1 className="mt-5 font-display text-[32px] text-[var(--ink)]">
            Política de Privacidade (LGPD)
          </h1>
          <p className="mt-1.5 text-[13px] text-[var(--ink-muted)]">
            Cobertura nacional · Brasil (27 estados)
          </p>

          <div className="surface-card mt-7 space-y-5 p-8 text-[14.5px] leading-relaxed text-[var(--ink-secondary)]">
            <p>
              <strong className="font-semibold text-[var(--ink)]">Minimização de dados:</strong> na
              consulta pública inicial utilizamos apenas o CNPJ para buscar informações cadastrais
              públicas (razão social, porte, cidade/UF e CNAEs). Coletamos nome, e-mail e WhatsApp
              somente quando você decide criar acesso ou receber alertas.
            </p>
            <p>
              <strong className="font-semibold text-[var(--ink)]">
                Sem upload de certidões no MVP:
              </strong>{" "}
              não armazenamos arquivos PDF de certidões, documentos pessoais ou senhas de sistemas
              governamentais. Guardamos apenas o status e a data de vencimento declarada por você
              para envio de lembretes.
            </p>
            <p>
              <strong className="font-semibold text-[var(--ink)]">
                Consentimento e descadastro (opt-in/opt-out):
              </strong>{" "}
              alertas por WhatsApp e e-mail só são enviados com sua autorização expressa. Você pode
              interromper os avisos a qualquer momento na área do cliente ou respondendo{" "}
              <em>PARAR</em> no WhatsApp.
            </p>
            <p>
              <strong className="font-semibold text-[var(--ink)]">
                Exclusão e direitos do titular:
              </strong>{" "}
              você pode solicitar acesso, correção ou exclusão dos seus dados pessoais a qualquer
              momento, respeitando apenas eventuais prazos legais/fiscais obrigatórios.
            </p>
          </div>
        </FadeUp>
      </main>
    </div>
  );
}
