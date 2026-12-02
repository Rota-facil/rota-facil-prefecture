"use client";

import { Refresh01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import RadarMarkdownRenderer from "@/components/organims/radar/RadarMarkdownRenderer";
import { Button } from "@/components/ui/button";

type Props = {
  task: string | null;
  result: string | null;
  loading: boolean;
  error: string | null;
  expanded: boolean;
  onRetry: () => void;
  centerX: number;
  bottomOffset: number;
  position: "center" | "right";
};

export default function RadarResultPopover({
  task,
  result,
  loading,
  error,
  expanded,
  onRetry,
  centerX,
  bottomOffset,
  position,
}: Props) {
  return (
    <section
      className={`radar-result-popover fixed z-[98] origin-bottom animate-in slide-in-from-bottom-2 fade-in-0 duration-200 ${expanded ? "max-h-[calc(100vh-9rem)]" : "max-h-[min(60vh,560px)]"}`}
      style={{
        left: position === "center" ? centerX : "auto",
        right: position === "right" ? 24 : "auto",
        bottom: bottomOffset,
        width:
          position === "center"
            ? "min(760px, calc(100vw - 32px))"
            : "min(440px, calc(100vw - 32px))",
        transform: position === "center" ? "translateX(-50%)" : "none",
        transition:
          "left 360ms cubic-bezier(0.22, 1, 0.36, 1), right 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      aria-live="polite"
    >
      <div className="relative rounded-2xl border border-slate-200 bg-white/95 p-5 shadow-[0_20px_70px_-25px_rgba(15,53,105,0.32)] backdrop-blur-xl sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            {loading ? (
              <p className="text-sm font-medium text-slate-800">
                Analisando sua solicitação...
              </p>
            ) : (
              <p className="text-sm font-medium text-slate-800">
                Resultado do Radar
              </p>
            )}
            {task && (
              <p className="mt-1 truncate text-xs text-slate-400">{task}</p>
            )}
          </div>
        </div>
        <div
          className={`overflow-y-auto pr-1 ${expanded ? "max-h-[calc(100vh-16rem)]" : "max-h-[min(420px,calc(100vh-17rem))]"}`}
        >
          {loading && (
            <div className="flex items-center gap-3 rounded-xl bg-blue-50/70 p-4 text-sm text-slate-600">
              <span className="radar-scan inline-flex size-8 items-center justify-center rounded-full border border-blue-200 bg-white text-blue-600">
                ◌
              </span>
              <span>O Radar está consultando os módulos disponíveis.</span>
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-100 bg-rose-50/70 p-4">
              <p className="text-sm leading-6 text-rose-800">{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3 border-rose-200 bg-white text-rose-700"
                onClick={onRetry}
              >
                <HugeiconsIcon icon={Refresh01Icon} strokeWidth={2} />
                Tentar novamente
              </Button>
            </div>
          )}
          {result && !loading && !error && (
            <RadarMarkdownRenderer content={result} />
          )}
        </div>
      </div>
    </section>
  );
}
