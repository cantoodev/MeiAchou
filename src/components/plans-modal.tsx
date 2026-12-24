"use client";

import { AnimatePresence, m } from "framer-motion";
import { ArrowRight, Building2, Check, MessageCircle, X } from "lucide-react";
import type { PlanId } from "@/modules/planos/entitlements";

interface PlansModalProps {
  open: boolean;
  currentPlanId: PlanId;
  currentPlanName: string;
  highlightedPlan?: PlanId | null;
  onClose: () => void;
}

interface ModalPlanCard {
  id: Exclude<PlanId, "free">;
  badge: string;
  title: string;
  price: string;
  subtitle: string;
  featured?: boolean;
  items: string[];
}

const WHATSAPP_SALES_PHONE = "5531975433150";

function buildPlanWhatsAppUrl(plan: ModalPlanCard): string {
  const message = `Olá! Quero ativar o plano ${plan.title} (${plan.price}/mês) no Mei Achou. Pode me ajudar com a liberação da minha conta?`;
  return `https://wa.me/${WHATSAPP_SALES_PHONE}?text=${encodeURIComponent(message)}`;
}

const MODAL_PLANS: ModalPlanCard[] = [
  {
    id: "essencial",
    badge: "1 CNPJ",
    title: "Essencial",
    price: "R$ 49,90",
    subtitle: "Para acompanhar o mercado público todo dia sem perder prazo.",
    items: [
      "Radar PNCP completo nos 27 estados",
      "Semáforo explicado (Vale / Avalie / Ignore) e busca livre",
      "Mapa de calor de compras e Mapa de Caronas (ARP)",
      "Carteira de certidões com alertas de vencimento",
    ],
  },
  {
    id: "pronto_para_disputar",
    badge: "1 CNPJ · Mais escolhido",
    title: "Pronto para Disputar",
    price: "R$ 79,90",
    subtitle: "Para montar proposta no lucro, evitar pegadinhas e controlar contratos.",
    featured: true,
    items: [
      "Tudo do plano Essencial liberado",
      "Copiloto Start, Watchdog e jurisprudência do TCU",
      "Calculadora em 3 cenários + gerador de proposta",
      "Fornecedor 360° (CEIS/CNEP/TCU) e funil Kanban",
      "Score ME/EPP, Risco do Órgão, Setor e Contratos",
    ],
  },
  {
    id: "assessoria",
    badge: "Até 10 CNPJs",
    title: "Assessoria",
    price: "R$ 149,90",
    subtitle: "Para consultorias e assessorias que tocam pregões de vários clientes.",
    items: [
      "Tudo do Pronto para Disputar para cada cliente",
      "Multi-empresa: gerencie até 10 CNPJs no mesmo login",
      "Radar, certidões, Kanban e contratos isolados por CNPJ",
      "Troca rápida entre clientes direto no topo do painel",
    ],
  },
];

export function PlansModal({
  open,
  currentPlanId,
  currentPlanName,
  highlightedPlan,
  onClose,
}: PlansModalProps) {
  const isOnTrial = currentPlanName.toLowerCase().includes("trial");

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <m.button
            type="button"
            aria-label="Fechar janela de planos"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          <m.div
            role="dialog"
            aria-modal="true"
            aria-label="Planos do Mei Achou"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="surface-card relative z-10 max-h-[90vh] w-full max-w-4xl overflow-y-auto p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[11.5px] font-semibold uppercase tracking-wider text-[var(--brand)]">
                  Seu plano atual: {currentPlanName}
                </span>
                <h2 className="mt-3 font-display text-[24px] text-[var(--ink)] sm:text-[28px]">
                  Escolha o plano ideal sem sair do painel
                </h2>
                <p className="mt-1 text-[13.5px] text-[var(--ink-secondary)]">
                  Comece no Essencial para monitorar licitações, suba para o Pronto para Disputar
                  para fechar propostas e contratos, ou use o Assessoria para múltiplos CNPJs.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar"
                className="rail-btn shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              {MODAL_PLANS.map((plan) => {
                const isPaidCurrent = currentPlanId === plan.id && !isOnTrial;
                const isTrialCurrent = currentPlanId === plan.id && isOnTrial;
                const isRecommended = highlightedPlan === plan.id && !isPaidCurrent;
                const isHighlightedCard = plan.featured || isRecommended;

                return (
                  <div
                    key={plan.id}
                    className={`flex flex-col justify-between rounded-[20px] p-5 transition-all ${
                      isHighlightedCard
                        ? "bg-[var(--brand)] text-white"
                        : "bg-[var(--surface)] text-[var(--ink)]"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${
                            isHighlightedCard ? "text-white/80" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          {plan.id === "assessoria" && <Building2 className="h-3.5 w-3.5" />}
                          {plan.badge}
                        </p>
                        {isRecommended && !isTrialCurrent && (
                          <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[10.5px] font-semibold text-white">
                            Libera este recurso
                          </span>
                        )}
                        {isPaidCurrent && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                              isHighlightedCard
                                ? "bg-white/20 text-white"
                                : "bg-[var(--brand-soft)] text-[var(--brand)]"
                            }`}
                          >
                            Plano atual
                          </span>
                        )}
                        {isTrialCurrent && (
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                              isHighlightedCard
                                ? "bg-white/20 text-white"
                                : "bg-[var(--brand-soft)] text-[var(--brand)]"
                            }`}
                          >
                            Em teste
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 font-display text-[20px]">{plan.title}</h3>
                      <p className="font-display font-mono-num mt-1 text-[26px]">
                        {plan.price}{" "}
                        <span
                          className={`font-sans text-[12.5px] font-normal ${
                            isHighlightedCard ? "text-white/80" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          /mês
                        </span>
                      </p>
                      <p
                        className={`mt-1.5 text-[12.5px] leading-relaxed ${
                          isHighlightedCard ? "text-white/85" : "text-[var(--ink-secondary)]"
                        }`}
                      >
                        {plan.subtitle}
                      </p>

                      <ul
                        className={`mt-4 space-y-2 text-[12.5px] ${
                          isHighlightedCard ? "text-white/95" : "text-[var(--ink-secondary)]"
                        }`}
                      >
                        {plan.items.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                isHighlightedCard ? "text-white" : "text-[var(--brand)]"
                              }`}
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {isPaidCurrent ? (
                      <button
                        type="button"
                        disabled
                        className={`mt-5 inline-flex h-10 w-full cursor-default items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold opacity-70 ${
                          isHighlightedCard
                            ? "bg-white text-[#141618]"
                            : "bg-[var(--brand)] text-white"
                        }`}
                      >
                        Plano ativo na conta
                      </button>
                    ) : (
                      <a
                        href={buildPlanWhatsAppUrl(plan)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`mt-5 inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors ${
                          isHighlightedCard
                            ? "bg-white text-[#141618] hover:bg-[#f6f5f2]"
                            : "bg-[var(--brand)] text-white hover:opacity-90"
                        }`}
                      >
                        {isTrialCurrent ? `Ativar ${plan.title}` : `Escolher ${plan.title}`}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>

            <p className="mt-5 flex items-center justify-center gap-2 text-center text-[12.5px] text-[var(--ink-muted)]">
              <MessageCircle className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
              <span>
                Ao escolher um plano, você fala direto conosco no WhatsApp para ativação rápida na
                sua conta.
              </span>
            </p>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
