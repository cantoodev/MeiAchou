"use client";

import { useMemo, useState } from "react";
import { BookOpen, ExternalLink, Scale, Search } from "lucide-react";
import {
  searchCuratedJurisprudence,
  type JurisprudenceTopic,
} from "@/modules/inteligencia/jurisprudencia";

const TOPICS: Array<{ key: JurisprudenceTopic | "all"; label: string }> = [
  { key: "all", label: "Todos os temas" },
  { key: "me_epp", label: "ME / EPP / MEI" },
  { key: "habilitacao", label: "Habilitação & Atestados" },
  { key: "edital_marca", label: "Marca & Edital" },
  { key: "dispensa_arp", label: "Dispensa & ARP" },
  { key: "prazos_recursos", label: "Prazos & Impugnação" },
];

export function JurisprudencePanel() {
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<JurisprudenceTopic | "all">("all");

  const results = useMemo(
    () => searchCuratedJurisprudence({ query, topic }),
    [query, topic],
  );

  return (
    <div className="space-y-4">
      <div className="surface-card p-6">
        <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wider text-[var(--brand)]">
          <Scale className="h-3.5 w-3.5" />
          Jurisprudência Curada · Fontes Verificadas
        </div>
        <h2 className="font-display mt-1 text-[21px] text-[var(--ink)]">
          Súmulas do TCU, Lei 14.133/2021 e LC 123/2006 para consulta rápida
        </h2>
        <p className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
          Biblioteca curada sem geração livre: cada referência traz link direto ao texto oficial
          do TCU ou do Planalto para embasar esclarecimentos e decisões.
        </p>

        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pesquisar por tema (ex.: atestado, marca, certidão, carona, 80 mil, impugnação)..."
              className="input-field h-10 w-full pl-10 pr-4 text-[13.5px]"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {TOPICS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTopic(item.key)}
              className={`rounded-full px-3 py-1 text-[12px] transition-colors ${
                topic === item.key
                  ? "bg-[var(--brand)] font-semibold text-white"
                  : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        {results.map((item) => (
          <article key={item.id} className="surface-card flex flex-col justify-between p-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                <span className="font-mono-num rounded-full bg-[var(--brand-soft)] px-2.5 py-0.5 font-semibold text-[var(--brand)]">
                  {item.reference}
                </span>
                <span className="text-[var(--ink-muted)]">{item.topicLabel}</span>
              </div>

              <h3 className="mt-2.5 text-[15.5px] font-semibold text-[var(--ink)]">
                {item.title}
              </h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-secondary)]">
                {item.summary}
              </p>

              <div className="mt-3 rounded-[14px] bg-[var(--bg)] p-3 text-[12.5px] text-[var(--ink)]">
                <span className="font-semibold text-[var(--brand)]">Na prática: </span>
                {item.practicalTip}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[var(--hairline)] pt-3 text-[12px]">
              <span className="inline-flex items-center gap-1.5 text-[var(--ink-muted)]">
                <BookOpen className="h-3.5 w-3.5" />
                {item.organ}
              </span>
              <a
                href={item.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline"
              >
                Fonte oficial
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}

        {results.length === 0 && (
          <div className="surface-card col-span-full p-10 text-center text-[13.5px] text-[var(--ink-muted)]">
            Nenhuma súmula ou artigo encontrado para “{query}”. Tente outro termo ou limpe o
            filtro.
          </div>
        )}
      </div>
    </div>
  );
}
