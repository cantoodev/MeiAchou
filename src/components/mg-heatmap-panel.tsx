"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import type * as maplibregl from "maplibre-gl";
import {
  ArrowRight,
  Calculator,
  ExternalLink,
  Flame,
  Loader2,
  MapPin,
  Navigation,
  Radar,
  RotateCcw,
} from "lucide-react";
import type {
  NationalHeatmapCityPoint,
  NationalHeatmapSummary,
} from "@/modules/geo/national-heatmap";
import type { ExternalProposalDraft } from "@/components/proposal-kit-panel";

interface MgHeatmapPanelProps {
  companyId: string;
  companyMunicipio: string;
  companyUf?: string;
  onExploreCity?: (municipio: string) => void;
  onPrepareProposal?: (opp: ExternalProposalDraft) => void;
}

const OPENFREEMAP_LIGHT = "https://tiles.openfreemap.org/styles/positron";
const OPENFREEMAP_DARK = "https://tiles.openfreemap.org/styles/dark";

function formatBrlCompact(value: number): string {
  if (value <= 0) return "—";
  if (value >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1)} mi`;
  if (value >= 1_000) return `R$ ${Math.round(value / 1_000)} mil`;
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function buildRadiusGeoJson(
  lng: number,
  lat: number,
  radiusKm: number,
  steps = 64,
): GeoJSON.FeatureCollection {
  const coords: [number, number][] = [];
  const earthRadiusKm = 6371;
  const latRad = (lat * Math.PI) / 180;
  const lngRad = (lng * Math.PI) / 180;
  const angDist = radiusKm / earthRadiusKm;

  for (let i = 0; i <= steps; i++) {
    const bearing = (i / steps) * 2 * Math.PI;
    const pLat = Math.asin(
      Math.sin(latRad) * Math.cos(angDist) +
        Math.cos(latRad) * Math.sin(angDist) * Math.cos(bearing),
    );
    const pLng =
      lngRad +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angDist) * Math.cos(latRad),
        Math.cos(angDist) - Math.sin(latRad) * Math.sin(pLat),
      );
    coords.push([(pLng * 180) / Math.PI, (pLat * 180) / Math.PI]);
  }

  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { radiusKm },
        geometry: {
          type: "Polygon",
          coordinates: [coords],
        },
      },
    ],
  };
}

function buildCitiesGeoJson(
  cities: NationalHeatmapCityPoint[],
  selectedKey: string | null,
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: cities.map((c) => ({
      type: "Feature",
      properties: {
        key: c.key,
        municipio: c.municipio,
        uf: c.uf,
        count: c.opportunitiesCount,
        totalValue: c.totalEstimatedValue,
        intensity: c.intensity,
        distanceKm: c.distanceFromCompanyKm ?? -1,
        selected: c.key === selectedKey ? 1 : 0,
      },
      geometry: {
        type: "Point",
        coordinates: [c.lng, c.lat],
      },
    })),
  };
}

function buildCompanyGeoJson(
  loc: NationalHeatmapSummary["companyLocation"],
): GeoJSON.FeatureCollection {
  return {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: {
          label: `${loc.municipio}/${loc.uf}`,
        },
        geometry: {
          type: "Point",
          coordinates: [loc.lng, loc.lat],
        },
      },
    ],
  };
}

function getIsDarkTheme(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function MgHeatmapPanel({
  companyId,
  companyMunicipio,
  companyUf = "MG",
  onExploreCity,
  onPrepareProposal,
}: MgHeatmapPanelProps) {
  const normalizedCompanyUf = companyUf.trim().toUpperCase() || "MG";
  const [selectedUf, setSelectedUf] = useState<string>(normalizedCompanyUf);
  const [onlyExclusive, setOnlyExclusive] = useState(false);
  const [showRadius, setShowRadius] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [summary, setSummary] = useState<NationalHeatmapSummary | null>(null);
  const [selectedCityKey, setSelectedCityKey] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  const [isDark, setIsDark] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const maplibreModuleRef = useRef<typeof maplibregl | null>(null);
  const popupRef = useRef<maplibregl.Popup | null>(null);
  const summaryRef = useRef<NationalHeatmapSummary | null>(null);
  const selectedKeyRef = useRef<string | null>(null);
  const showRadiusRef = useRef<boolean>(true);
  const isDarkRef = useRef<boolean>(false);

  summaryRef.current = summary;
  selectedKeyRef.current = selectedCityKey;
  showRadiusRef.current = showRadius;
  isDarkRef.current = isDark;

  // Sincroniza UF padrão ao trocar de empresa no CompanySwitcher
  useEffect(() => {
    setSelectedUf(normalizedCompanyUf);
    setSelectedCityKey(null);
  }, [companyId, normalizedCompanyUf]);

  // Observa tema claro/escuro do <html> para alternar estilo OpenFreeMap automaticamente
  useEffect(() => {
    setIsDark(getIsDarkTheme());
    const observer = new MutationObserver(() => {
      setIsDark(getIsDarkTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  // Busca dados do mapa para a UF selecionada (ou Todo o Brasil)
  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const qs = new URLSearchParams({
          companyId,
          uf: selectedUf,
          onlyExclusive: onlyExclusive ? "true" : "false",
        });
        const res = await fetch(`/api/app/heatmap?${qs.toString()}`);
        if (!res.ok) {
          if (active) setErrorMsg("Não foi possível carregar o mapa de compras agora.");
          return;
        }
        const data = (await res.json()) as NationalHeatmapSummary;
        if (!active) return;
        setSummary(data);
        setSelectedCityKey((prev) =>
          prev && data.cities.some((c) => c.key === prev)
            ? prev
            : (data.cities[0]?.key ?? null),
        );
      } catch {
        if (active) setErrorMsg("Erro de conexão ao carregar o mapa.");
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [companyId, selectedUf, onlyExclusive]);

  const selectedCity = useMemo(
    () => summary?.cities.find((c) => c.key === selectedCityKey) ?? null,
    [summary, selectedCityKey],
  );

  // Aplica/atualiza sources e layers no MapLibre (chamado no load, style.load e mudanças de dados)
  const syncMapLayers = useCallback((map: maplibregl.Map, force = false) => {
    const data = summaryRef.current;
    if (!data) return;
    if (!force && !map.isStyleLoaded()) return;

    try {
      if (!map.getStyle()) return;

    const dark = isDarkRef.current;
    const citiesGeo = buildCitiesGeoJson(data.cities, selectedKeyRef.current);
    const companyGeo = buildCompanyGeoJson(data.companyLocation);
    const activeRadius =
      typeof data.radiusKm === "number" && data.radiusKm > 0 ? data.radiusKm : 80;
    const radiusGeo = buildRadiusGeoJson(
      data.companyLocation.lng,
      data.companyLocation.lat,
      activeRadius,
    );

    const existingCities = map.getSource("cities-source") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (existingCities) {
      existingCities.setData(citiesGeo);
    } else {
      map.addSource("cities-source", { type: "geojson", data: citiesGeo });
    }

    const existingCompany = map.getSource("company-source") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (existingCompany) {
      existingCompany.setData(companyGeo);
    } else {
      map.addSource("company-source", { type: "geojson", data: companyGeo });
    }

    const existingRadius = map.getSource("radius-source") as
      | maplibregl.GeoJSONSource
      | undefined;
    if (existingRadius) {
      existingRadius.setData(radiusGeo);
    } else {
      map.addSource("radius-source", { type: "geojson", data: radiusGeo });
    }

    if (!map.getLayer("company-radius-fill")) {
      map.addLayer({
        id: "company-radius-fill",
        type: "fill",
        source: "radius-source",
        paint: {
          "fill-color": dark ? "#4461FF" : "#0000EE",
          "fill-opacity": 0.06,
        },
        layout: {
          visibility: showRadiusRef.current ? "visible" : "none",
        },
      });
    }

    if (!map.getLayer("company-radius-line")) {
      map.addLayer({
        id: "company-radius-line",
        type: "line",
        source: "radius-source",
        paint: {
          "line-color": dark ? "#4461FF" : "#0000EE",
          "line-width": 1.5,
          "line-dasharray": [4, 3],
          "line-opacity": 0.55,
        },
        layout: {
          visibility: showRadiusRef.current ? "visible" : "none",
        },
      });
    }

    if (!map.getLayer("cities-halo")) {
      map.addLayer({
        id: "cities-halo",
        type: "circle",
        source: "cities-source",
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["get", "intensity"],
            0,
            13,
            0.5,
            22,
            1,
            34,
          ],
          "circle-color": [
            "case",
            [">=", ["get", "intensity"], 0.78],
            "#ef4444",
            [">=", ["get", "intensity"], 0.45],
            "#f59e0b",
            dark ? "#4461FF" : "#0000EE",
          ],
          "circle-opacity": 0.22,
          "circle-blur": 0.35,
        },
      });
    }

    if (!map.getLayer("cities-core")) {
      map.addLayer({
        id: "cities-core",
        type: "circle",
        source: "cities-source",
        paint: {
          "circle-radius": [
            "interpolate",
            ["linear"],
            ["get", "intensity"],
            0,
            7,
            0.5,
            13,
            1,
            21,
          ],
          "circle-color": [
            "case",
            [">=", ["get", "intensity"], 0.78],
            "#ef4444",
            [">=", ["get", "intensity"], 0.45],
            "#f59e0b",
            dark ? "#4461FF" : "#0000EE",
          ],
          "circle-opacity": 0.9,
          "circle-stroke-width": ["case", ["==", ["get", "selected"], 1], 3, 1.6],
          "circle-stroke-color": [
            "case",
            ["==", ["get", "selected"], 1],
            dark ? "#ffffff" : "#000000",
            dark ? "#14151A" : "#ffffff",
          ],
        },
      });
    }

    if (!map.getLayer("cities-count")) {
      map.addLayer({
        id: "cities-count",
        type: "symbol",
        source: "cities-source",
        layout: {
          "text-field": ["to-string", ["get", "count"]],
          "text-size": 11,
          "text-font": ["Noto Sans Bold"],
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": "#ffffff",
          "text-halo-color": "rgba(0,0,0,0.45)",
          "text-halo-width": 0.8,
        },
      });
    }

    if (!map.getLayer("company-pin-ring")) {
      map.addLayer({
        id: "company-pin-ring",
        type: "circle",
        source: "company-source",
        paint: {
          "circle-radius": 11,
          "circle-color": "#f97316",
          "circle-opacity": 0.25,
        },
      });
    }

    if (!map.getLayer("company-pin")) {
      map.addLayer({
        id: "company-pin",
        type: "circle",
        source: "company-source",
        paint: {
          "circle-radius": 5.5,
          "circle-color": "#f97316",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });
    }

    if (map.getLayer("company-radius-fill")) {
      map.setLayoutProperty(
        "company-radius-fill",
        "visibility",
        showRadiusRef.current ? "visible" : "none",
      );
    }
    if (map.getLayer("company-radius-line")) {
      map.setLayoutProperty(
        "company-radius-line",
        "visibility",
        showRadiusRef.current ? "visible" : "none",
      );
    }
    } catch {
      // Estilo ainda em transição (ex.: troca de tema); será re-aplicado em style.load / idle
    }
  }, []);

  // Ajusta enquadramento da câmera para a UF / cidades carregadas ou sede da empresa
  const fitCameraToSummary = useCallback((map: maplibregl.Map, data: NationalHeatmapSummary) => {
    const lib = maplibreModuleRef.current;
    if (!lib) return;

    if (data.selectedUf === "ALL") {
      map.fitBounds(
        [
          [-73.9, -33.7],
          [-34.8, 5.2],
        ],
        { padding: 36, duration: 750, maxZoom: 5 },
      );
      return;
    }

    if (data.cities.length >= 2) {
      const bounds = new lib.LngLatBounds();
      for (const c of data.cities) {
        bounds.extend([c.lng, c.lat]);
      }
      if (data.selectedUf === data.companyLocation.uf) {
        bounds.extend([data.companyLocation.lng, data.companyLocation.lat]);
      }
      map.fitBounds(bounds, { padding: 56, duration: 750, maxZoom: 9.5 });
      return;
    }

    if (data.cities.length === 1 && data.cities[0]) {
      map.flyTo({
        center: [data.cities[0].lng, data.cities[0].lat],
        zoom: 8.5,
        duration: 750,
      });
      return;
    }

    map.flyTo({
      center: [data.companyLocation.lng, data.companyLocation.lat],
      zoom: 7,
      duration: 750,
    });
  }, []);

  // Inicializa o MapLibre GL JS (client-only)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    let cancelled = false;

    async function initMap() {
      try {
        const lib = await import("maplibre-gl");
        if (cancelled || !mapContainerRef.current) return;
        lib.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
        maplibreModuleRef.current = lib;

        const initialDark = getIsDarkTheme();
        prevDarkRef.current = initialDark;
        isDarkRef.current = initialDark;

        const map = new lib.Map({
          container: mapContainerRef.current,
          style: initialDark ? OPENFREEMAP_DARK : OPENFREEMAP_LIGHT,
          center: [-47.8828, -15.7939],
          zoom: 4.2,
          attributionControl: { compact: true },
        });

        map.addControl(new lib.NavigationControl({ showCompass: false }), "top-right");

        const popup = new lib.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 14,
          className: "meiachou-map-popup",
        });
        popupRef.current = popup;

        const ensureLayersRestored = () => {
          if (summaryRef.current && !map.getSource("cities-source")) {
            syncMapLayers(map, true);
          }
        };

        const bindInteractions = () => {
          syncMapLayers(map, true);
          if (summaryRef.current) {
            fitCameraToSummary(map, summaryRef.current);
          }
        };

        map.on("load", bindInteractions);
        map.on("style.load", () => {
          syncMapLayers(map, true);
        });
        map.on("styledata", ensureLayersRestored);
        map.on("idle", ensureLayersRestored);

        map.on("mouseenter", "cities-core", (e: maplibregl.MapLayerMouseEvent) => {
          map.getCanvas().style.cursor = "pointer";
          const feature = e.features?.[0];
          if (!feature || feature.geometry.type !== "Point") return;
          const props = feature.properties as Record<string, unknown>;
          const coords = feature.geometry.coordinates as [number, number];
          const mun = String(props.municipio ?? "");
          const uf = String(props.uf ?? "");
          const count = Number(props.count ?? 0);
          const totalVal = Number(props.totalValue ?? 0);
          const dist = Number(props.distanceKm ?? -1);

          const html = `
            <div style="font-family:var(--font-sans),sans-serif;font-size:12px;line-height:1.4;color:#141618;padding:2px 2px;">
              <div style="font-weight:700;font-size:12.5px;">${escapeHtml(mun)}/${escapeHtml(uf)}</div>
              <div style="color:#4b5563;margin-top:2px;">
                <strong>${count}</strong> ${count === 1 ? "edital aberto" : "editais abertos"} · ${escapeHtml(formatBrlCompact(totalVal))}
              </div>
              ${dist >= 0 ? `<div style="color:#6b7280;font-size:11px;margin-top:1px;">${dist === 0 ? "Sua cidade" : `~${dist} km da sede`}</div>` : ""}
            </div>
          `;
          popup.setLngLat(coords).setHTML(html).addTo(map);
        });

        map.on("mouseleave", "cities-core", () => {
          map.getCanvas().style.cursor = "";
          popup.remove();
        });

        map.on("click", "cities-core", (e: maplibregl.MapLayerMouseEvent) => {
          const feature = e.features?.[0];
          const key = feature?.properties?.key;
          if (typeof key === "string") {
            setSelectedCityKey(key);
          }
        });

        mapRef.current = map;
      } catch {
        if (!cancelled) setMapFailed(true);
      }
    }

    initMap();
    return () => {
      cancelled = true;
      popupRef.current?.remove();
      popupRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [syncMapLayers, fitCameraToSummary]);

  // Alterna estilo claro/escuro do OpenFreeMap quando o usuário troca o tema
  const prevDarkRef = useRef<boolean | null>(null);
  useEffect(() => {
    isDarkRef.current = isDark;
    const map = mapRef.current;
    if (!map) return;
    if (prevDarkRef.current === null) {
      prevDarkRef.current = isDark;
      return;
    }
    if (prevDarkRef.current !== isDark) {
      prevDarkRef.current = isDark;
      map.once("style.load", () => {
        syncMapLayers(map, true);
      });
      map.setStyle(isDark ? OPENFREEMAP_DARK : OPENFREEMAP_LIGHT, { diff: false });
    }
  }, [isDark, syncMapLayers]);

  // Atualiza camadas quando chegam novos dados ou muda cidade selecionada / raio
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !summary) return;
    syncMapLayers(map, true);
  }, [summary, selectedCityKey, showRadius, syncMapLayers]);

  // Enquadra câmera quando muda a UF carregada
  const lastFittedUfRef = useRef<string | null>(null);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !summary) return;
    const fitToken = `${summary.selectedUf}:${summary.totalCitiesWithActivity}:${onlyExclusive}`;
    if (lastFittedUfRef.current !== fitToken) {
      lastFittedUfRef.current = fitToken;
      fitCameraToSummary(map, summary);
    }
  }, [summary, onlyExclusive, fitCameraToSummary]);

  function handleResetCamera() {
    if (mapRef.current && summary) {
      fitCameraToSummary(mapRef.current, summary);
    }
  }

  function handleFocusCity(city: NationalHeatmapCityPoint) {
    setSelectedCityKey(city.key);
    mapRef.current?.flyTo({
      center: [city.lng, city.lat],
      zoom: 9,
      duration: 650,
    });
  }

  return (
    <section className="space-y-5">
      <div className="surface-card p-6">
        {/* Linha 1: Título e descrição limpa sem espremer */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-[19px] text-[var(--ink)]">
              Mapa de Calor de Compras Públicas
            </h2>
            <p className="mt-1 text-[13px] text-[var(--ink-secondary)]">
              Editais abertos no PNCP por município nos 27 estados. Clique em uma cidade para ver os
              editais.
            </p>
          </div>

          <button
            type="button"
            onClick={handleResetCamera}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-[var(--bg)] px-3.5 text-[12.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)]"
            title="Centralizar mapa"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Centralizar
          </button>
        </div>

        {/* Linha 2: Filtros do mapa alinhados em barra horizontal */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Selecionar estado no mapa"
              value={selectedUf}
              onChange={(e) => {
                setSelectedUf(e.target.value);
                setSelectedCityKey(null);
              }}
              className="input-field h-9 rounded-full px-3.5 text-[12.5px] font-semibold"
            >
              <option value="ALL">Todo o Brasil (27 estados)</option>
              {(summary?.availableStates ?? []).map((st) => (
                <option key={st.uf} value={st.uf}>
                  {st.uf} — {st.name}
                  {st.count > 0 ? ` (${st.count})` : ""}
                  {st.uf === normalizedCompanyUf ? " · Sua UF" : ""}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowRadius((v) => !v)}
              className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                showRadius
                  ? "bg-[var(--brand-soft)] text-[var(--brand)]"
                  : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
              }`}
              title={`Mostrar raio de ${summary?.radiusKm ?? 80} km da sede (ajustável em Gestão → Preferências)`}
            >
              <Radar className="h-3.5 w-3.5" />
              Raio {summary?.radiusKm ?? 80} km
            </button>
          </div>

          <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-[var(--bg)] px-3.5 text-[12.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink)]">
            <input
              type="checkbox"
              checked={onlyExclusive}
              onChange={(e) => setOnlyExclusive(e.target.checked)}
              className="h-3.5 w-3.5 accent-[var(--brand)]"
            />
            Só ME/EPP
          </label>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-[14px] bg-[var(--danger)]/10 px-4 py-3 text-[13px] text-[var(--danger)]">
            {errorMsg}
          </div>
        )}

        {/* KPIs rápidos da região selecionada */}
        {summary && (
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-[14px] bg-[var(--bg)] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Recorte ativo
              </p>
              <p className="font-display mt-1 truncate text-[16px] text-[var(--ink)]">
                {summary.selectedUfName}
              </p>
            </div>
            <div className="rounded-[14px] bg-[var(--bg)] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Editais abertos
              </p>
              <p className="font-display font-mono-num mt-1 text-[18px] text-[var(--brand)]">
                {summary.totalOpportunities}
              </p>
            </div>
            <div className="rounded-[14px] bg-[var(--bg)] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Municípios ativos
              </p>
              <p className="font-display font-mono-num mt-1 text-[18px] text-[var(--ink)]">
                {summary.totalCitiesWithActivity}
              </p>
            </div>
            <div className="rounded-[14px] bg-[var(--bg)] p-3.5">
              <p className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)]">
                Volume estimado
              </p>
              <p className="font-display font-mono-num mt-1 text-[18px] text-[var(--ink)]">
                {formatBrlCompact(summary.totalEstimatedValue)}
              </p>
            </div>
          </div>
        )}

        {/* Mapa vetorial interativo + Painel lateral de editais da cidade selecionada */}
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.45fr_1fr]">
          <div className="relative overflow-hidden rounded-[18px] bg-[var(--bg)]">
            {mapFailed ? (
              <div className="flex h-[460px] flex-col items-center justify-center p-6 text-center text-[13px] text-[var(--ink-secondary)]">
                <MapPin className="mb-2 h-6 w-6 text-[var(--brand)]" />
                <p>Seu navegador não habilitou aceleração WebGL para o mapa vetorial.</p>
                <p className="mt-1 text-[12px] text-[var(--ink-muted)]">
                  Use o ranking de cidades ao lado para abrir os editais de cada município.
                </p>
              </div>
            ) : (
              <div ref={mapContainerRef} className="h-[460px] w-full sm:h-[500px]" />
            )}

            {loading && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-[var(--bg)]/55 backdrop-blur-[1px]">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--surface-elevated)] px-4 py-2 text-[12.5px] font-semibold text-[var(--ink)] shadow-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--brand)]" />
                  Atualizando municípios...
                </span>
              </div>
            )}

            {/* Legenda compacta no canto inferior esquerdo */}
            <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-3 rounded-full bg-[var(--surface-elevated)]/92 px-3.5 py-1.5 text-[11px] text-[var(--ink-secondary)] shadow-xs backdrop-blur-sm">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#f97316] ring-2 ring-white/80" />
                Sede ({companyMunicipio}/{normalizedCompanyUf})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />
                Médio
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#f59e0b]" />
                Alto
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ef4444]" />
                Pico
              </span>
            </div>
          </div>

          {/* Painel lateral: editais da cidade clicada + top cidades */}
          <div className="flex max-h-[500px] flex-col rounded-[18px] bg-[var(--bg)] p-4">
            {selectedCity ? (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-[var(--hairline)] pb-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--brand)]">
                      <Flame className="h-3.5 w-3.5" />
                      Cidade selecionada
                    </div>
                    <h3 className="font-display mt-0.5 truncate text-[17px] text-[var(--ink)]">
                      {selectedCity.municipio}/{selectedCity.uf}
                    </h3>
                    <p className="font-mono-num mt-0.5 text-[12px] text-[var(--ink-muted)]">
                      {selectedCity.opportunitiesCount}{" "}
                      {selectedCity.opportunitiesCount === 1 ? "edital aberto" : "editais abertos"}{" "}
                      · {formatBrlCompact(selectedCity.totalEstimatedValue)}
                      {selectedCity.distanceFromCompanyKm !== null && (
                        <>
                          {" "}
                          ·{" "}
                          {selectedCity.distanceFromCompanyKm === 0
                            ? "sua cidade"
                            : `~${selectedCity.distanceFromCompanyKm} km`}
                        </>
                      )}
                    </p>
                  </div>

                  {onExploreCity && (
                    <button
                      type="button"
                      onClick={() => onExploreCity(selectedCity.municipio)}
                      className="btn-primary h-8 shrink-0 px-3 text-[11.5px]"
                    >
                      No Radar
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
                  {selectedCity.opportunities.map((opp) => (
                    <article
                      key={opp.id}
                      className="rounded-[12px] bg-[var(--surface-elevated)] p-3 text-[12.5px]"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="truncate font-semibold text-[var(--ink)]">
                          {opp.orgaoNome}
                        </span>
                        <span className="font-mono-num shrink-0 font-semibold text-[var(--brand)]">
                          {opp.valorEstimado !== null
                            ? formatBrlCompact(opp.valorEstimado)
                            : "No edital"}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 leading-snug text-[var(--ink-secondary)]">
                        {opp.objeto}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                        <span className="font-mono-num">
                          {opp.dataEncerramento
                            ? `Fecha ${new Date(opp.dataEncerramento).toLocaleDateString("pt-BR")}`
                            : "Prazo no edital"}
                        </span>
                        <div className="flex items-center gap-2.5">
                          {onPrepareProposal && (
                            <button
                              type="button"
                              onClick={() =>
                                onPrepareProposal({
                                  source: "mapa",
                                  numeroControlePncp: opp.numeroControlePncp,
                                  orgaoNome: opp.orgaoNome,
                                  municipio: selectedCity.municipio,
                                  uf: selectedCity.uf,
                                  objeto: opp.objeto,
                                  valorEstimado: opp.valorEstimado,
                                  linkSistemaOrigem: opp.linkSistemaOrigem,
                                })
                              }
                              className="inline-flex items-center gap-1 font-semibold text-[var(--brand)] hover:underline"
                            >
                              <Calculator className="h-3 w-3" />
                              Proposta
                            </button>
                          )}
                          {opp.linkSistemaOrigem && (
                            <a
                              href={opp.linkSistemaOrigem}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                            >
                              Portal
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-4 text-center text-[13px] text-[var(--ink-muted)]">
                <Navigation className="mb-2 h-5 w-5 text-[var(--brand)]" />
                <p>
                  {summary && summary.cities.length === 0
                    ? `Nenhum edital aberto encontrado em ${summary.selectedUfName} no momento. Tente selecionar "Todo o Brasil" ou outro estado.`
                    : "Clique em qualquer bolinha no mapa para listar os editais daquela cidade."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Ranking rápido das cidades com mais editais no recorte ativo */}
        {summary && summary.cities.length > 0 && (
          <div className="mt-5 border-t border-[var(--hairline)] pt-4">
            <p className="text-[12px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
              Cidades com mais compras em {summary.selectedUfName}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {summary.cities.slice(0, 14).map((city) => {
                const active = city.key === selectedCityKey;
                return (
                  <button
                    key={city.key}
                    type="button"
                    onClick={() => handleFocusCity(city)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] transition-colors ${
                      active
                        ? "bg-[var(--brand)] font-semibold text-white"
                        : "bg-[var(--bg)] text-[var(--ink-secondary)] hover:text-[var(--ink)]"
                    }`}
                  >
                    <span>
                      {city.municipio}/{city.uf}
                    </span>
                    <span
                      className={`font-mono-num rounded-full px-1.5 py-0.2 text-[11px] ${
                        active ? "bg-white/20 text-white" : "bg-[var(--surface)] text-[var(--ink)]"
                      }`}
                    >
                      {city.opportunitiesCount}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
