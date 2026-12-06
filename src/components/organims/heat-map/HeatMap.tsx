"use client";

import { AlertCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import HeatMapFeatureBadge from "@/components/atom/heat-map/HeatMapFeatureBadge";
import HeatMapSummaryTile from "@/components/atom/heat-map/HeatMapSummaryTile";
import HeatMapGeneratePanel from "@/components/molecules/heat-map/HeatMapGeneratePanel";
import HeatMapPreviewPanel from "@/components/molecules/heat-map/HeatMapPreviewPanel";
import {
  type HeatMapPoint,
  listRouteHeatMapPoints,
} from "@/service/HeatMapService";
import { listRoutesSimple } from "@/service/RouteService";
import type { RouteEntity } from "@/types/entites/RouteEntity";

function getRouteLabel(route: RouteEntity | undefined, index: number) {
  if (!route) {
    return "R";
  }

  return `${route.name[0]?.toUpperCase() ?? "R"}-${index + 1}`;
}

export default function HeatMap() {
  const [routes, setRoutes] = useState<RouteEntity[]>([]);
  const [selectedRouteId, setSelectedRouteId] = useState("");
  const [heatMapPoints, setHeatMapPoints] = useState<HeatMapPoint[]>([]);
  const [routeSelectOpen, setRouteSelectOpen] = useState(false);
  const [error, setError] = useState("");

  const selectedRoute = useMemo(
    () => routes.find((route) => route.id === selectedRouteId),
    [routes, selectedRouteId],
  );

  const selectedRouteIndex = routes.findIndex(
    (route) => route.id === selectedRouteId,
  );
  const selectedRouteLabel = getRouteLabel(
    selectedRoute,
    Math.max(selectedRouteIndex, 0),
  );

  useEffect(() => {
    async function fetchRoutes() {
      try {
        setError("");
        const routesFound = await listRoutesSimple();
        setRoutes(routesFound);

        const firstRoute = routesFound[0];
        if (firstRoute) {
          setSelectedRouteId(firstRoute.id);
          setHeatMapPoints(await listRouteHeatMapPoints(firstRoute.id));
        }
      } catch (e) {
        setError((e as Error).message);
      }
    }

    fetchRoutes();
  }, []);

  async function handleRouteChange(routeId: string) {
    setSelectedRouteId(routeId);
    setRouteSelectOpen(false);
    setError("");
    setHeatMapPoints([]);

    try {
      setHeatMapPoints(await listRouteHeatMapPoints(routeId));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="-m-5 flex min-h-[calc(100vh-4rem)] flex-col gap-6 bg-slate-50 px-6 py-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <HeatMapFeatureBadge />
          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
            Mapa de calor de embarque
          </p>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500">
            Gere e consulte mapas de densidade por rota a partir dos pontos de
            embarque processados pelo backend.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3 lg:min-w-[34rem]">
          <HeatMapSummaryTile label="Rotas" value={routes.length} />
          <HeatMapSummaryTile label="Pontos" value={heatMapPoints.length} />
          <HeatMapSummaryTile label="Persistência" value="Não" />
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_390px]">
        <HeatMapPreviewPanel
          points={heatMapPoints}
          routeLabel={selectedRouteLabel}
        />

        <HeatMapGeneratePanel
          routes={routes}
          selectedRoute={selectedRoute}
          selectedRouteId={selectedRouteId}
          routeSelectOpen={routeSelectOpen}
          onRouteSelectOpenChange={setRouteSelectOpen}
          onRouteChange={handleRouteChange}
        />
      </div>
    </div>
  );
}
