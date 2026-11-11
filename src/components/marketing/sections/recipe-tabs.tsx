"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Accessible tabs (WAI-ARIA tabs pattern, manual activation by click/Enter, arrows
 * move focus). Panels are rendered on the server and passed in; without JavaScript
 * the first one is shown.
 */
export function RecipeTabs({
  label,
  tabs,
  panels,
  className,
}: {
  label: string;
  tabs: { title: string; meta: string }[];
  panels: ReactNode[];
  className?: string;
}) {
  const [active, setActive] = useState(0);
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const last = tabs.length - 1;
    const next =
      e.key === "ArrowDown" || e.key === "ArrowRight" ? (i === last ? 0 : i + 1)
      : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (i === 0 ? last : i - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    refs.current[next]?.focus();
  }

  return (
    <div className={cn("grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14", className)}>
      <div role="tablist" aria-label={label} aria-orientation="vertical" className="flex flex-col">
        {tabs.map((tab, i) => {
          const selected = i === active;
          return (
            <button
              key={tab.title}
              ref={(el) => {
                refs.current[i] = el;
              }}
              id={`${base}-tab-${i}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${base}-panel-${i}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(i)}
              onKeyDown={(e) => onKey(e, i)}
              className={cn(
                "group relative flex flex-col gap-1 border-t border-mk-border py-4 pl-5 text-left transition-colors",
                selected ? "text-mk-text" : "text-mk-muted hover:text-mk-text",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "absolute left-0 top-4 h-[calc(100%-2rem)] w-px transition-colors",
                  selected ? "bg-mk-accent" : "bg-mk-border-strong",
                )}
              />
              <span className="mk-ledger text-xs text-mk-accent-text">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-[15px] font-medium">{tab.title}</span>
              <span className="text-sm text-mk-muted">{tab.meta}</span>
            </button>
          );
        })}
      </div>
      {panels.map((panel, i) => (
        <div
          key={i}
          id={`${base}-panel-${i}`}
          role="tabpanel"
          aria-labelledby={`${base}-tab-${i}`}
          hidden={i !== active}
          tabIndex={0}
          className="rounded-2xl"
        >
          {panel}
        </div>
      ))}
    </div>
  );
}
