"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, Briefcase, Building2, Loader2, Lock } from "lucide-react";

type AccountType = "empresa" | "assessoria";

interface MagicLinkLoginFormProps {
  initialCnpj?: string;
  initialAccountType?: AccountType;
}

export function MagicLinkLoginForm({
  initialCnpj,
  initialAccountType = "empresa",
}: MagicLinkLoginFormProps) {
  const [accountType, setAccountType] = useState<AccountType>(initialAccountType);
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMsg(null);
    setStatusMsg(null);

    if (!email.trim() || !email.includes("@")) {
      setErrorMsg("Informe um e-mail válido.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/request-magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          accountType,
          cnpj: accountType === "empresa" ? initialCnpj : undefined,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Não foi possível enviar o link agora.");
        return;
      }

      setStatusMsg(
        data?.message ??
          "Se este e-mail estiver habilitado, enviamos um link único de acesso.",
      );
      setEmail("");
    } catch {
      setErrorMsg("Erro de conexão. Tente novamente em instantes.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
      {/* Seletor de perfil de acesso */}
      <div
        role="tablist"
        aria-label="Tipo de conta"
        className="grid grid-cols-2 gap-1.5 rounded-[14px] bg-[var(--surface-elevated)] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={accountType === "empresa"}
          onClick={() => setAccountType("empresa")}
          className={`flex items-center justify-center gap-1.5 rounded-[10px] px-3 py-2 text-[12.5px] font-semibold transition-colors ${
            accountType === "empresa"
              ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
              : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          Sou Empresa
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={accountType === "assessoria"}
          onClick={() => setAccountType("assessoria")}
          className={`flex items-center justify-center gap-1.5 rounded-[10px] px-3 py-2 text-[12.5px] font-semibold transition-colors ${
            accountType === "assessoria"
              ? "bg-[var(--brand)] text-white shadow-xs"
              : "text-[var(--ink-secondary)] hover:text-[var(--ink)]"
          }`}
        >
          <Building2 className="h-3.5 w-3.5" />
          Sou Assessoria
        </button>
      </div>

      <div>
        <label htmlFor="email-login" className="block text-[13px] text-[var(--ink-secondary)]">
          E-mail
        </label>
        <input
          id="email-login"
          type="email"
          autoComplete="email"
          placeholder={
            accountType === "assessoria"
              ? "contato@suaassessoria.com.br"
              : "voce@suaempresa.com.br"
          }
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="input-field mt-1.5 h-12 w-full px-4 text-[14.5px]"
        />
      </div>

      <button type="submit" disabled={loading} className="btn-primary h-12 w-full px-5 text-[14.5px]">
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Enviando link...
          </>
        ) : (
          <>
            <Lock className="h-4 w-4" />
            {accountType === "assessoria" ? "Entrar como Assessoria" : "Entrar sem senha"}
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>

      {errorMsg && (
        <p role="alert" className="text-[12.5px] text-[var(--danger)]">
          {errorMsg}
        </p>
      )}
      {statusMsg && (
        <p
          role="status"
          className="rounded-[12px] bg-[var(--surface-elevated)] p-3.5 text-[12.5px] leading-relaxed text-[var(--ink-secondary)]"
        >
          {statusMsg}
        </p>
      )}
    </form>
  );
}
