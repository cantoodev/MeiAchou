"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import {
  AnimatePresence,
  m,
  useMotionValueEvent,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";
import {
  ArrowRight,
  Building2,
  Calculator,
  Check,
  Compass,
  Layers,
  Lock,
  MessageCircle,
  Plus,
} from "lucide-react";
import { LANDING_FAQ_ITEMS } from "@/lib/seo";
import { CnpjDiagnosisWorkbench } from "@/components/cnpj-diagnosis-workbench";
import { HeroRadarShowcase } from "@/components/hero-radar-showcase";

const MANIFESTO_WORDS =
  "Chega de abrir dez portais por dia. O Mei Achou filtra o PNCP no Brasil inteiro e entrega só o que vale disputar.".split(
    " ",
  );

function ScrollWord({
  word,
  index,
  total,
  progress,
}: {
  word: string;
  index: number;
  total: number;
  progress: MotionValue<number>;
}) {
  const start = index / total;
  const end = Math.min(1, start + 1.4 / total);
  const opacity = useTransform(progress, [start, end], [0.16, 1]);
  const isHighlight = word === "Mei" || word === "Achou" || word === "vale" || word === "disputar.";

  return (
    <m.span
      style={{ opacity }}
      className={`mr-[0.26em] inline-block ${
        isHighlight ? "text-[var(--brand)]" : "text-[var(--ink)]"
      }`}
    >
      {word}
    </m.span>
  );
}

interface ScrollChapter {
  num: string;
  tag: string;
  title: string;
  summary: string;
  Icon: typeof Compass;
}

const SCROLL_CHAPTERS: ScrollChapter[] = [
  {
    num: "01",
    tag: "Radar nacional",
    title: "O edital certo chega filtrado.",
    summary: "Cruzamento automático por CNAE, distância e semáforo nos 27 estados.",
    Icon: Compass,
  },
  {
    num: "02",
    tag: "Proposta em 1 clique",
    title: "Preço no lucro, sem chute.",
    summary: "Do card do Radar direto para a calculadora com cenários e margem líquida.",
    Icon: Calculator,
  },
  {
    num: "03",
    tag: "Operação sob controle",
    title: "Certidões, funil e escala.",
    summary: "Acompanhe validades, contratos e até 10 CNPJs isolados no modo Assessoria.",
    Icon: Layers,
  },
];

interface PricingTier {
  id: "essencial" | "pronto" | "assessoria";
  name: string;
  capacity: string;
  badge?: string;
  description: string;
  price: string;
  featured?: boolean;
  ctaLabel: string;
  ctaHref: string;
  features: string[];
}

const PRICING_TIERS: PricingTier[] = [
  {
    id: "essencial",
    name: "Essencial",
    capacity: "1 empresa",
    description: "Para monitorar o mercado público todo dia.",
    price: "R$ 49,90",
    ctaLabel: "Começar no Essencial",
    ctaHref: "/entrar",
    features: [
      "Radar PNCP completo nos 27 estados",
      "Semáforo explicado e busca livre nacional",
      "Mapa de calor interativo e Caronas (ARP)",
      "Carteira de certidões com SEFAZ do seu estado",
    ],
  },
  {
    id: "pronto",
    name: "Pronto para Disputar",
    capacity: "1 empresa",
    badge: "Mais escolhido",
    description: "Para precificar com margem e fechar contratos.",
    price: "R$ 79,90",
    featured: true,
    ctaLabel: "Começar Pronto para Disputar",
    ctaHref: "/entrar",
    features: [
      "Tudo do plano Essencial",
      "Alertas de risco no edital e apoio jurídico",
      "Calculadora em 3 cenários + kit de proposta",
      "Funil Kanban, Fornecedor 360° e Contratos",
    ],
  },
  {
    id: "assessoria",
    name: "Assessoria",
    capacity: "Até 10 empresas",
    badge: "7 dias grátis",
    description: "Para consultorias que operam vários clientes.",
    price: "R$ 149,90",
    ctaLabel: "Testar Assessoria grátis",
    ctaHref: "/entrar?tipo=assessoria",
    features: [
      "Tudo do Pronto para Disputar por cliente",
      "Até 10 CNPJs isolados no mesmo login",
      "Radar, certidões e contratos separados",
      "Troca instantânea de empresa no topo",
    ],
  },
];

function StageVisual({ activeIndex }: { activeIndex: number }) {
  return (
    <div className="surface-card relative overflow-hidden p-6 shadow-[0_32px_80px_-34px_rgba(0,0,0,0.24)] sm:p-8">
      <div className="flex items-center justify-between text-[11.5px] text-[var(--ink-muted)]">
        <span className="font-mono-num font-semibold text-[var(--brand)]">
          0{activeIndex + 1} / 03
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg)] px-2.5 py-0.5 text-[11px]">
          <Lock className="h-3 w-3 text-[var(--brand)]" />
          Prévia ilustrativa
        </span>
      </div>

      <div className="mt-6 min-h-[220px]">
        <AnimatePresence mode="wait" initial={false}>
          {activeIndex === 0 && (
            <m.div
              key="vis-0"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3"
            >
              {[
                { label: "Alta aderência", score: "94%", primary: true },
                { label: "Exclusivo ME/EPP", score: "87%", primary: false },
                { label: "Dentro do seu raio", score: "81%", primary: false },
              ].map((item) => (
                <div
                  key={item.label}
                  className={`flex items-center justify-between rounded-[16px] p-4 ${
                    item.primary ? "bg-[var(--brand)] text-white" : "bg-[var(--bg)]"
                  }`}
                >
                  <div className="space-y-1.5">
                    <p
                      className={`text-[13px] font-semibold ${
                        item.primary ? "text-white" : "text-[var(--ink)]"
                      }`}
                    >
                      {item.label}
                    </p>
                    <div
                      className={`h-2 w-40 rounded-full ${
                        item.primary ? "bg-white/25" : "bg-[var(--ink)]/10"
                      }`}
                    />
                  </div>
                  <span
                    className={`font-display font-mono-num text-[20px] ${
                      item.primary ? "text-white" : "text-[var(--brand)]"
                    }`}
                  >
                    {item.score}
                  </span>
                </div>
              ))}
            </m.div>
          )}

          {activeIndex === 1 && (
            <m.div
              key="vis-1"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-4"
            >
              <div className="grid grid-cols-3 gap-3">
                {[
                  { label: "Conservador", bar: "90%", active: false },
                  { label: "Competitivo", bar: "76%", active: true },
                  { label: "Agressivo", bar: "62%", active: false },
                ].map((c) => (
                  <div
                    key={c.label}
                    className={`rounded-[16px] p-4 ${
                      c.active ? "bg-[var(--brand)] text-white" : "bg-[var(--bg)] text-[var(--ink)]"
                    }`}
                  >
                    <p
                      className={`text-[11.5px] font-medium ${
                        c.active ? "text-white/80" : "text-[var(--ink-muted)]"
                      }`}
                    >
                      {c.label}
                    </p>
                    <div
                      className={`mt-4 h-2 w-full overflow-hidden rounded-full ${
                        c.active ? "bg-white/20" : "bg-[var(--surface)]"
                      }`}
                    >
                      <div
                        className={`h-full rounded-full ${
                          c.active ? "bg-white" : "bg-[var(--brand)]"
                        }`}
                        style={{ width: c.bar }}
                      />
                    </div>
                    <p
                      className={`mt-3 text-[11px] font-semibold ${
                        c.active ? "text-white" : "text-[var(--brand)]"
                      }`}
                    >
                      Margem protegida
                    </p>
                  </div>
                ))}
              </div>
              <div className="rounded-[14px] bg-[var(--bg)] px-4 py-3 text-[12.5px] text-[var(--ink-secondary)]">
                Impostos, frete e rascunho de proposta liberados no painel ativo.
              </div>
            </m.div>
          )}

          {activeIndex === 2 && (
            <m.div
              key="vis-2"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -16, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="space-y-3"
            >
              {[
                { title: "Carteira de certidões", status: "Em dia" },
                { title: "Funil Kanban de disputas", status: "Sincronizado" },
                { title: "Multi-empresa (Assessoria)", status: "Até 10 CNPJs" },
              ].map((row) => (
                <div
                  key={row.title}
                  className="flex items-center justify-between rounded-[16px] bg-[var(--bg)] px-4 py-3.5"
                >
                  <span className="text-[13.5px] font-semibold text-[var(--ink)]">{row.title}</span>
                  <span className="rounded-full bg-[var(--brand-soft)] px-3 py-1 text-[11.5px] font-semibold text-[var(--brand)]">
                    {row.status}
                  </span>
                </div>
              ))}
            </m.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function LandingContent() {
  const [activeChapter, setActiveChapter] = useState(0);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // 1. Barra de progresso global no topo
  const { scrollYProgress } = useScroll();
  const topBarScaleX = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  // 2. Manifesto com revelação contínua palavra por palavra no scroll
  const manifestoRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: manifestoProgress } = useScroll({
    target: manifestoRef,
    offset: ["start 0.85", "end 0.45"],
  });

  // 3. Palco sticky scrubbado pelo scroll (ultra-fluido, 60fps GPU)
  const stageTrackRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: stageProgress } = useScroll({
    target: stageTrackRef,
    offset: ["start start", "end end"],
  });
  const stageScale = useTransform(stageProgress, [0, 0.5, 1], [0.96, 1, 0.98]);
  const railScaleY = useSpring(stageProgress, { stiffness: 200, damping: 28 });

  useMotionValueEvent(stageProgress, "change", (latest) => {
    const next = latest < 0.34 ? 0 : latest < 0.68 ? 1 : 2;
    setActiveChapter((curr) => (curr === next ? curr : next));
  });

  return (
    <>
      <m.div
        aria-hidden="true"
        style={{ scaleX: topBarScaleX, transformOrigin: "0% 50%" }}
        className="fixed left-0 right-0 top-0 z-50 h-[2.5px] bg-[var(--brand)]"
      />

      <main id="inicio" className="mx-auto max-w-[1140px] scroll-mt-24 px-5 pb-16">
        {/* ================================================================= */}
        {/* TELA 1: HERO ENXUTO + DIAGNÓSTICO DE CNPJ                         */}
        {/* ================================================================= */}
        <section className="flex min-h-[calc(100svh-84px)] flex-col justify-center pb-10 pt-8 sm:py-12">
          <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
            <div>
              <p className="animate-fade-up inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--brand)]">
                <span className="h-2 w-2 rounded-full bg-[var(--brand)]" />
                Licitações nos 27 estados · MEI, ME, EPP e Assessorias
              </p>

              <h1
                style={{ animationDelay: "0.04s" }}
                className="animate-fade-up mt-4 font-display text-[36px] leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-[54px] sm:leading-[1.03]"
              >
                Edital certo pro seu CNPJ,{" "}
                <span className="text-[var(--brand)]">sem caçar no escuro.</span>
              </h1>

              <p
                style={{ animationDelay: "0.08s" }}
                className="animate-fade-up mt-4 max-w-[500px] text-[15.5px] leading-relaxed text-[var(--ink-secondary)]"
              >
                Digite seu CNPJ para ver em segundos o perfil da sua empresa frente ao PNCP. Sem
                cartão e sem pedir senha do gov.br.
              </p>

              <div
                id="diagnostico"
                style={{ animationDelay: "0.12s" }}
                className="animate-fade-up mt-6 scroll-mt-28"
              >
                <CnpjDiagnosisWorkbench />
              </div>

              <div
                style={{ animationDelay: "0.16s" }}
                className="animate-fade-up mt-7 flex flex-wrap items-center gap-x-7 gap-y-2 border-t border-[var(--hairline)] pt-5 text-[12.5px] text-[var(--ink-muted)]"
              >
                <span>
                  <strong className="font-mono-num text-[var(--ink)]">27 UFs</strong> cobertas
                </span>
                <span>
                  <strong className="font-mono-num text-[var(--ink)]">5.570</strong> municípios
                </span>
                <span>
                  <strong className="font-mono-num text-[var(--ink)]">0 senhas</strong> do gov.br
                </span>
              </div>
            </div>

            <div style={{ animationDelay: "0.1s" }} className="animate-fade-up hidden lg:block">
              <HeroRadarShowcase />
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* TELA 2: MANIFESTO COM REVELAÇÃO PALAVRA POR PALAVRA NO SCROLL     */}
        {/* ================================================================= */}
        <section ref={manifestoRef} className="py-16 sm:py-24">
          <p className="mx-auto max-w-4xl font-display text-[28px] leading-[1.2] tracking-[-0.025em] sm:text-[44px] sm:leading-[1.15]">
            {MANIFESTO_WORDS.map((word, idx) => (
              <ScrollWord
                key={`${word}-${idx}`}
                word={word}
                index={idx}
                total={MANIFESTO_WORDS.length}
                progress={manifestoProgress}
              />
            ))}
          </p>
        </section>

        {/* ================================================================= */}
        {/* TELA 3: PALCO STICKY CONTROLADO PELO SCROLL (DESKTOP) + MOBILE    */}
        {/* ================================================================= */}
        <section id="como-funciona" className="scroll-mt-24">
          {/* Desktop: trilha contínua de scroll com palco fixo no centro */}
          <div ref={stageTrackRef} className="relative hidden lg:block lg:h-[220vh]">
            <div className="sticky top-24 flex min-h-[calc(100svh-120px)] items-center">
              <m.div
                style={{ scale: stageScale }}
                className="grid w-full items-center gap-12 lg:grid-cols-[0.9fr_1.1fr]"
              >
                {/* Esquerda: trilha vertical contínua + 3 capítulos enxutos */}
                <div className="relative pl-6">
                  <div
                    aria-hidden="true"
                    className="absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[var(--hairline)]"
                  />
                  <m.div
                    aria-hidden="true"
                    style={{ scaleY: railScaleY, transformOrigin: "50% 0%" }}
                    className="absolute bottom-2 left-0 top-2 w-[2px] rounded-full bg-[var(--brand)]"
                  />

                  <div className="space-y-6">
                    {SCROLL_CHAPTERS.map((ch, idx) => {
                      const active = activeChapter === idx;
                      const Icon = ch.Icon;
                      return (
                        <button
                          key={ch.num}
                          type="button"
                          onClick={() => setActiveChapter(idx)}
                          className={`block w-full text-left transition-all duration-300 ${
                            active ? "opacity-100" : "opacity-35 hover:opacity-70"
                          }`}
                        >
                          <p className="inline-flex items-center gap-2 text-[12px] font-semibold text-[var(--brand)]">
                            <Icon className="h-3.5 w-3.5" />
                            {ch.num} · {ch.tag}
                          </p>
                          <h2 className="mt-1 font-display text-[26px] leading-tight tracking-[-0.02em] text-[var(--ink)]">
                            {ch.title}
                          </h2>
                          <p className="mt-1.5 max-w-md text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                            {ch.summary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Direita: palco visual que transiciona suavemente no scroll */}
                <StageVisual activeIndex={activeChapter} />
              </m.div>
            </div>
          </div>

          {/* Mobile: 3 cards enxutos com reveal suave no scroll */}
          <div className="space-y-4 py-8 lg:hidden">
            {SCROLL_CHAPTERS.map((ch, idx) => {
              const Icon = ch.Icon;
              return (
                <m.div
                  key={ch.num}
                  initial={{ opacity: 0, y: 18 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.3 }}
                  transition={{ duration: 0.35, delay: idx * 0.05 }}
                  className="surface-card p-6"
                >
                  <p className="inline-flex items-center gap-2 text-[11.5px] font-semibold text-[var(--brand)]">
                    <Icon className="h-3.5 w-3.5" />
                    {ch.num} · {ch.tag}
                  </p>
                  <h2 className="mt-1.5 font-display text-[21px] text-[var(--ink)]">{ch.title}</h2>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                    {ch.summary}
                  </p>
                </m.div>
              );
            })}
          </div>
        </section>

        {/* ================================================================= */}
        {/* TELA 4: PLANOS MODERNOS                                           */}
        {/* ================================================================= */}
        <section id="planos" className="scroll-mt-24 py-16 sm:py-24">
          <m.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
          >
            <div>
              <p className="text-[12px] font-semibold text-[var(--brand)]">Planos</p>
              <h2 className="mt-1.5 font-display text-[28px] leading-[1.1] tracking-[-0.025em] text-[var(--ink)] sm:text-[38px]">
                Escolha o ritmo da sua operação
              </h2>
            </div>

            <Link
              href="/entrar"
              className="inline-flex items-center gap-2 self-start rounded-full bg-[var(--surface)] px-4 py-2 text-[13px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)] sm:self-auto"
            >
              <span>Quer testar antes?</span>
              <span className="font-semibold text-[var(--brand)]">Começar grátis →</span>
            </Link>
          </m.div>

          <div className="mt-8 grid gap-5 lg:grid-cols-3">
            {PRICING_TIERS.map((tier, idx) => {
              const isFeatured = Boolean(tier.featured);
              return (
                <m.article
                  key={tier.id}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.4, delay: idx * 0.08, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={{ y: -4 }}
                  className={`flex flex-col justify-between rounded-[24px] p-7 ${
                    isFeatured
                      ? "bg-[var(--brand)] text-white shadow-[0_24px_54px_-24px_rgba(0,0,238,0.45)]"
                      : "surface-card"
                  }`}
                >
                  <div>
                    <h3 className="font-display text-[22px] tracking-[-0.015em]">{tier.name}</h3>
                    <p
                      className={`mt-1 text-[13px] leading-snug ${
                        isFeatured ? "text-white/80" : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      {tier.description}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11.5px] font-medium ${
                          isFeatured
                            ? "bg-white/15 text-white"
                            : "bg-[var(--bg)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        {tier.id === "assessoria" && <Building2 className="h-3 w-3" />}
                        {tier.capacity}
                      </span>
                      {tier.badge && (
                        <span
                          className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                            isFeatured
                              ? "bg-white text-[#141618]"
                              : "bg-[var(--brand-soft)] text-[var(--brand)]"
                          }`}
                        >
                          {tier.badge}
                        </span>
                      )}
                    </div>

                    <div
                      className={`mt-6 border-t pt-5 ${
                        isFeatured ? "border-white/15" : "border-[var(--hairline)]"
                      }`}
                    >
                      <p className="font-display font-mono-num text-[34px] leading-none">
                        {tier.price}
                        <span
                          className={`ml-1.5 font-sans text-[13px] font-normal ${
                            isFeatured ? "text-white/75" : "text-[var(--ink-muted)]"
                          }`}
                        >
                          /mês
                        </span>
                      </p>
                    </div>

                    <ul
                      className={`mt-6 space-y-2.5 text-[13.5px] ${
                        isFeatured ? "text-white/95" : "text-[var(--ink-secondary)]"
                      }`}
                    >
                      {tier.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isFeatured ? "text-white" : "text-[var(--brand)]"
                            }`}
                          />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href={tier.ctaHref}
                    className={`mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full px-6 text-[13.5px] font-semibold transition-all ${
                      isFeatured
                        ? "bg-white text-[#141618] hover:bg-[#f4f4f6]"
                        : "bg-[var(--bg)] text-[var(--ink)] hover:bg-[var(--brand)] hover:text-white"
                    }`}
                  >
                    {tier.ctaLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </m.article>
              );
            })}
          </div>
        </section>

        {/* ================================================================= */}
        {/* TELA 5: FAQ MODERNO EM 2 COLUNAS                                  */}
        {/* ================================================================= */}
        <section id="duvidas" className="scroll-mt-24 py-14 sm:py-20">
          <div className="grid items-start gap-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12">
            <m.div
              initial={{ opacity: 0, y: 18 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              className="lg:sticky lg:top-28"
            >
              <p className="text-[12px] font-semibold text-[var(--brand)]">Dúvidas frequentes</p>
              <h2 className="mt-1.5 font-display text-[28px] leading-[1.12] tracking-[-0.02em] text-[var(--ink)] sm:text-[34px]">
                Perguntas rápidas antes de começar
              </h2>
              <p className="mt-3 text-[14px] leading-relaxed text-[var(--ink-secondary)]">
                Tudo sobre planos, assessoria, segurança e cobertura nacional.
              </p>

              <a
                href={`https://wa.me/5531975433150?text=${encodeURIComponent("Olá! Estou no site do Mei Achou e tenho uma dúvida antes de começar.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--surface)] px-4 py-2.5 text-[13px] font-semibold text-[var(--ink)] transition-colors hover:text-[var(--brand)]"
              >
                <MessageCircle className="h-4 w-4 text-[var(--brand)]" />
                Falar no WhatsApp
              </a>
            </m.div>

            <div className="space-y-3">
              {LANDING_FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <m.div
                    key={item.question}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.28, delay: Math.min(idx * 0.035, 0.18) }}
                    className={`rounded-[18px] transition-colors ${
                      isOpen
                        ? "surface-card shadow-[0_14px_32px_-20px_rgba(0,0,0,0.16)]"
                        : "bg-[var(--surface)]/75 hover:bg-[var(--surface)]"
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-[14.5px] font-semibold text-[var(--ink)]"
                    >
                      <span>{item.question}</span>
                      <span
                        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
                          isOpen
                            ? "rotate-45 bg-[var(--brand)] text-white"
                            : "bg-[var(--bg)] text-[var(--ink-secondary)]"
                        }`}
                      >
                        <Plus className="h-4 w-4" />
                      </span>
                    </button>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <m.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.22, ease: "easeOut" }}
                          className="overflow-hidden"
                        >
                          <p className="px-5 pb-5 pr-10 text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                            {item.answer}
                          </p>
                        </m.div>
                      )}
                    </AnimatePresence>
                  </m.div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ================================================================= */}
        {/* CTA FINAL                                                         */}
        {/* ================================================================= */}
        <m.section
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mt-6 rounded-[28px] bg-[var(--brand)] px-6 py-10 text-center text-white sm:px-12 sm:py-14"
        >
          <h2 className="mx-auto max-w-xl font-display text-[26px] leading-[1.1] tracking-[-0.025em] sm:text-[36px]">
            Teste seu CNPJ agora em segundos
          </h2>
          <p className="mx-auto mt-3 max-w-md text-[14.5px] text-white/85">
            Sem cartão e sem pedir senha do gov.br.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => {
                document.getElementById("diagnostico")?.scrollIntoView({ behavior: "smooth", block: "start" });
                if (window.location.hash) {
                  window.history.replaceState(null, "", window.location.pathname + window.location.search);
                }
              }}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-6 text-[14px] font-semibold text-[#141618] transition-colors hover:bg-[#f4f4f6] sm:w-auto"
            >
              Diagnosticar meu CNPJ
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              href="/entrar?tipo=assessoria"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white/15 px-6 text-[14px] font-semibold text-white transition-colors hover:bg-white/25 sm:w-auto"
            >
              Sou assessoria (7 dias grátis)
            </Link>
          </div>
        </m.section>
      </main>
    </>
  );
}
