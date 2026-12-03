"use client";

import { Cancel01Icon, Refresh01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import RadarMarkdownRenderer from "@/components/organims/radar/RadarMarkdownRenderer";
import { Button } from "@/components/ui/button";

type Props = {
  task: string | null;
  result: string | null;
  loading: boolean;
  error: string | null;
  expanded: boolean;
  onClose: () => void;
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
  onClose,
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
      <div className="radar-glass-surface relative rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            {loading && (
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-700/80">
                Analisando...
              </p>
            )}
            {task && (
              <p className="mt-1 truncate text-xs text-slate-500">{task}</p>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 rounded-lg bg-red-50/80 text-red-600 hover:bg-red-100 hover:text-red-700"
            onClick={onClose}
            aria-label="Ocultar resultado"
            title="Ocultar resultado"
          >
            <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
          </Button>
        </div>
        <div
          className={`overflow-y-auto pr-1 ${expanded ? "max-h-[calc(100vh-16rem)]" : "max-h-[min(420px,calc(100vh-17rem))]"}`}
        >
          {loading && (
            <div className="flex items-center gap-3 rounded-xl bg-blue-50/70 p-4 text-sm text-slate-600">
              <span className="radar-scan inline-flex size-8 items-center justify-center rounded-full border border-blue-200 bg-white text-blue-600">
                ◌
              </span>
              <span>Consultando os módulos disponíveis.</span>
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
