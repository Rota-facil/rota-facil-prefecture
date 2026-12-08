import { MapPinned } from "lucide-react";
import HeatMapRouteBadge from "@/components/atom/heat-map/HeatMapRouteBadge";
import LeafletHeatMapPreview from "@/components/molecules/heat-map/LeafletHeatMapPreview";
import type { HeatMapPoint } from "@/service/HeatMapService";

interface HeatMapPreviewPanelProps {
  points: HeatMapPoint[];
  routeLabel: string;
}

export default function HeatMapPreviewPanel({
  points,
  routeLabel,
}: HeatMapPreviewPanelProps) {
  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-[0_18px_45px_-28px_rgba(15,23,42,0.45)]">
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
            <MapPinned className="h-5 w-5" />
          </div>
          <div>
            <p className="text-lg font-bold text-slate-950">Mapa gerado</p>
            <p className="text-xs text-slate-500">
              Pré-visualização local com Leaflet
            </p>
          </div>
        </div>
      </div>

      <div className="p-5">
        {points.length > 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-slate-950 p-3">
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <HeatMapRouteBadge label={routeLabel} />
              <span className="text-xs font-medium text-slate-300">
                Não salvo
              </span>
            </div>
            <div className="overflow-hidden rounded-xl bg-slate-900">
              <LeafletHeatMapPreview points={points} />
            </div>
          </div>
        ) : (
          <div className="flex min-h-96 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 text-center">
            <p className="mt-4 text-sm font-bold text-slate-700">
              Selecione uma rota para visualizar o mapa
            </p>
            <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">
              Esta prévia não envia nem salva dados no backend.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
