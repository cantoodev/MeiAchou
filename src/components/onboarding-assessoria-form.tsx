"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";

export function OnboardingAssessoriaForm() {
  const router = useRouter();
  const [assessoriaName, setAssessoriaName] = useState("");
  // Canais externos (WhatsApp/e-mail) em standby até a integração ficar pronta
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (assessoriaName.trim().length < 2) {
      setError("Informe o nome da sua assessoria ou consultoria.");
      return;
    }
    if (!termsAccepted) {
      setError("Aceite os Termos de Uso e a Política de Privacidade para continuar.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/app/onboarding-assessoria", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assessoriaName: assessoriaName.trim(),
          whatsapp: "",
          whatsappOptIn: false,
          emailOptIn: false,
          termsAccepted: true,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Não foi possível ativar sua conta de assessoria agora.");
        return;
      }

      router.push("/app");
      router.refresh();
    } catch {
      setError("Erro de conexão. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="surface-card mt-7 space-y-5 p-7 text-left sm:p-8"
      noValidate
    >
      <div>
        <label htmlFor="onb-assessoria-name" className="block text-[13px] text-[var(--ink-secondary)]">
          Nome da assessoria ou consultor(a)
        </label>
        <input
          id="onb-assessoria-name"
          type="text"
          placeholder="Ex.: Silva Licitações ou João Consultoria"
          value={assessoriaName}
          onChange={(e) => setAssessoriaName(e.target.value)}
          maxLength={100}
          className="input-field mt-1.5 h-12 w-full px-4 text-[14.5px]"
        />
      </div>

      <div className="space-y-3 border-t border-[var(--hairline)] pt-4 text-[13px] text-[var(--ink-secondary)]">
        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={termsAccepted}
            onChange={(e) => setTermsAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[var(--brand)]"
          />
          <span>
            Li e concordo com os{" "}
            <Link href="/termos" className="font-semibold text-[var(--brand)] hover:underline">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className="font-semibold text-[var(--brand)] hover:underline">
              Política de Privacidade
            </Link>
            .
          </span>
        </label>
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-[var(--danger)]">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className="btn-primary h-12 w-full px-6 text-[14.5px]">
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Preparando painel da assessoria...
          </>
        ) : (
          <>
            Entrar no painel da assessoria
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
