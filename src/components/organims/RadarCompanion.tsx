"use client";

import { ArrowUp01Icon, Cancel01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import RadarResultPopover from "@/components/organims/radar/RadarResultPopover";
import RadarSuggestions from "@/components/organims/radar/RadarSuggestions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { askRadar } from "@/service/RadarAgentService";

const RESPONSE_ID_KEY = "rota-facil:radar:previous-response-id";
const POSITION_KEY = "rota-facil:radar:position";
type RadarPosition = "center" | "right";

export default function RadarCompanion() {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [previousResponseId, setPreviousResponseId] = useState<string | null>(
    null,
  );
  const [task, setTask] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [position, setPosition] = useState<RadarPosition>("center");
  const [centerX, setCenterX] = useState(0);
  const [barHeight, setBarHeight] = useState(56);
  const shellRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setPreviousResponseId(window.localStorage.getItem(RESPONSE_ID_KEY));
    const savedPosition = window.localStorage.getItem(POSITION_KEY);
    if (savedPosition === "right") setPosition("right");
  }, []);

  function changePosition(nextPosition: RadarPosition) {
    setPosition(nextPosition);
    window.localStorage.setItem(POSITION_KEY, nextPosition);
  }

  function openRadar() {
    const savedPosition = window.localStorage.getItem(POSITION_KEY);
    if (!hasContextualSurface) changePosition("center");
    else if (savedPosition === "right") changePosition("right");
    setOpen(true);
  }

  useEffect(() => {
    const updateContentCenter = () => {
      const content = document.querySelector<HTMLElement>(
        '[data-slot="sidebar-inset"]',
      );
      const bounds = content?.getBoundingClientRect();
      setCenterX(
        bounds ? bounds.left + bounds.width / 2 : window.innerWidth / 2,
      );
    };

    updateContentCenter();
    const content = document.querySelector<HTMLElement>(
      '[data-slot="sidebar-inset"]',
    );
    const observer = content ? new ResizeObserver(updateContentCenter) : null;
    observer?.observe(content as Element);
    window.addEventListener("resize", updateContentCenter);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateContentCenter);
    };
  }, []);

  useEffect(() => {
    if (!open || !shellRef.current) return;
    const observer = new ResizeObserver(([entry]) => {
      setBarHeight(entry.contentRect.height);
    });
    observer.observe(shellRef.current);
    return () => observer.disconnect();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const timeout = window.setTimeout(
      () => document.getElementById("radar-command")?.focus(),
      180,
    );
    return () => window.clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, []);

  async function submit(value = question) {
    const prompt = value.trim();
    if (!prompt || loading) return;
    setQuestion("");
    setTask(prompt);
    setResult(null);
    setError(null);
    setExpanded(false);
    setLoading(true);
    try {
      const response = await askRadar(prompt, previousResponseId);
      setPreviousResponseId(response.id);
      window.localStorage.setItem(RESPONSE_ID_KEY, response.id);
      setResult(response.answer);
    } catch {
      setError(
        "Não consegui concluir essa análise agora. Tente novamente em instantes.",
      );
      toast.error("O Radar não conseguiu concluir a solicitação.");
    } finally {
      setLoading(false);
    }
  }

  const hasContextualSurface = Boolean(task || result || error || loading);
  const contextualBottom = barHeight + 36;

  return (
    <>
      {open && !hasContextualSurface && (
        <RadarSuggestions
          onSelect={(value) => setQuestion(value)}
          centerX={centerX}
          bottomOffset={contextualBottom}
          position={position}
        />
      )}

      {open && hasContextualSurface && (
        <RadarResultPopover
          task={task}
          result={result}
          loading={loading}
          error={error}
          expanded={expanded}
          onRetry={() => void submit(task ?? "")}
          centerX={centerX}
          bottomOffset={contextualBottom}
          position={position}
        />
      )}

      <div
        ref={shellRef}
        className="radar-shell fixed z-[100] origin-bottom-right"
        style={{
          left: open && position === "center" ? centerX : "auto",
          right: open && position === "right" ? 24 : !open ? 24 : "auto",
          bottom: 24,
          width: open
            ? position === "center"
              ? "min(600px, calc(100vw - 32px))"
              : "min(440px, calc(100vw - 32px))"
            : 56,
          height: open ? "auto" : 56,
          transform:
            open && position === "center" ? "translateX(-50%)" : "none",
          transition:
            "left 360ms cubic-bezier(0.22, 1, 0.36, 1), right 360ms cubic-bezier(0.22, 1, 0.36, 1), width 360ms cubic-bezier(0.22, 1, 0.36, 1), transform 360ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          className={`w-full transition-opacity duration-200 ${open ? "opacity-100" : "pointer-events-none absolute inset-0 opacity-0"}`}
          aria-label="Barra de comandos do Radar"
        >
          <div className="flex items-end gap-3 rounded-2xl border border-slate-200 bg-white/95 px-3 py-2.5 shadow-[0_16px_50px_-20px_rgba(15,53,105,0.38)] backdrop-blur-xl transition focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100">
            <div
              className={`relative mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-white p-1 ${loading ? "radar-active" : ""}`}
            >
              <span className="absolute inset-0 rounded-full border border-blue-200" />
              <Image
                src="/radar-icon.png"
                alt="Radar"
                width={38}
                height={38}
                className="relative size-full object-contain"
              />
            </div>
            <Textarea
              id="radar-command"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void submit();
                }
              }}
              placeholder={
                result ? "Continue sua análise..." : "O que vamos fazer hoje?"
              }
              rows={1}
              disabled={loading}
              className="max-h-32 min-h-9 flex-1 resize-none border-0 bg-transparent px-1 py-2 text-sm shadow-none focus-visible:ring-0"
            />
            <Button
              type="submit"
              size="icon"
              disabled={!question.trim() || loading}
              className="size-9 shrink-0 rounded-xl bg-blue-700 hover:bg-blue-800"
              aria-label="Enviar instrução"
            >
              <HugeiconsIcon icon={ArrowUp01Icon} strokeWidth={2} />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 shrink-0 rounded-xl text-slate-400 hover:bg-blue-50 hover:text-blue-700"
              onClick={() =>
                changePosition(position === "center" ? "right" : "center")
              }
              title={
                position === "center"
                  ? "Mover para a lateral"
                  : "Centralizar Radar"
              }
              aria-label={
                position === "center"
                  ? "Mover para a lateral"
                  : "Centralizar Radar"
              }
            >
              <span className="text-base leading-none">
                {position === "center" ? "⇥" : "⇤"}
              </span>
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-9 shrink-0 rounded-xl bg-red-50 text-red-600 hover:bg-red-100 hover:text-red-700"
              onClick={() => setOpen(false)}
              aria-label="Recolher Radar"
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
            </Button>
          </div>
        </form>
        <button
          type="button"
          onClick={openRadar}
          className={`group absolute inset-0 flex size-14 items-center justify-center rounded-full border border-white bg-white p-1.5 shadow-[0_10px_35px_-10px_rgba(5,62,130,0.45)] transition-opacity duration-200 hover:-translate-y-1 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 ${open ? "pointer-events-none opacity-0" : "opacity-100"}`}
          aria-label="Abrir Radar"
        >
          <span className="absolute inset-0 rounded-full border border-blue-200 transition group-hover:border-blue-400" />
          <Image
            src="/radar-icon.png"
            alt="Radar"
            width={56}
            height={56}
            className="relative size-full object-contain transition duration-300 group-hover:rotate-6"
          />
        </button>
      </div>
    </>
  );
}
