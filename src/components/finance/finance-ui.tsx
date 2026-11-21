"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const CURRENCIES = ["TJS", "USD", "EUR", "RUB"];
export const BASE_CURRENCY = "TJS";

/** Inputs of the finance dialogs: one height and shape, like the deal dialog. */
export const inputClass =
  "h-11 w-full rounded-xl border border-border-subtle bg-surface px-4 text-sm text-text-primary placeholder:text-text-tertiary focus:border-[#c8a165] focus:ring-2 focus:ring-[#c8a165]/30 focus:outline-none";
export const triggerClass = "h-11 w-full rounded-xl border-border-subtle bg-surface px-4";
export const labelClass = "text-sm font-medium text-text-primary";
/** Filter controls above a table: small pills. */
export const pillTriggerClass = "h-9 w-auto gap-1.5 rounded-full border-border-subtle bg-surface px-3.5 text-xs shadow-[0_1px_2px_rgba(60,30,20,0.05)]";
export const cardClass = "rounded-2xl bg-surface shadow-[0_1px_2px_rgba(60,30,20,0.06),0_4px_14px_rgba(60,30,20,0.05)] ring-1 ring-border-subtle/60";

/** 94 300,00 - money with two decimals, the currency shown apart. */
export function useMoney(locale: string) {
  const f = new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (v: number) => f.format(Number.isFinite(v) ? v : 0);
}

export const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Expense category colours follow the category (its place among all categories), never its rank this month. */
const CAT_VARS = ["--fin-cat-1", "--fin-cat-2", "--fin-cat-3", "--fin-cat-4", "--fin-cat-5"];
export const OTHER_COLOR = "var(--fin-cat-other)";
export function categoryColor(category: string, allCategories: string[]) {
  const i = allCategories.indexOf(category);
  return i >= 0 && i < CAT_VARS.length ? `var(${CAT_VARS[i]})` : OTHER_COLOR;
}

export function Field({ label, htmlFor, required, children, error }: { label: string; htmlFor?: string; required?: boolean; children: ReactNode; error?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className={labelClass}>
        {label}
        {required && <span className="text-text-secondary"> *</span>}
      </label>
      {children}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** Initials in a soft square, next to a client's name. */
export function Initials({ name, className }: { name: string; className?: string }) {
  const letters =
    name
      .replace(/[«»"'()]/g, "")
      .split(/\s+/)
      .filter((w) => w && !/^(ООО|ИП|ОАО|ЗАО|LLC|JSC)$/i.test(w))
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "·";
  return (
    <span
      aria-hidden
      className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-elevated text-[11px] font-semibold text-text-secondary", className)}
    >
      {letters}
    </span>
  );
}

/** The "1-6 of 24 invoices" line under a table. */
export function RangeLabel({ page, limit, total, children }: { page: number; limit: number; total: number; children: (from: number, to: number) => ReactNode }) {
  if (total === 0) return null;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  return <p className="text-xs text-text-tertiary">{children(from, to)}</p>;
}
