"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { formatCnpj, isValidCnpj, stripCnpj } from "@/lib/security/cnpj";

interface OnboardingCompanyFormProps {
  initialCnpj?: string;
}

export function OnboardingCompanyForm({ initialCnpj }: OnboardingCompanyFormProps) {
  const router = useRouter();
  const [cnpj, setCnpj] = useState(() => (initialCnpj ? formatCnpj(initialCnpj) : ""));
  const [radiusKm, setRadiusKm] = useState(80);
  const [minValue, setMinValue] = useState("1500");
  const [maxValue, setMaxValue] = useState("80000");
  // Canais externos em standby para o lançamento (notificações ativas dentro do painel)
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const digits = stripCnpj(cnpj);
    if (!isValidCnpj(digits)) {
      setError("Informe um CNPJ válido com 14 números.");
      return;
    }
    if (!termsAccepted) {
      setError("Aceite os Termos de Uso e a Política de Privacidade para continuar.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/app/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cnpj: digits,
          radiusKm,
          minValue: minValue ? Number(minValue) : null,
          maxValue: maxValue ? Number(maxValue) : null,
          whatsapp: "",
          whatsappOptIn: false,
          emailOptIn: false,
          termsAccepted: true,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? "Não foi possível vincular sua empresa agora.");
        return;
      }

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
        <label htmlFor="onb-cnpj" className="block text-[13px] text-[var(--ink-secondary)]">
          CNPJ da sua empresa
        </label>
        <input
          id="onb-cnpj"
          type="text"
          inputMode="numeric"
          placeholder="00.000.000/0001-00"
          value={cnpj}
          onChange={(e) => setCnpj(formatCnpj(e.target.value))}
          maxLength={18}
          className="input-field font-mono-num mt-1.5 h-12 w-full px-4 text-[14.5px]"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block text-[13px]">
          <span className="text-[var(--ink-secondary)]">Raio de atendimento (km)</span>
          <input
            type="number"
            min={10}
            max={500}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value) || 80)}
            className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[14px]"
          />
        </label>
        <label className="block text-[13px]">
          <span className="text-[var(--ink-secondary)]">Valor mínimo (R$)</span>
          <input
            type="number"
            min={0}
            value={minValue}
            onChange={(e) => setMinValue(e.target.value)}
            className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[14px]"
          />
        </label>
        <label className="block text-[13px]">
          <span className="text-[var(--ink-secondary)]">Valor máximo (R$)</span>
          <input
            type="number"
            min={0}
            value={maxValue}
            onChange={(e) => setMaxValue(e.target.value)}
            className="input-field font-mono-num mt-1.5 h-11 w-full px-3.5 text-[14px]"
          />
        </label>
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
            Vinculando empresa e buscando oportunidades...
          </>
        ) : (
          <>
            Concluir cadastro e ver oportunidades
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}
