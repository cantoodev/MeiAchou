import { BRAZIL_UFS, getUfInfo, normalizeUf, type BrazilRegion } from "./brazil-ufs";

export interface BrazilHeatmapOpportunityInput {
  uf: string;
  municipio: string;
  orgaoNome: string;
  valorEstimado: number | null;
  exclusivoMeEpp: boolean;
}

export interface BrazilHeatmapStatePoint {
  uf: string;
  stateName: string;
  region: BrazilRegion;
  capital: string;
  lat: number;
  lng: number;
  opportunityCount: number;
  totalEstimatedValue: number;
  valuedCount: number;
  exclusiveMeEppCount: number;
  countIntensity: number;
  valueIntensity: number;
  topCities: Array<{ municipio: string; count: number }>;
  sampleOrgans: string[];
}

export interface BrazilHeatmapSummary {
  scope: "br";
  companyUf: string;
  companyMunicipio: string;
  states: BrazilHeatmapStatePoint[];
  totals: {
    totalOpportunities: number;
    activeStatesCount: number;
    totalEstimatedValue: number;
    exclusiveMeEppCount: number;
    homeStateOpportunities: number;
  };
}

export function buildBrazilHeatmapSummary(
  opportunities: BrazilHeatmapOpportunityInput[],
  companyUf: string,
  companyMunicipio: string,
): BrazilHeatmapSummary {
  const normalizedHomeUf = normalizeUf(companyUf) ?? "MG";

  const buckets = new Map<
    string,
    {
      opportunityCount: number;
      totalEstimatedValue: number;
      valuedCount: number;
      exclusiveMeEppCount: number;
      cityCounts: Map<string, number>;
      organs: Set<string>;
    }
  >();

  let totalOpportunities = 0;
  let totalEstimatedValue = 0;
  let exclusiveMeEppCount = 0;

  for (const opp of opportunities) {
    const uf = normalizeUf(opp.uf);
    if (!uf) continue;

    totalOpportunities += 1;
    if (opp.exclusivoMeEpp) exclusiveMeEppCount += 1;

    const validValue =
      typeof opp.valorEstimado === "number" &&
      Number.isFinite(opp.valorEstimado) &&
      opp.valorEstimado > 0
        ? opp.valorEstimado
        : null;

    if (validValue !== null) {
      totalEstimatedValue += validValue;
    }

    const existing = buckets.get(uf) ?? {
      opportunityCount: 0,
      totalEstimatedValue: 0,
      valuedCount: 0,
      exclusiveMeEppCount: 0,
      cityCounts: new Map<string, number>(),
      organs: new Set<string>(),
    };

    existing.opportunityCount += 1;
    if (validValue !== null) {
      existing.totalEstimatedValue += validValue;
      existing.valuedCount += 1;
    }
    if (opp.exclusivoMeEpp) existing.exclusiveMeEppCount += 1;

    const cityLabel = opp.municipio.trim();
    if (cityLabel) {
      existing.cityCounts.set(cityLabel, (existing.cityCounts.get(cityLabel) ?? 0) + 1);
    }
    if (existing.organs.size < 3 && opp.orgaoNome.trim()) {
      existing.organs.add(opp.orgaoNome.trim());
    }

    buckets.set(uf, existing);
  }

  let maxCount = 1;
  let maxValue = 1;
  for (const b of buckets.values()) {
    if (b.opportunityCount > maxCount) maxCount = b.opportunityCount;
    if (b.totalEstimatedValue > maxValue) maxValue = b.totalEstimatedValue;
  }

  const states: BrazilHeatmapStatePoint[] = [];
  for (const ufMeta of BRAZIL_UFS) {
    const b = buckets.get(ufMeta.code);
    if (!b) continue;

    const topCities = Array.from(b.cityCounts.entries())
      .sort((a, bEntry) => bEntry[1] - a[1] || a[0].localeCompare(bEntry[0], "pt-BR"))
      .slice(0, 4)
      .map(([municipio, count]) => ({ municipio, count }));

    states.push({
      uf: ufMeta.code,
      stateName: ufMeta.name,
      region: ufMeta.region,
      capital: ufMeta.capital,
      lat: ufMeta.lat,
      lng: ufMeta.lng,
      opportunityCount: b.opportunityCount,
      totalEstimatedValue: Number(b.totalEstimatedValue.toFixed(2)),
      valuedCount: b.valuedCount,
      exclusiveMeEppCount: b.exclusiveMeEppCount,
      countIntensity: Number((b.opportunityCount / maxCount).toFixed(3)),
      valueIntensity:
        b.totalEstimatedValue > 0
          ? Number((b.totalEstimatedValue / maxValue).toFixed(3))
          : 0,
      topCities,
      sampleOrgans: Array.from(b.organs).slice(0, 3),
    });
  }

  states.sort(
    (a, b) =>
      b.opportunityCount - a.opportunityCount ||
      b.totalEstimatedValue - a.totalEstimatedValue ||
      a.uf.localeCompare(b.uf),
  );

  const homeBucket = buckets.get(normalizedHomeUf);
  const homeUfInfo = getUfInfo(normalizedHomeUf);

  return {
    scope: "br",
    companyUf: homeUfInfo?.code ?? normalizedHomeUf,
    companyMunicipio,
    states,
    totals: {
      totalOpportunities,
      activeStatesCount: states.length,
      totalEstimatedValue: Number(totalEstimatedValue.toFixed(2)),
      exclusiveMeEppCount,
      homeStateOpportunities: homeBucket?.opportunityCount ?? 0,
    },
  };
}
