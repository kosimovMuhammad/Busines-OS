"use client";

import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, CalendarClock, CircleDashed, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Deal, NextStepState } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

/** The board's three warning filters; "planned" deals are fine and need no attention. */
export const STEP_FILTERS = ["none", "overdue", "today"] as const;
export type StepFilter = (typeof STEP_FILTERS)[number];

export function countNextSteps(deals: Deal[]): Record<StepFilter, number> {
  const counts = { none: 0, overdue: 0, today: 0 };
  for (const d of deals) {
    if (d.nextStepState === "none" || d.nextStepState === "overdue" || d.nextStepState === "today") counts[d.nextStepState]++;
  }
  return counts;
}

const TONE: Record<NextStepState, string> = {
  none: "text-warning",
  overdue: "text-danger",
  today: "text-accent-text",
  planned: "text-text-tertiary",
  closed: "text-text-tertiary",
};

function useDue() {
  const locale = useLocale();
  const t = useTranslations("pages.deals.nextStep");
  return (iso: string | null | undefined) => {
    if (!iso) return t("noDate");
    const d = new Date(iso);
    const day = new Date(d);
    day.setHours(0, 0, 0, 0);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000);
    const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit" }).format(d);
    if (diff === 0) return t("todayAt", { time });
    if (diff === 1) return t("tomorrowAt", { time });
    if (diff < 0) return t("daysAgo", { count: -diff });
    return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(d);
  };
}

/** One line on a board card: what happens next with this deal, or a warning that nothing is planned. */
export function NextStepLine({ deal, className }: { deal: Deal; className?: string }) {
  const t = useTranslations("pages.deals.nextStep");
  const due = useDue();
  const state = deal.nextStepState;
  if (!state || state === "closed") return null;

  if (state === "none") {
    return (
      <p className={cn("flex items-center gap-1.5 text-[11px] font-medium", TONE.none, className)}>
        <CircleDashed className="size-3.5 shrink-0" />
        {t("none")}
      </p>
    );
  }

  const Icon = state === "overdue" ? AlertCircle : state === "today" ? Clock : CalendarClock;
  return (
    <p className={cn("flex min-w-0 items-center gap-1.5 text-[11px]", TONE[state], className)} title={deal.nextStep?.title}>
      <Icon className="size-3.5 shrink-0" />
      <span className="truncate">{deal.nextStep?.title}</span>
      <span className="shrink-0 opacity-80">· {due(deal.nextStep?.dueDate)}</span>
    </p>
  );
}

/** Counters above the board; each one filters the board to the deals that need attention. */
export function NextStepCounters({
  counts,
  value,
  onChange,
}: {
  counts: Record<StepFilter, number>;
  value: StepFilter | "";
  onChange: (v: StepFilter | "") => void;
}) {
  const t = useTranslations("pages.deals.nextStep.filters");
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("label")}>
      {STEP_FILTERS.map((k) => {
        const active = value === k;
        return (
          <button
            key={k}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(active ? "" : k)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
              active ? "border-text-primary/40 bg-surface-elevated text-text-primary" : "border-border-subtle text-text-secondary hover:text-text-primary"
            )}
          >
            {t(k)}
            <span className={cn("tabular-nums font-semibold", counts[k] > 0 ? TONE[k] : "text-text-tertiary")}>{counts[k]}</span>
          </button>
        );
      })}
    </div>
  );
}

export function useNextStepDue() {
  return useDue();
}
