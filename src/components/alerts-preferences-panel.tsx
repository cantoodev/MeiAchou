"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, Check, Loader2, RefreshCw } from "lucide-react";

interface AlertsPreferencesPanelProps {
  companyId: string;
  companyName: string;
}

type NotificationScope = "vale_only" | "vale_and_avalie";

interface PreferencesPayload {
  radiusKm: number;
  minValue: number | null;
  maxValue: number | null;
  includedTerms?: string[];
  excludedTerms: string[];
  notificationScope?: NotificationScope;
}

export function AlertsPreferencesPanel({
  companyId,
  companyName,
}: AlertsPreferencesPanelProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [radiusKm, setRadiusKm] = useState(80);
  const [minValue, setMinValue] = useState("");
  const [maxValue, setMaxValue] = useState("");
  const [includedTermsText, setIncludedTermsText] = useState("");
  const [excludedTermsText, setExcludedTermsText] = useState("");
  const [notificationScope, setNotificationScope] =
    useState<NotificationScope>("vale_only");
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch("/api/app/preferencias")
      .then(async (res) => {
        if (!res.ok) throw new Error("Falha ao carregar preferências.");
        return (await res.json()) as PreferencesPayload;
      })
      .then((data) => {
        if (cancelled) return;
        setRadiusKm(data.radiusKm);
        setMinValue(data.minValue !== null ? String(data.minValue) : "");
        setMaxValue(data.maxValue !== null ? String(data.maxValue) : "");
        setIncludedTermsText((data.includedTerms ?? []).join(", "));
        setExcludedTermsText(data.excludedTerms.join(", "));
        setNotificationScope(
          data.notificationScope === "vale_and_avalie" ? "vale_and_avalie" : "vale_only",
        );
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("Não foi possível carregar suas preferências.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [companyId]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    setErrorMsg(null);

    const includedTerms = includedTermsText
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    const excludedTerms = excludedTermsText
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length >= 2);

    try {
      const res = await fetch("/api/app/preferencias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId,
          radiusKm,
          minValue: minValue.trim() ? Number(minValue) : null,
          maxValue: maxValue.trim() ? Number(maxValue) : null,
          includedTerms,
          excludedTerms,
          notificationScope,
          recalculateMatches: true,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorMsg(data?.error ?? "Não foi possível salvar suas preferências.");
        return;
      }

      const valeCount = data?.matchSummary?.valeCount;
      setStatusMsg(
        typeof valeCount === "number"
          ? `Preferências salvas, raio do Mapa ajustado para ${radiusKm} km e Radar recalculado (${valeCount} com semáforo "Vale").`
          : "Preferências e notificações atualizadas.",
      );
      router.refresh();
    } catch {
      setErrorMsg("Erro de rede ao salvar preferências.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="surface-card mt-5 p-6 sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-display text-[19px] text-[var(--ink)]">
            <Bell className="h-4 w-4 text-[var(--brand)]" />
            Meus Alertas &amp; Preferências do Radar
          </h2>
          <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
            Ajuste o raio de atendimento (usado no Radar e no Mapa), faixa de valor,
            palavras-chave de interesse e quais editais aparecem nas notificações de{" "}
            <strong>{companyName}</strong>.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-10 text-[13.5px] text-[var(--ink-muted)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
          Carregando preferências...
        </div>
      ) : (
        <form onSubmit={handleSave} className="mt-6 space-y-6">
          <div className="grid gap-4 sm:grid-cols-3 text-[13px]">
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Raio de atendimento (km)</span>
              <input
                type="number"
                min={10}
                max={1000}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value) || 80)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Valor mínimo estimado (R$)</span>
              <input
                type="number"
                min={0}
                step="500"
                placeholder="Sem mínimo"
                value={minValue}
                onChange={(e) => setMinValue(e.target.value)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
            <label className="block">
              <span className="text-[var(--ink-secondary)]">Valor máximo estimado (R$)</span>
              <input
                type="number"
                min={0}
                step="1000"
                placeholder="Ex.: 80000"
                value={maxValue}
                onChange={(e) => setMaxValue(e.target.value)}
                className="input-field font-mono-num mt-1.5 h-10 w-full px-3.5 text-[14px]"
              />
            </label>
          </div>

          <label className="block text-[13px]">
            <span className="text-[var(--ink-secondary)]">
              Palavras-chave de interesse (termos extras para o Radar — separados por vírgula)
            </span>
            <input
              type="text"
              placeholder="Ex.: manutenção de computadores, impressão, café, locação de tendas"
              value={includedTermsText}
              onChange={(e) => setIncludedTermsText(e.target.value)}
              className="input-field mt-1.5 h-10 w-full px-3.5 text-[13.5px]"
            />
          </label>

          <label className="block text-[13px]">
            <span className="text-[var(--ink-secondary)]">
              Termos negativos (o que sua empresa NÃO faz — separados por vírgula)
            </span>
            <input
              type="text"
              placeholder="Ex.: trio elétrico, pavimentação asfáltica, obra hospitalar"
              value={excludedTermsText}
              onChange={(e) => setExcludedTermsText(e.target.value)}
              className="input-field mt-1.5 h-10 w-full px-3.5 text-[13.5px]"
            />
          </label>

          {/* Preferência de notificações no painel (sininho) */}
          <div className="rounded-[16px] bg-[var(--bg)] p-5 space-y-3.5">
            <div>
              <p className="text-[13.5px] font-semibold text-[var(--ink)]">
                Notificações no painel (Alertas rápidos)
              </p>
              <p className="mt-0.5 text-[12.5px] text-[var(--ink-muted)]">
                Escolha quais oportunidades devem aparecer no sininho de alertas junto com o aviso
                de vencimento de certidões.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-[14px] p-3.5 transition-colors ${
                  notificationScope === "vale_only"
                    ? "bg-[var(--brand-soft)] text-[var(--ink)]"
                    : "bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                <input
                  type="radio"
                  name="notificationScope"
                  value="vale_only"
                  checked={notificationScope === "vale_only"}
                  onChange={() => setNotificationScope("vale_only")}
                  className="mt-1 h-4 w-4 accent-[var(--brand)]"
                />
                <div>
                  <p className="text-[13.5px] font-semibold text-[var(--ink)]">
                    Apenas editais “Vale”
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
                    Menos ruído: avisa só quando surgir edital de alta aderência ao seu perfil.
                  </p>
                </div>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-[14px] p-3.5 transition-colors ${
                  notificationScope === "vale_and_avalie"
                    ? "bg-[var(--brand-soft)] text-[var(--ink)]"
                    : "bg-[var(--surface)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                }`}
              >
                <input
                  type="radio"
                  name="notificationScope"
                  value="vale_and_avalie"
                  checked={notificationScope === "vale_and_avalie"}
                  onChange={() => setNotificationScope("vale_and_avalie")}
                  className="mt-1 h-4 w-4 accent-[var(--brand)]"
                />
                <div>
                  <p className="text-[13.5px] font-semibold text-[var(--ink)]">
                    Editais “Vale” e “Avalie”
                  </p>
                  <p className="mt-0.5 text-[12px] leading-snug text-[var(--ink-secondary)]">
                    Mais cobertura: inclui oportunidades de aderência média para você revisar.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {errorMsg && (
            <p className="rounded-[12px] bg-[var(--danger-soft)] px-4 py-2.5 text-[13px] text-[var(--danger)]">
              {errorMsg}
            </p>
          )}
          {statusMsg && (
            <p className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[var(--brand)]">
              <Check className="h-4 w-4" />
              {statusMsg}
            </p>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="btn-primary h-11 px-6 text-[13.5px]"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Recalculando radar...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Salvar e recalcular Radar
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
