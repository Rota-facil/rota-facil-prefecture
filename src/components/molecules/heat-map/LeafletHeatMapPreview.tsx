"use client";

import { useEffect, useRef } from "react";
import type { HeatMapPoint } from "@/service/HeatMapService";

interface LeafletHeatMapPreviewProps {
  points: HeatMapPoint[];
}

export default function LeafletHeatMapPreview({
  points,
}: LeafletHeatMapPreviewProps) {
  const mapElementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let map: import("leaflet").Map | undefined;

    async function renderMap() {
      const leaflet = await import("leaflet");
      const { HeatLayer } = await import("leaflet.heat");

      if (disposed || !mapElementRef.current) {
        return;
      }

      const validPoints = points.filter(
        (point) =>
          Number.isFinite(point.latitude) && Number.isFinite(point.longitude),
      );

      if (validPoints.length === 0) {
        return;
      }

      const coordinates = validPoints.map(
        (point) =>
          [point.latitude as number, point.longitude as number] as [
            number,
            number,
          ],
      );

      map = leaflet.map(mapElementRef.current, {
        zoomControl: false,
        attributionControl: true,
      });

      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "© OpenStreetMap contributors",
          maxZoom: 19,
        })
        .addTo(map);

      map.fitBounds(leaflet.latLngBounds(coordinates), {
        padding: [42, 42],
        maxZoom: 15,
      });

      const heatLayer = new HeatLayer(
        coordinates.map(([latitude, longitude]) => [latitude, longitude, 1]),
        {
          radius: 30,
          blur: 24,
          max: 20,
          minOpacity: 0.35,
          maxZoom: 16,
          gradient: {
            0.15: "#2563eb",
            0.35: "#06b6d4",
            0.55: "#22c55e",
            0.75: "#facc15",
            0.9: "#f97316",
            1: "#ef1d0f",
          },
        },
      );
      map.addLayer(heatLayer as unknown as import("leaflet").Layer);

      validPoints.forEach((point) => {
        leaflet
          .circleMarker([point.latitude as number, point.longitude as number], {
            radius: 4,
            color: "#581c87",
            weight: 2,
            fillColor: "#fde047",
            fillOpacity: 0.95,
          })
          .addTo(map as import("leaflet").Map);
      });
    }

    renderMap();

    return () => {
      disposed = true;
      map?.remove();
    };
  }, [points]);

  return <div ref={mapElementRef} className="h-[31rem] w-full" />;
}
