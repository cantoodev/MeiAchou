import { normalizeForMatch } from "@/modules/matching/cnae-rules";
import { BRAZIL_UFS, getUfInfo } from "./brazil-ufs";
import { calculateBrazilDistanceKm, getBrazilCityCoords } from "./brazil-municipalities";

export interface NationalHeatmapOpportunityInput {
  id: string;
  numeroControlePncp: string;
  orgaoNome: string;
  municipio: string;
  uf: string;
  objeto: string;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  linkSistemaOrigem: string | null;
  exclusivoMeEpp: boolean;
}

export interface HeatmapOpportunityPreview {
  id: string;
  numeroControlePncp: string;
  orgaoNome: string;
  objeto: string;
  valorEstimado: number | null;
  dataEncerramento: string | null;
  linkSistemaOrigem: string | null;
  exclusivoMeEpp: boolean;
}

export interface NationalHeatmapCityPoint {
  key: string;
  municipio: string;
  uf: string;
  lat: number;
  lng: number;
  opportunitiesCount: number;
  exclusiveMeEppCount: number;
  totalEstimatedValue: number;
  intensity: number;
  distanceFromCompanyKm: number | null;
  topOrgans: string[];
  opportunities: HeatmapOpportunityPreview[];
}

export interface NationalHeatmapStateCount {
  uf: string;
  name: string;
  count: number;
}

export interface NationalHeatmapSummary {
  selectedUf: string; // "ALL" ou sigla de 2 letras (ex.: "SP", "MG", "RJ")
  selectedUfName: string;
  companyLocation: {
    municipio: string;
    uf: string;
    lat: number;
    lng: number;
  };
  radiusKm: number;
  totalOpportunities: number;
  totalCitiesWithActivity: number;
  totalEstimatedValue: number;
  cities: NationalHeatmapCityPoint[];
  availableStates: NationalHeatmapStateCount[];
}

export function buildNationalHeatmapSummary(params: {
  opportunities: NationalHeatmapOpportunityInput[];
  selectedUf: string;
  companyUf: string;
  companyMunicipio: string;
  radiusKm?: number;
  stateCountsMap: Map<string, number>;
}): NationalHeatmapSummary {
  const {
    opportunities,
    selectedUf,
    companyUf,
    companyMunicipio,
    radiusKm: rawRadiusKm,
    stateCountsMap,
  } = params;
  const radiusKm =
    typeof rawRadiusKm === "number" && Number.isFinite(rawRadiusKm)
      ? Math.min(Math.max(Math.round(rawRadiusKm), 10), 1000)
      : 80;
  const cleanCompanyUf = companyUf.trim().toUpperCase() || "MG";
  const companyUfInfo = getUfInfo(cleanCompanyUf);
  const exactCompanyCoords = getBrazilCityCoords(cleanCompanyUf, companyMunicipio);
  const companyLocation = {
    municipio: companyMunicipio,
    uf: cleanCompanyUf,
    lat: exactCompanyCoords?.lat ?? companyUfInfo?.lat ?? -15.7939,
    lng: exactCompanyCoords?.lng ?? companyUfInfo?.lng ?? -47.8828,
  };

  interface Bucket {
    municipio: string;
    uf: string;
    lat: number;
    lng: number;
    count: number;
    exclusiveCount: number;
    totalValue: number;
    organCounts: Map<string, number>;
    opportunities: HeatmapOpportunityPreview[];
  }

  const buckets = new Map<string, Bucket>();
  let totalEstimatedValue = 0;

  for (const opp of opportunities) {
    const uf = opp.uf.trim().toUpperCase();
    const normCity = normalizeForMatch(opp.municipio);
    if (!uf || !normCity) continue;

    const coords = getBrazilCityCoords(uf, opp.municipio) ?? getUfInfo(uf);
    if (!coords) continue;

    const key = `${uf}:${normCity}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        municipio: opp.municipio.trim(),
        uf,
        lat: coords.lat,
        lng: coords.lng,
        count: 0,
        exclusiveCount: 0,
        totalValue: 0,
        organCounts: new Map<string, number>(),
        opportunities: [],
      };
      buckets.set(key, bucket);
    }

    bucket.count += 1;
    if (opp.exclusivoMeEpp) bucket.exclusiveCount += 1;
    if (opp.valorEstimado !== null && Number.isFinite(opp.valorEstimado)) {
      bucket.totalValue += opp.valorEstimado;
      totalEstimatedValue += opp.valorEstimado;
    }
    bucket.organCounts.set(
      opp.orgaoNome,
      (bucket.organCounts.get(opp.orgaoNome) ?? 0) + 1,
    );

    if (bucket.opportunities.length < 10) {
      bucket.opportunities.push({
        id: opp.id,
        numeroControlePncp: opp.numeroControlePncp,
        orgaoNome: opp.orgaoNome,
        objeto: opp.objeto,
        valorEstimado: opp.valorEstimado,
        dataEncerramento: opp.dataEncerramento,
        linkSistemaOrigem: opp.linkSistemaOrigem,
        exclusivoMeEpp: opp.exclusivoMeEpp,
      });
    }
  }

  const rawCities = Array.from(buckets.entries());
  const maxCount = rawCities.reduce((acc, [, b]) => Math.max(acc, b.count), 1);

  const cities: NationalHeatmapCityPoint[] = rawCities
    .map(([key, b]) => {
      const topOrgans = Array.from(b.organCounts.entries())
        .sort((a, c) => c[1] - a[1])
        .slice(0, 3)
        .map(([name]) => name);

      return {
        key,
        municipio: b.municipio,
        uf: b.uf,
        lat: b.lat,
        lng: b.lng,
        opportunitiesCount: b.count,
        exclusiveMeEppCount: b.exclusiveCount,
        totalEstimatedValue: Math.round(b.totalValue),
        intensity: Number((b.count / maxCount).toFixed(3)),
        distanceFromCompanyKm: calculateBrazilDistanceKm(
          cleanCompanyUf,
          companyMunicipio,
          b.uf,
          b.municipio,
        ),
        topOrgans,
        opportunities: b.opportunities,
      };
    })
    .sort((a, b) => b.opportunitiesCount - a.opportunitiesCount);

  const availableStates: NationalHeatmapStateCount[] = BRAZIL_UFS.map((u) => ({
    uf: u.code,
    name: u.name,
    count: stateCountsMap.get(u.code) ?? 0,
  }));

  const selectedUfName =
    selectedUf === "ALL"
      ? "Todo o Brasil"
      : (getUfInfo(selectedUf)?.name ?? selectedUf);

  return {
    selectedUf,
    selectedUfName,
    companyLocation,
    radiusKm,
    totalOpportunities: opportunities.length,
    totalCitiesWithActivity: cities.length,
    totalEstimatedValue: Math.round(totalEstimatedValue),
    cities,
    availableStates,
  };
}
