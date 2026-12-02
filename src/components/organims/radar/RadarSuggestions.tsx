"use client";

type Suggestion = { label: string; value: string };

const suggestions: Suggestion[] = [
  { label: "Analisar viagens de hoje", value: "Analise as viagens de hoje." },
  {
    label: "Consultar instituições",
    value: "Consulte as instituições cadastradas.",
  },
  {
    label: "Verificar possíveis atrasos",
    value: "Identifique possíveis atrasos nas viagens.",
  },
];

export default function RadarSuggestions({
  onSelect,
  centerX,
  bottomOffset,
  position,
}: {
  onSelect: (value: string) => void;
  centerX: number;
  bottomOffset: number;
  position: "center" | "right";
}) {
  return (
    <div
      className="radar-suggestions fixed z-[99] w-[min(450px,calc(100vw-2rem))] animate-in slide-in-from-bottom-2 fade-in-0 duration-200"
      style={{
        left: position === "center" ? centerX : "auto",
        right: position === "right" ? 24 : "auto",
        bottom: bottomOffset,
        transform: position === "center" ? "translateX(-50%)" : "none",
        transition:
          "left 360ms cubic-bezier(0.22, 1, 0.36, 1), right 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <div className="rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-[0_16px_45px_-22px_rgba(15,53,105,0.35)] backdrop-blur-xl">
        {suggestions.map((suggestion) => (
          <button
            key={suggestion.label}
            type="button"
            onClick={() => onSelect(suggestion.value)}
            className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-blue-50/70"
          >
            <span className="text-sm text-blue-600 transition-transform group-hover:translate-x-0.5">
              ✧
            </span>
            <span className="flex-1 text-xs font-medium text-slate-700 group-hover:text-blue-900">
              {suggestion.label}
            </span>
            <span className="text-xs text-slate-300 transition-colors group-hover:text-blue-500">
              ↗
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
