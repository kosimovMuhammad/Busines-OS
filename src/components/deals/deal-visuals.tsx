"use client";

import { cn, initials } from "@/lib/utils";
import type { Contact, Deal, PipelineStage } from "@/types/api";

/** Short reference shown on cards and rows ("D-4F2A"), derived from the id - cosmetic, not stored. */
export function dealCode(id: string) {
  return `D-${id.replace(/-/g, "").slice(0, 4).toUpperCase()}`;
}

/** The buyer as people know it: the contact's company, else the person. */
export function clientOf(contact: Pick<Contact, "firstName" | "lastName" | "companyName"> | undefined) {
  if (!contact) return null;
  const person = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  return { name: contact.companyName?.trim() || person, person };
}

export function isOverdue(deal: Pick<Deal, "expectedCloseDate" | "stageType">, now = Date.now()) {
  if (!deal.expectedCloseDate || (deal.stageType && deal.stageType !== "Open")) return false;
  const d = new Date(deal.expectedCloseDate);
  d.setHours(23, 59, 59, 999);
  return d.getTime() < now;
}

/** A small round badge with someone's (or some company's) initials. */
export function Initials({ name, className, tone = "accent" }: { name: string; className?: string; tone?: "accent" | "soft" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold uppercase",
        tone === "accent" ? "bg-accent-primary/10 text-accent-text" : "bg-surface-elevated text-text-secondary",
        className ?? "size-6 text-[10px]"
      )}
    >
      {initials(name).slice(0, 2)}
    </span>
  );
}

/** Probability as a thin warm bar plus the number. */
export function ProbabilityBar({ value, className }: { value: number | null; className?: string }) {
  const v = Math.max(0, Math.min(100, value ?? 0));
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-accent-primary/10">
        <span className="block h-full rounded-full bg-accent-primary" style={{ width: `${v}%` }} />
      </span>
      <span className="w-9 shrink-0 text-right text-xs text-text-secondary tabular-nums">{v}%</span>
    </div>
  );
}

/** A stage name as a soft pill tinted with the stage colour. */
export function StagePill({ name, color }: { name: string; color?: string | null }) {
  const c = color ?? "#94a3b8";
  return (
    <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium" style={{ backgroundColor: `${c}22`, color: c }}>
      {name}
    </span>
  );
}

// ---- headline numbers ----

export type DealKpi = { value: number; trend: number | null; series: number[] };
export type DealKpis = { openCount: number; open: DealKpi; weighted: DealKpi; wonThisMonth: DealKpi; count: DealKpi };

const WEEK = 7 * 86_400_000;

/**
 * The four cards above the board, from the deals of the pipeline:
 *  open    - value of the deals still open; weighted - the same times their probability;
 *  won     - value won this calendar month (a deal on a won stage, last changed this month);
 *  count   - all deals of the pipeline.
 * The sparkline is the last eight weeks of what came in (new deals' value, weighted value, wins, new deals),
 * and the trend compares this month with the last one on that same basis (null when last month had none).
 */
export function dealKpis(deals: Deal[], stages: Pick<PipelineStage, "id" | "type">[], now = new Date()): DealKpis {
  const typeOf = new Map(stages.map((s) => [s.id, s.type]));
  const type = (d: Deal) => (d.stageId ? typeOf.get(d.stageId) : undefined) ?? d.stageType ?? "Open";
  const open = deals.filter((d) => type(d) === "Open");
  const won = deals.filter((d) => type(d) === "Won");
  const weight = (d: Deal) => (d.value * (d.probability ?? 0)) / 100;

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const at = (iso: string) => new Date(iso).getTime();
  const inMonth = (iso: string) => at(iso) >= monthStart;
  const inPrev = (iso: string) => at(iso) >= prevStart && at(iso) < monthStart;
  const trend = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 1000) / 10 : null);

  const weeks = (pick: (d: Deal) => string, amount: (d: Deal) => number, list: Deal[]) => {
    const end = now.getTime();
    return Array.from({ length: 8 }, (_, i) => {
      const from = end - (8 - i) * WEEK;
      const to = from + WEEK;
      return list.filter((d) => at(pick(d)) >= from && at(pick(d)) < to).reduce((s, d) => s + amount(d), 0);
    });
  };
  const sum = (list: Deal[], f: (d: Deal) => number) => list.reduce((s, d) => s + f(d), 0);
  const created = (d: Deal) => d.createdAt;
  const changed = (d: Deal) => d.updatedAt;

  return {
    openCount: open.length,
    open: {
      value: sum(open, (d) => d.value),
      trend: trend(sum(deals.filter((d) => inMonth(d.createdAt)), (d) => d.value), sum(deals.filter((d) => inPrev(d.createdAt)), (d) => d.value)),
      series: weeks(created, (d) => d.value, deals),
    },
    weighted: {
      value: Math.round(sum(open, weight)),
      trend: trend(sum(deals.filter((d) => inMonth(d.createdAt)), weight), sum(deals.filter((d) => inPrev(d.createdAt)), weight)),
      series: weeks(created, weight, deals),
    },
    wonThisMonth: {
      value: sum(won.filter((d) => inMonth(d.updatedAt)), (d) => d.value),
      trend: trend(sum(won.filter((d) => inMonth(d.updatedAt)), (d) => d.value), sum(won.filter((d) => inPrev(d.updatedAt)), (d) => d.value)),
      series: weeks(changed, (d) => d.value, won),
    },
    count: {
      value: deals.length,
      trend: trend(deals.filter((d) => inMonth(d.createdAt)).length, deals.filter((d) => inPrev(d.createdAt)).length),
      series: weeks(created, () => 1, deals),
    },
  };
}

/** A tiny line chart; flat when there is nothing to draw. */
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const w = 120;
  const h = 34;
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * w},${h - 3 - ((v - min) / span) * (h - 6)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-9 w-28", className)} aria-hidden preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="var(--accent-primary)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
