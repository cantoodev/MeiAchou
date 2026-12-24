export interface HistoricalOpportunityInput {
  orgaoCnpj: string | null;
  orgaoNome: string;
  municipio: string;
  objeto: string;
  valorEstimado: number | null;
  dataPublicacao: string | null;
  dataEncerramento: string | null;
  exclusivoMeEpp: boolean;
  linkSistemaOrigem: string | null;
}

export interface AgencyIntelligenceRow {
  agencyKey: string;
  orgaoCnpj: string | null;
  orgaoNome: string;
  municipio: string;
  totalOpportunities: number;
  exclusiveMeEppCount: number;
  exclusiveMeEppPct: number;
  meEppScore: number; // 0..100
  meEppTier: "amigo_me_epp" | "moderado" | "restritivo";
  riskScore: number; // 0..100 (menor = mais previsível/transparente)
  riskTier: "baixo" | "moderado" | "alto";
  riskSignals: string[];
  totalEstimatedValue: number;
  medianEstimatedValue: number | null;
}

export interface SectorBenchmarkRow {
  sectorKey: string;
  sectorLabel: string;
  opportunityCount: number;
  valuedCount: number;
  exclusiveMeEppPct: number;
  averageEstimatedValue: number | null;
  p25Value: number | null;
  medianValue: number | null;
  p75Value: number | null;
}

export interface HistoricalIntelligenceReport {
  analyzedOpportunities: number;
  uniqueAgencies: number;
  topMeEppAgencies: AgencyIntelligenceRow[];
  highestRiskAgencies: AgencyIntelligenceRow[];
  sectorBenchmarks: SectorBenchmarkRow[];
  companyAvgMatchedValue: number | null;
}

const MS_PER_DAY = 86_400_000;

const SECTOR_DEFINITIONS: Array<{
  key: string;
  label: string;
  keywords: string[];
}> = [
  {
    key: "manutencao_pintura",
    label: "Manutenção, Reparos & Pintura",
    keywords: [
      "pintura",
      "pedreiro",
      "reforma",
      "manutencao predial",
      "alvenaria",
      "telhado",
      "impermeabilizacao",
      "reparo",
      "serralheria",
      "carpintaria",
    ],
  },
  {
    key: "eletrica_hidraulica",
    label: "Elétrica, Hidráulica & Climatização",
    keywords: [
      "eletric",
      "hidraulic",
      "ar condicionado",
      "climatizacao",
      "refrigeracao",
      "bombeiro hidraulico",
      "iluminacao",
    ],
  },
  {
    key: "limpeza_conservacao",
    label: "Limpeza, Jardinagem & Conservação",
    keywords: [
      "limpeza",
      "conservacao",
      "jardinagem",
      "rocada",
      "dedetizacao",
      "higienizacao",
      "zeladoria",
    ],
  },
  {
    key: "materiais_suprimentos",
    label: "Materiais & Suprimentos Recorrentes",
    keywords: [
      "material de construcao",
      "material eletrico",
      "material de limpeza",
      "expediente",
      "papelaria",
      "ferramenta",
      "tinta",
      "cimento",
      "insumo",
    ],
  },
  {
    key: "ti_equipamentos",
    label: "TI, Informática & Equipamentos",
    keywords: [
      "informatica",
      "computador",
      "impressora",
      "software",
      "rede",
      "eletronico",
      "toner",
    ],
  },
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function classifySector(objeto: string): { key: string; label: string } {
  const norm = normalizeText(objeto);
  for (const sector of SECTOR_DEFINITIONS) {
    if (sector.keywords.some((kw) => norm.includes(kw))) {
      return { key: sector.key, label: sector.label };
    }
  }
  return { key: "servicos_gerais", label: "Outros Serviços & Compras" };
}

function percentile(sortedAsc: number[], p: number): number | null {
  if (sortedAsc.length === 0) return null;
  if (sortedAsc.length === 1) return sortedAsc[0] ?? null;
  const idx = (sortedAsc.length - 1) * p;
  const low = Math.floor(idx);
  const high = Math.ceil(idx);
  const lowVal = sortedAsc[low];
  const highVal = sortedAsc[high];
  if (lowVal === undefined || highVal === undefined) return null;
  if (low === high) return Number(lowVal.toFixed(2));
  return Number((lowVal + (highVal - lowVal) * (idx - low)).toFixed(2));
}

export function buildHistoricalIntelligence(
  opportunities: HistoricalOpportunityInput[],
  companyMatchedValues: Array<number | null> = [],
): HistoricalIntelligenceReport {
  const agencyMap = new Map<
    string,
    {
      orgaoCnpj: string | null;
      orgaoNome: string;
      municipio: string;
      total: number;
      exclusive: number;
      shortWindowCount: number;
      missingValueCount: number;
      missingLinkCount: number;
      restrictiveTextCount: number;
      values: number[];
    }
  >();

  const sectorMap = new Map<
    string,
    {
      label: string;
      count: number;
      exclusive: number;
      values: number[];
    }
  >();

  for (const opp of opportunities) {
    const cleanCnpj = opp.orgaoCnpj ? opp.orgaoCnpj.replace(/\D/g, "") : "";
    const agencyKey =
      cleanCnpj.length === 14 ? cleanCnpj : normalizeText(opp.orgaoNome) || "desconhecido";

    const validValue =
      typeof opp.valorEstimado === "number" &&
      Number.isFinite(opp.valorEstimado) &&
      opp.valorEstimado > 0
        ? opp.valorEstimado
        : null;

    // Sinais objetivos de fricção/risco no edital
    let isShortWindow = false;
    if (opp.dataPublicacao && opp.dataEncerramento) {
      const pub = new Date(opp.dataPublicacao).getTime();
      const end = new Date(opp.dataEncerramento).getTime();
      if (!Number.isNaN(pub) && !Number.isNaN(end) && end >= pub) {
        const diffDays = (end - pub) / MS_PER_DAY;
        if (diffDays <= 4) isShortWindow = true;
      }
    }

    const normObj = normalizeText(opp.objeto);
    const hasBrandWithoutSimilar =
      /\b(marca|exclusivamente da marca)\b/.test(normObj) &&
      !/\b(similar|equivalente|ou superior)\b/.test(normObj);
    const hasHeavyClause = /\b(caucao|garantia de proposta|acervo tecnico)\b/.test(normObj);
    const hasRestrictiveText = hasBrandWithoutSimilar || hasHeavyClause;

    const existingAgency = agencyMap.get(agencyKey);
    if (existingAgency) {
      existingAgency.total += 1;
      if (opp.exclusivoMeEpp) existingAgency.exclusive += 1;
      if (isShortWindow) existingAgency.shortWindowCount += 1;
      if (validValue === null) existingAgency.missingValueCount += 1;
      if (!opp.linkSistemaOrigem) existingAgency.missingLinkCount += 1;
      if (hasRestrictiveText) existingAgency.restrictiveTextCount += 1;
      if (validValue !== null) existingAgency.values.push(validValue);
    } else {
      agencyMap.set(agencyKey, {
        orgaoCnpj: cleanCnpj.length === 14 ? cleanCnpj : null,
        orgaoNome: opp.orgaoNome.trim(),
        municipio: opp.municipio.trim(),
        total: 1,
        exclusive: opp.exclusivoMeEpp ? 1 : 0,
        shortWindowCount: isShortWindow ? 1 : 0,
        missingValueCount: validValue === null ? 1 : 0,
        missingLinkCount: !opp.linkSistemaOrigem ? 1 : 0,
        restrictiveTextCount: hasRestrictiveText ? 1 : 0,
        values: validValue !== null ? [validValue] : [],
      });
    }

    const sector = classifySector(opp.objeto);
    const existingSector = sectorMap.get(sector.key);
    if (existingSector) {
      existingSector.count += 1;
      if (opp.exclusivoMeEpp) existingSector.exclusive += 1;
      if (validValue !== null) existingSector.values.push(validValue);
    } else {
      sectorMap.set(sector.key, {
        label: sector.label,
        count: 1,
        exclusive: opp.exclusivoMeEpp ? 1 : 0,
        values: validValue !== null ? [validValue] : [],
      });
    }
  }

  const agencyRows: AgencyIntelligenceRow[] = [];
  for (const [agencyKey, agg] of agencyMap.entries()) {
    const exclusiveRatio = agg.exclusive / agg.total;
    const exclusiveMeEppPct = Math.round(exclusiveRatio * 100);
    // Confiança amostral: órgãos com >= 3 compras recebem peso integral no Score ME/EPP
    const sampleConfidence = Math.min(1, agg.total / 3);
    const meEppScore = Math.round(exclusiveRatio * 80 + sampleConfidence * 20);
    const meEppTier: AgencyIntelligenceRow["meEppTier"] =
      meEppScore >= 70
        ? "amigo_me_epp"
        : meEppScore >= 40
          ? "moderado"
          : "restritivo";

    const shortRatio = agg.shortWindowCount / agg.total;
    const missingValRatio = agg.missingValueCount / agg.total;
    const missingLinkRatio = agg.missingLinkCount / agg.total;
    const restrictiveRatio = agg.restrictiveTextCount / agg.total;

    const riskScore = Math.min(
      100,
      Math.round(
        shortRatio * 35 +
          missingValRatio * 25 +
          missingLinkRatio * 15 +
          restrictiveRatio * 25,
      ),
    );
    const riskTier: AgencyIntelligenceRow["riskTier"] =
      riskScore >= 55 ? "alto" : riskScore >= 25 ? "moderado" : "baixo";

    const riskSignals: string[] = [];
    if (agg.shortWindowCount > 0) {
      riskSignals.push(
        `${Math.round(shortRatio * 100)}% com prazo curto (≤ 4 dias)`,
      );
    }
    if (agg.missingValueCount > 0) {
      riskSignals.push(
        `${Math.round(missingValRatio * 100)}% sem valor estimado aberto`,
      );
    }
    if (agg.restrictiveTextCount > 0) {
      riskSignals.push(
        `${agg.restrictiveTextCount} edital(is) com menção a marca/exigência técnica`,
      );
    }
    if (agg.missingLinkCount > 0) {
      riskSignals.push(
        `${Math.round(missingLinkRatio * 100)}% sem link direto de origem`,
      );
    }

    const sortedVals = [...agg.values].sort((a, b) => a - b);
    const totalEstimatedValue = Number(
      sortedVals.reduce((sum, v) => sum + v, 0).toFixed(2),
    );

    agencyRows.push({
      agencyKey,
      orgaoCnpj: agg.orgaoCnpj,
      orgaoNome: agg.orgaoNome,
      municipio: agg.municipio,
      totalOpportunities: agg.total,
      exclusiveMeEppCount: agg.exclusive,
      exclusiveMeEppPct,
      meEppScore,
      meEppTier,
      riskScore,
      riskTier,
      riskSignals,
      totalEstimatedValue,
      medianEstimatedValue: percentile(sortedVals, 0.5),
    });
  }

  const topMeEppAgencies = [...agencyRows]
    .sort(
      (a, b) =>
        b.meEppScore - a.meEppScore ||
        b.totalOpportunities - a.totalOpportunities ||
        a.orgaoNome.localeCompare(b.orgaoNome, "pt-BR"),
    )
    .slice(0, 12);

  const highestRiskAgencies = [...agencyRows]
    .sort(
      (a, b) =>
        b.riskScore - a.riskScore ||
        b.totalOpportunities - a.totalOpportunities ||
        a.orgaoNome.localeCompare(b.orgaoNome, "pt-BR"),
    )
    .slice(0, 12);

  const sectorBenchmarks: SectorBenchmarkRow[] = [];
  for (const [sectorKey, agg] of sectorMap.entries()) {
    const sortedVals = [...agg.values].sort((a, b) => a - b);
    const averageEstimatedValue =
      sortedVals.length > 0
        ? Number(
            (
              sortedVals.reduce((acc, v) => acc + v, 0) / sortedVals.length
            ).toFixed(2),
          )
        : null;

    sectorBenchmarks.push({
      sectorKey,
      sectorLabel: agg.label,
      opportunityCount: agg.count,
      valuedCount: sortedVals.length,
      exclusiveMeEppPct: Math.round((agg.exclusive / agg.count) * 100),
      averageEstimatedValue,
      p25Value: percentile(sortedVals, 0.25),
      medianValue: percentile(sortedVals, 0.5),
      p75Value: percentile(sortedVals, 0.75),
    });
  }

  sectorBenchmarks.sort((a, b) => b.opportunityCount - a.opportunityCount);

  const validCompanyVals = companyMatchedValues.filter(
    (v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0,
  );
  const companyAvgMatchedValue =
    validCompanyVals.length > 0
      ? Number(
          (
            validCompanyVals.reduce((acc, v) => acc + v, 0) /
            validCompanyVals.length
          ).toFixed(2),
        )
      : null;

  return {
    analyzedOpportunities: opportunities.length,
    uniqueAgencies: agencyRows.length,
    topMeEppAgencies,
    highestRiskAgencies,
    sectorBenchmarks,
    companyAvgMatchedValue,
  };
}
