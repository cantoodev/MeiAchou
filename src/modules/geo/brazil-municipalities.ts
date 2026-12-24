import { normalizeForMatch } from "@/modules/matching/cnae-rules";
import rawMunicipalities from "./brazil-municipalities.json";

const BRAZIL_CITY_COORDS: Record<string, number[]> = rawMunicipalities;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Retorna latitude e longitude oficiais (IBGE) de qualquer um dos 5.570 municípios
 * brasileiros, indexados por UF + nome normalizado (evita colisão entre homônimos).
 */
export function getBrazilCityCoords(
  uf: string,
  municipio: string,
): { lat: number; lng: number } | null {
  const cleanUf = uf.trim().toUpperCase();
  const normCity = normalizeForMatch(municipio);
  if (!cleanUf || !normCity) return null;

  const pair = BRAZIL_CITY_COORDS[`${cleanUf}:${normCity}`];
  if (!pair || pair[0] === undefined || pair[1] === undefined) return null;
  return { lat: pair[0], lng: pair[1] };
}

/**
 * Calcula distância aproximada em km (fórmula de Haversine) entre quaisquer
 * dois municípios dos 27 estados brasileiros usando cache estático local.
 */
export function calculateBrazilDistanceKm(
  ufA: string,
  cityA: string,
  ufB: string,
  cityB: string,
): number | null {
  const cleanUfA = ufA.trim().toUpperCase();
  const cleanUfB = ufB.trim().toUpperCase();
  const normA = normalizeForMatch(cityA);
  const normB = normalizeForMatch(cityB);

  if (!cleanUfA || !cleanUfB || !normA || !normB) return null;
  if (cleanUfA === cleanUfB && normA === normB) return 0;

  const coordA = getBrazilCityCoords(cleanUfA, normA);
  const coordB = getBrazilCityCoords(cleanUfB, normB);
  if (!coordA || !coordB) return null;

  const earthRadiusKm = 6371;
  const dLat = toRadians(coordB.lat - coordA.lat);
  const dLng = toRadians(coordB.lng - coordA.lng);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coordA.lat)) *
      Math.cos(toRadians(coordB.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c);
}
