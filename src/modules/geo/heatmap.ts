import { normalizeForMatch } from "@/modules/matching/cnae-rules";
import {
  calculateMgDistanceKm,
  getMgCityCoords,
  type GeoPoint,
} from "@/modules/matching/geo-mg";

export interface HeatmapOpportunityInput {
  municipio: string;
  orgaoNome: string;
  valorEstimado: number | null;
  exclusivoMeEpp: boolean;
}

export interface HeatmapCityPoint {
  municipio: string;
  normalizedKey: string;
  lat: number;
  lng: number;
  opportunityCount: number;
  totalEstimatedValue: number;
  valuedCount: number;
  exclusiveMeEppCount: number;
  distanceKm: number | null;
  countIntensity: number;
  valueIntensity: number;
  sampleOrgans: string[];
}

export interface MgHeatmapSummary {
  companyMunicipio: string;
  companyCoords: GeoPoint | null;
  cities: HeatmapCityPoint[];
  totals: {
    totalOpportunities: number;
    totalCities: number;
    totalEstimatedValue: number;
    exclusiveMeEppCount: number;
    within100kmOpportunities: number;
  };
}

export function buildMgHeatmapSummary(
  opportunities: HeatmapOpportunityInput[],
  companyMunicipio: string,
): MgHeatmapSummary {
  const buckets = new Map<
    string,
    {
      municipio: string;
      lat: number;
      lng: number;
      opportunityCount: number;
      totalEstimatedValue: number;
      valuedCount: number;
      exclusiveMeEppCount: number;
      organs: Set<string>;
    }
  >();

  let totalOpportunities = 0;
  let totalEstimatedValue = 0;
  let exclusiveMeEppCount = 0;

  for (const opp of opportunities) {
    const key = normalizeForMatch(opp.municipio);
    if (!key) continue;
    const coords = getMgCityCoords(opp.municipio);
    if (!coords) continue;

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

    const existing = buckets.get(key);
    if (existing) {
      existing.opportunityCount += 1;
      if (validValue !== null) {
        existing.totalEstimatedValue += validValue;
        existing.valuedCount += 1;
      }
      if (opp.exclusivoMeEpp) existing.exclusiveMeEppCount += 1;
      if (existing.organs.size < 3 && opp.orgaoNome.trim()) {
        existing.organs.add(opp.orgaoNome.trim());
      }
    } else {
      const organs = new Set<string>();
      if (opp.orgaoNome.trim()) organs.add(opp.orgaoNome.trim());
      buckets.set(key, {
        municipio: opp.municipio.trim(),
        lat: coords.lat,
        lng: coords.lng,
        opportunityCount: 1,
        totalEstimatedValue: validValue ?? 0,
        valuedCount: validValue !== null ? 1 : 0,
        exclusiveMeEppCount: opp.exclusivoMeEpp ? 1 : 0,
        organs,
      });
    }
  }

  let maxCount = 1;
  let maxValue = 1;
  for (const b of buckets.values()) {
    if (b.opportunityCount > maxCount) maxCount = b.opportunityCount;
    if (b.totalEstimatedValue > maxValue) maxValue = b.totalEstimatedValue;
  }

  let within100kmOpportunities = 0;
  const cities: HeatmapCityPoint[] = [];

  for (const [normalizedKey, b] of buckets.entries()) {
    const distanceKm = calculateMgDistanceKm(companyMunicipio, b.municipio);
    if (distanceKm !== null && distanceKm <= 100) {
      within100kmOpportunities += b.opportunityCount;
    }

    cities.push({
      municipio: b.municipio,
      normalizedKey,
      lat: b.lat,
      lng: b.lng,
      opportunityCount: b.opportunityCount,
      totalEstimatedValue: Number(b.totalEstimatedValue.toFixed(2)),
      valuedCount: b.valuedCount,
      exclusiveMeEppCount: b.exclusiveMeEppCount,
      distanceKm,
      countIntensity: Number((b.opportunityCount / maxCount).toFixed(3)),
      valueIntensity:
        b.totalEstimatedValue > 0
          ? Number((b.totalEstimatedValue / maxValue).toFixed(3))
          : 0,
      sampleOrgans: Array.from(b.organs).slice(0, 2),
    });
  }

  cities.sort(
    (a, b) =>
      b.opportunityCount - a.opportunityCount ||
      b.totalEstimatedValue - a.totalEstimatedValue ||
      a.municipio.localeCompare(b.municipio, "pt-BR"),
  );

  return {
    companyMunicipio,
    companyCoords: getMgCityCoords(companyMunicipio),
    cities,
    totals: {
      totalOpportunities,
      totalCities: cities.length,
      totalEstimatedValue: Number(totalEstimatedValue.toFixed(2)),
      exclusiveMeEppCount,
      within100kmOpportunities,
    },
  };
}
