import { normalizeForMatch } from "./cnae-rules";
import rawMunicipalities from "./mg-municipalities.json";

const MG_CITY_COORDS: Record<string, number[]> = rawMunicipalities;

export const MG_GEO_BOUNDS = {
  minLat: -22.95,
  maxLat: -14.15,
  minLng: -50.85,
  maxLng: -39.8,
} as const;

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface MgMunicipalityPoint extends GeoPoint {
  key: string;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function getMgCityCoords(city: string): GeoPoint | null {
  const norm = normalizeForMatch(city);
  if (!norm) return null;
  const coords = MG_CITY_COORDS[norm];
  if (!coords) return null;
  const [lat, lng] = coords;
  if (lat === undefined || lng === undefined) return null;
  return { lat, lng };
}

export function getAllMgMunicipalityPoints(): MgMunicipalityPoint[] {
  const points: MgMunicipalityPoint[] = [];
  for (const [key, coords] of Object.entries(MG_CITY_COORDS)) {
    const [lat, lng] = coords;
    if (lat !== undefined && lng !== undefined) {
      points.push({ key, lat, lng });
    }
  }
  return points;
}

export function projectMgCoord(
  lat: number,
  lng: number,
  width: number,
  height: number,
  padding = 28,
): { x: number; y: number } {
  const usableW = Math.max(1, width - padding * 2);
  const usableH = Math.max(1, height - padding * 2);
  const lngRatio = (lng - MG_GEO_BOUNDS.minLng) / (MG_GEO_BOUNDS.maxLng - MG_GEO_BOUNDS.minLng);
  const latRatio = (MG_GEO_BOUNDS.maxLat - lat) / (MG_GEO_BOUNDS.maxLat - MG_GEO_BOUNDS.minLat);

  const clampedX = Math.min(1, Math.max(0, lngRatio));
  const clampedY = Math.min(1, Math.max(0, latRatio));

  return {
    x: Number((padding + clampedX * usableW).toFixed(2)),
    y: Number((padding + clampedY * usableH).toFixed(2)),
  };
}

/**
 * Calcula distância aproximada em km (fórmula de Haversine) entre quaisquer
 * dos 853 municípios de Minas Gerais usando cache estático local (sem chamada externa).
 */
export function calculateMgDistanceKm(cityA: string, cityB: string): number | null {
  const normA = normalizeForMatch(cityA);
  const normB = normalizeForMatch(cityB);

  if (!normA || !normB) return null;
  if (normA === normB) return 0;

  const coordA = MG_CITY_COORDS[normA];
  const coordB = MG_CITY_COORDS[normB];
  if (!coordA || !coordB) return null;

  const [latA, lngA] = coordA;
  const [latB, lngB] = coordB;
  if (
    latA === undefined ||
    lngA === undefined ||
    latB === undefined ||
    lngB === undefined
  ) {
    return null;
  }

  const earthRadiusKm = 6371;
  const dLat = toRadians(latB - latA);
  const dLng = toRadians(lngB - lngA);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latA)) *
      Math.cos(toRadians(latB)) *
      Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c);
}
