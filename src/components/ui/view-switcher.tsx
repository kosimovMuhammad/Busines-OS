"use client";

import { useEffect, type ComponentType } from "react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export type ViewSwitcherOption<T extends string> = {
  value: T;
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  // Single key, also shown in the tooltip.
  shortcut?: string;
};

// Icon-only segmented control used for every "same data, different view" switch.
export function ViewSwitcher<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: ViewSwitcherOption<T>[];
  ariaLabel?: string;
  className?: string;
}) {
  useEffect(() => {
    const keyed = options.filter((o) => o.shortcut);
    if (!keyed.length) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      const hit = keyed.find((o) => o.shortcut!.toLowerCase() === e.key.toLowerCase());
      if (hit) onChange(hit.value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [options, onChange]);

  return (
    <TooltipProvider delay={400}>
      <div
        role="group"
        aria-label={ariaLabel}
        className={cn(
          "inline-flex h-[34px] items-center gap-0.5 rounded-lg border border-(--vs-line) bg-(--vs-track) p-[3px]",
          className
        )}
      >
        {options.map(({ value: v, icon: Icon, label, shortcut }) => {
          const active = v === value;
          return (
            <Tooltip key={v}>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    aria-label={label}
                    aria-pressed={active}
                    onClick={() => onChange(v)}
                    className={cn(
                      "inline-flex size-7 items-center justify-center rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#7b7ff2]",
                      active
                        ? "bg-(--vs-tile) text-(--vs-icon-active)"
                        : "text-(--vs-icon) hover:bg-(--vs-hover) hover:text-(--vs-icon-active)"
                    )}
                  />
                }
              >
                <Icon className="size-4" strokeWidth={1.5} />
              </TooltipTrigger>
              <TooltipContent
                side="top"
                className="rounded-md border border-(--vs-line) bg-(--vs-track) text-(--vs-icon-active) [&>svg]:hidden"
              >
                {label}
                {shortcut && <span className="ml-1.5 text-(--vs-icon)">{shortcut.toUpperCase()}</span>}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
