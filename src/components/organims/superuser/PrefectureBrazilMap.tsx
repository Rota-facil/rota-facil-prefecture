"use client";

import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Clock3,
  MapPin,
  MousePointerClick,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ManagedPrefecture } from "@/service/PrefectureApplicationService";
import type { PrefectureApplicationSummary } from "@/types/PrefectureApplication";

const GEO_URL = "/maps/brazil-states.geojson";

type StateProperties = {
  nome?: string;
  sigla?: string;
  [key: string]: unknown;
};

type StateSelection = {
  uf: string;
  name: string;
};

type MapFilter = "ALL" | "ANALYSIS" | "APPROVED" | "REJECTED";

type MapPrefecture = {
  id: string;
  name: string;
  municipality?: string;
  uf: string | null;
  status: Exclude<MapFilter, "ALL">;
  href: string;
};

type GeoFeature = {
  properties: StateProperties;
  geometry: {
    type: "Polygon" | "MultiPolygon";
    coordinates: number[][][] | number[][][][];
  };
};

export default function PrefectureBrazilMap({
  prefectures,
  applications,
  loading,
  error,
}: {
  prefectures: ManagedPrefecture[];
  applications: PrefectureApplicationSummary[];
  loading: boolean;
  error?: string;
}) {
  const [selectedState, setSelectedState] = useState<StateSelection | null>(
    null,
  );
  const [activeFilter, setActiveFilter] = useState<MapFilter>("ALL");
  const mapSurfaceRef = useRef<HTMLDivElement>(null);
  const [geographies, setGeographies] = useState<GeoFeature[]>([]);

  useEffect(() => {
    let active = true;
    fetch(GEO_URL)
      .then(
        (response) => response.json() as Promise<{ features: GeoFeature[] }>,
      )
      .then((data) => {
        if (active) setGeographies(data.features);
      })
      .catch(() => {
        if (active) setGeographies([]);
      });

    return () => {
      active = false;
    };
  }, []);

  const mapPrefectures = useMemo<MapPrefecture[]>(
    () => [
      ...prefectures.map((prefecture) => ({
        id: `prefecture-${prefecture.id}`,
        name: prefecture.name,
        uf: normalizeUf(prefecture.uf),
        status: "APPROVED" as const,
        href: `/superuser/prefectures/${prefecture.id}`,
      })),
      ...applications
        .filter((application) => application.status !== "APPROVED")
        .map((application) => ({
          id: `application-${application.id}`,
          name: application.name,
          municipality: application.municipality,
          uf: normalizeUf(application.state),
          status: application.status,
          href: `/prefecture-applications/${application.id}`,
        })),
    ],
    [applications, prefectures],
  );

  const visiblePrefectures = useMemo(
    () =>
      activeFilter === "ALL"
        ? mapPrefectures
        : mapPrefectures.filter(({ status }) => status === activeFilter),
    [activeFilter, mapPrefectures],
  );

  const stateCounts = useMemo(() => {
    return visiblePrefectures.reduce<Record<string, number>>(
      (counts, prefecture) => {
        if (prefecture.uf)
          counts[prefecture.uf] = (counts[prefecture.uf] ?? 0) + 1;
        return counts;
      },
      {},
    );
  }, [visiblePrefectures]);

  const statesWithData = Object.keys(stateCounts).length;
  const totalWithUf = Object.values(stateCounts).reduce(
    (total, count) => total + count,
    0,
  );
  const withoutUf = visiblePrefectures.filter(({ uf }) => !uf).length;
  const selectedPrefectures = selectedState
    ? visiblePrefectures.filter(
        (prefecture) => prefecture.uf === selectedState.uf,
      )
    : [];
  const selectedCount = selectedPrefectures.length;
  const selectedPrefecturesPreview = selectedPrefectures.slice(0, 10);

  const mapBounds = useMemo(() => {
    const coordinates: number[][] = [];
    for (const geography of geographies) {
      collectCoordinates(geography.geometry.coordinates, coordinates);
    }
    const longitudes = coordinates.map(([longitude]) => longitude);
    const latitudes = coordinates.map(([, latitude]) => latitude);
    return {
      minLongitude: Math.min(...longitudes, -74),
      maxLongitude: Math.max(...longitudes, -34),
      minLatitude: Math.min(...latitudes, -34),
      maxLatitude: Math.max(...latitudes, 6),
    };
  }, [geographies]);

  function stateFill(uf: string) {
    const count = stateCounts[uf] ?? 0;
    if (selectedState?.uf === uf) return "#0faaa3";
    if (count === 0) return "#c5d6ea";
    if (count === 1) return "#78a9e6";
    if (count <= 3) return "#4d87d4";
    return "#245eaf";
  }

  function selectFilter(filter: MapFilter) {
    setActiveFilter(filter);
    setSelectedState(null);
  }

  return (
    <section className="overflow-hidden rounded-[2rem] border border-blue-100/80 bg-white shadow-[0_18px_50px_-28px_rgba(30,64,175,.35)]">
      <div className="border-b border-slate-100 bg-gradient-to-r from-white via-white to-blue-50/60 p-6 sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.18em] text-cyan-700">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan-500 shadow-[0_0_0_4px_rgba(6,182,212,.12)]" />
              Distribuição territorial
            </div>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">
              Prefeituras por estado
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
              Explore o mapa para entender onde o Rota Fácil já está presente.
              Filtre por situação e clique em um estado para consultar as
              prefeituras.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-3 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-cyan-50/70 px-4 py-3 shadow-sm">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-100 text-cyan-700">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <p className="text-2xl font-black leading-none text-slate-950">
                {loading ? "—" : prefectures.length}
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                prefeituras cadastradas
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-100 px-4 py-4 sm:px-6 lg:px-7">
        {FILTERS.map((filter) => {
          const Icon = filter.icon;
          const isActive = activeFilter === filter.value;
          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => selectFilter(filter.value)}
              className={[
                "inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-bold transition",
                filter.activeClass,
                isActive
                  ? "ring-2 ring-current/20 ring-offset-1"
                  : "opacity-70 hover:opacity-100",
              ].join(" ")}
            >
              <Icon className="h-3.5 w-3.5" />
              {filter.label}
              <span className="rounded-full bg-white/70 px-1.5 py-0.5 text-[10px]">
                {filter.value === "ALL"
                  ? mapPrefectures.length
                  : mapPrefectures.filter(
                      ({ status }) => status === filter.value,
                    ).length}
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_250px] lg:p-7">
        <div
          ref={mapSurfaceRef}
          className="relative flex h-[360px] cursor-default items-center justify-center overflow-hidden rounded-2xl border border-blue-200/70 bg-[radial-gradient(circle_at_50%_45%,#e9f5ff_0%,#f7fbff_52%,#e4effb_100%)] shadow-inner shadow-blue-200/70 sm:h-[410px]"
        >
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(37,99,235,.04)_1px,transparent_1px),linear-gradient(90deg,rgba(37,99,235,.04)_1px,transparent_1px)] bg-[size:32px_32px]" />
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm font-semibold text-slate-400">
              Carregando distribuição territorial...
            </div>
          ) : error ? (
            <div className="flex h-full items-center justify-center px-6 text-center text-sm font-semibold text-red-500">
              {error}
            </div>
          ) : geographies.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm font-semibold text-red-500">
              Não foi possível carregar o mapa dos estados.
            </div>
          ) : (
            <svg
              viewBox="0 0 800 560"
              role="img"
              aria-label="Mapa do Brasil com prefeituras por estado"
              className="relative z-10 block h-auto max-h-full w-full scale-[1.04] drop-shadow-[0_16px_18px_rgba(30,64,175,.12)]"
              preserveAspectRatio="xMidYMid meet"
            >
              {geographies.map((geography) => {
                const properties = geography.properties;
                const uf = (
                  properties.sigla ??
                  String(properties["hc-key"] ?? "").replace("br-", "")
                ).toUpperCase();
                const name = properties.nome ?? uf;

                return (
                  // biome-ignore lint/a11y/useSemanticElements: the SVG path is the interactive map shape
                  <path
                    key={uf}
                    d={geometryPath(geography.geometry, mapBounds)}
                    fill={stateFill(uf)}
                    stroke="#ffffff"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                    onClick={(event) => {
                      event.stopPropagation();
                      setSelectedState({ uf, name });
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedState({ uf, name });
                      }
                    }}
                    role="button"
                    tabIndex={0}
                    aria-label={`${name} (${uf})`}
                    className="cursor-pointer outline-none transition-colors duration-150"
                  />
                );
              })}
              {geographies.map((geography) => {
                const properties = geography.properties;
                const uf = (
                  properties.sigla ??
                  String(properties["hc-key"] ?? "").replace("br-", "")
                ).toUpperCase();
                const [x, y] = geographyLabelPosition(
                  geography.geometry,
                  mapBounds,
                );

                return (
                  <text
                    key={`${uf}-label`}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    pointerEvents="none"
                    fill={selectedState?.uf === uf ? "#ffffff" : "#23466f"}
                    fontSize="10"
                    fontWeight="800"
                    letterSpacing="0.4"
                    style={{ userSelect: "none" }}
                  >
                    {uf}
                  </text>
                );
              })}
            </svg>
          )}
        </div>

        <div className="flex flex-col justify-between gap-5 rounded-2xl border border-blue-100 bg-gradient-to-b from-blue-50/70 to-slate-50/80 p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-[.16em] text-slate-400">
              <MousePointerClick className="h-4 w-4 text-cyan-600" />
              Estado selecionado
            </div>
            <div className="mt-5 rounded-2xl border border-white/80 bg-white p-5 shadow-[0_12px_28px_-20px_rgba(15,23,42,.45)] ring-1 ring-blue-100/60">
              {selectedState ? (
                <>
                  <p className="text-sm font-bold text-slate-500">
                    {selectedState.name} · {selectedState.uf}
                  </p>
                  <p className="mt-2 text-4xl font-black tracking-tight text-blue-950">
                    {selectedCount}
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-500">
                    {selectedCount === 1
                      ? "prefeitura encontrada"
                      : "prefeituras encontradas"}
                  </p>
                </>
              ) : (
                <>
                  <MapPin className="h-7 w-7 text-cyan-600" />
                  <p className="mt-3 text-sm font-bold text-slate-800">
                    Escolha um estado no mapa
                  </p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">
                    A quantidade de prefeituras aparecerá aqui.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="space-y-3 border-t border-blue-100 pt-4 text-xs font-semibold text-slate-500">
            <div className="flex items-center justify-between">
              <span>Estados com prefeituras</span>
              <span className="font-black text-slate-800">
                {statesWithData}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Com UF informada</span>
              <span className="font-black text-slate-800">{totalWithUf}</span>
            </div>
            {withoutUf > 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 leading-5 text-amber-700">
                {withoutUf}{" "}
                {withoutUf === 1 ? "registro antigo" : "registros antigos"} sem
                UF informada.
              </p>
            )}
            <div className="flex flex-wrap gap-3 pt-1">
              <Legend color="bg-[#c5d6ea]" label="Sem registro" />
              <Legend color="bg-[#4d87d4]" label="1 a 3" />
              <Legend color="bg-[#245eaf]" label="4+" />
            </div>
          </div>
        </div>
      </div>

      {selectedState && (
        <div className="border-t border-slate-100 bg-slate-50/60 px-4 pb-6 sm:px-6 lg:px-7">
          <div className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs font-black uppercase tracking-[.16em] text-cyan-700">
                  Prefeituras em {selectedState.name}
                </p>
                <h3 className="mt-1 text-xl font-black text-slate-950">
                  {selectedCount}{" "}
                  {selectedCount === 1 ? "resultado" : "resultados"}
                </h3>
              </div>
              <p className="text-xs font-semibold text-slate-400">
                Filtro atual: {filterLabel(activeFilter)} · Clique em outro
                estado para atualizar a lista.
              </p>
            </div>

            {selectedPrefectures.length === 0 ? (
              <p className="py-8 text-center text-sm font-semibold text-slate-400">
                Nenhuma prefeitura encontrada neste estado para o filtro atual.
              </p>
            ) : (
              <div className="mt-4 grid max-h-[min(32rem,60vh)] gap-3 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-3">
                {selectedPrefecturesPreview.map((prefecture) => (
                  <Link
                    key={prefecture.id}
                    href={prefecture.href}
                    className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-bold text-slate-800">
                        {prefecture.name}
                      </p>
                      <StatusPill status={prefecture.status} />
                    </div>
                    {prefecture.municipality && (
                      <p className="mt-1 text-xs text-slate-500">
                        {prefecture.municipality}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            )}
            {selectedState && (
              <div className="mt-4 flex flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center">
                <p className="text-xs font-semibold text-slate-400">
                  Mostrando {Math.min(selectedCount, 10)} de {selectedCount}{" "}
                  {selectedCount === 1 ? "prefeitura" : "prefeituras"}.
                </p>
                <Link
                  href={`/superuser/prefectures?uf=${encodeURIComponent(selectedState.uf)}`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-800"
                >
                  Ver todas neste estado
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const FILTERS: Array<{
  value: MapFilter;
  label: string;
  icon: typeof Building2;
  activeClass: string;
}> = [
  {
    value: "ALL",
    label: "Todas",
    icon: Building2,
    activeClass: "border-blue-200 bg-blue-50 text-blue-700",
  },
  {
    value: "ANALYSIS",
    label: "Em análise",
    icon: Clock3,
    activeClass: "border-amber-200 bg-amber-50 text-amber-700",
  },
  {
    value: "APPROVED",
    label: "Cadastradas",
    icon: CheckCircle2,
    activeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  {
    value: "REJECTED",
    label: "Rejeitadas",
    icon: XCircle,
    activeClass: "border-red-200 bg-red-50 text-red-700",
  },
];

const STATE_UFS: Record<string, string> = {
  acre: "AC",
  alagoas: "AL",
  amapa: "AP",
  amazonas: "AM",
  bahia: "BA",
  ceara: "CE",
  "distrito federal": "DF",
  "espirito santo": "ES",
  goias: "GO",
  maranhao: "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  para: "PA",
  paraiba: "PB",
  parana: "PR",
  pernambuco: "PE",
  piaui: "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  rondonia: "RO",
  roraima: "RR",
  "santa catarina": "SC",
  "sao paulo": "SP",
  sergipe: "SE",
  tocantins: "TO",
};

function normalizeUf(value: string | null | undefined) {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) return null;
  if (normalized.length === 2) return normalized.toUpperCase();
  return STATE_UFS[removeAccents(normalized)] ?? normalized.toUpperCase();
}

function removeAccents(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function StatusPill({ status }: { status: Exclude<MapFilter, "ALL"> }) {
  const config = {
    ANALYSIS: { label: "Em análise", className: "bg-amber-100 text-amber-700" },
    APPROVED: {
      label: "Cadastrada",
      className: "bg-emerald-100 text-emerald-700",
    },
    REJECTED: { label: "Rejeitada", className: "bg-red-100 text-red-700" },
  }[status];

  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${config.className}`}
    >
      {config.label}
    </span>
  );
}

function filterLabel(filter: MapFilter) {
  return FILTERS.find((item) => item.value === filter)?.label ?? "Todas";
}

function collectCoordinates(value: unknown, output: number[][]) {
  if (!Array.isArray(value)) return;
  if (
    value.length === 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number"
  ) {
    output.push(value as number[]);
    return;
  }
  for (const child of value) collectCoordinates(child, output);
}

function geometryPath(
  geometry: GeoFeature["geometry"],
  bounds: {
    minLongitude: number;
    maxLongitude: number;
    minLatitude: number;
    maxLatitude: number;
  },
) {
  const project = (coordinate: number[]) =>
    projectCoordinate(coordinate, bounds).join(",");

  const polygonPath = (polygon: number[][][]) =>
    polygon.map((ring) => `M ${ring.map(project).join(" L ")} Z`).join(" ");

  return geometry.type === "Polygon"
    ? polygonPath(geometry.coordinates as number[][][])
    : (geometry.coordinates as number[][][][]).map(polygonPath).join(" ");
}

function projectCoordinate(
  [longitude, latitude]: number[],
  bounds: {
    minLongitude: number;
    maxLongitude: number;
    minLatitude: number;
    maxLatitude: number;
  },
) {
  const x =
    28 +
    ((longitude - bounds.minLongitude) /
      (bounds.maxLongitude - bounds.minLongitude)) *
      744;
  const y =
    24 +
    ((bounds.maxLatitude - latitude) /
      (bounds.maxLatitude - bounds.minLatitude)) *
      512;
  return [Number(x.toFixed(2)), Number(y.toFixed(2))];
}

function geographyLabelPosition(
  geometry: GeoFeature["geometry"],
  bounds: {
    minLongitude: number;
    maxLongitude: number;
    minLatitude: number;
    maxLatitude: number;
  },
) {
  const coordinates: number[][] = [];
  collectCoordinates(geometry.coordinates, coordinates);
  const average = coordinates.reduce(
    ([longitudeTotal, latitudeTotal], [longitude, latitude]) => [
      longitudeTotal + longitude,
      latitudeTotal + latitude,
    ],
    [0, 0],
  );
  return projectCoordinate(
    [average[0] / coordinates.length, average[1] / coordinates.length],
    bounds,
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}
