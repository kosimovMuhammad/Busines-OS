"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { X } from "lucide-react";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { cn } from "@/lib/utils";
import { AiAssistantPanel } from "./ai-assistant-panel";

// Open / closed state of the right-hand AI dock, shared by the top-bar toggle and the dock (per tab).
let open = false;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function setAiDockOpen(value: boolean) {
  open = value;
  listeners.forEach((l) => l());
}
export function useAiDockOpen(): [boolean, (v: boolean) => void] {
  return [useSyncExternalStore(subscribe, () => open, () => false), setAiDockOpen];
}

/** Small 4-point mark for the AI toggle (one quiet glyph, not sparkles everywhere). */
export function AiGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={cn("size-4", className)} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M8 1.8 9.4 6.6 14.2 8 9.4 9.4 8 14.2 6.6 9.4 1.8 8 6.6 6.6Z" />
    </svg>
  );
}

/** Top-bar button that opens / closes the dock (hidden when the company has no AI). */
export function AiDockToggle() {
  const t = useTranslations("pages.ai.hub.assistant");
  const enabled = useAiFeatureEnabled();
  const [isOpen, setOpen] = useAiDockOpen();
  if (!enabled) return null;
  return (
    <button
      type="button"
      onClick={() => setOpen(!isOpen)}
      aria-pressed={isOpen}
      aria-label={t("open")}
      title={t("open")}
      className={cn(
        "flex size-8 items-center justify-center rounded-md transition-colors",
        isOpen ? "bg-selected text-selected-ink" : "text-text-secondary hover:bg-fill hover:text-text-primary"
      )}
    >
      <AiGlyph />
    </button>
  );
}

/** Design S3: a 400px column docked on the right, under the top bar, next to the current page. */
export function AiDock() {
  const t = useTranslations("pages.ai.hub.assistant");
  const enabled = useAiFeatureEnabled();
  const [isOpen, setOpen] = useAiDockOpen();
  if (!enabled || !isOpen) return null;
  return (
    <aside className="sticky top-[52px] flex h-[calc(100vh-52px)] w-full shrink-0 flex-col border-l border-border-subtle bg-surface max-lg:fixed max-lg:right-0 max-lg:z-30 max-lg:shadow-lg sm:w-[400px]">
      <div className="flex h-11 items-center justify-between border-b border-border-subtle px-3">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-text-primary">
          <AiGlyph className="text-accent-text" />
          {t("title")}
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("close")}
          className="flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1">
        <AiAssistantPanel docked />
      </div>
    </aside>
  );
}
