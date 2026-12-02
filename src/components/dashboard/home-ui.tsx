"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Download, EyeOff, MoreHorizontal } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { groupNumber } from "@/components/ai/ai-ui";
import { intlLocale } from "@/lib/chat/format";

// Building blocks of the home dashboard: cards, money in the ledger font, change chips, sparklines, CSV export.

export const WIDGETS = ["revenue", "forecast", "funnel", "meetings", "tasks", "finance", "activity"] as const;
export type WidgetId = (typeof WIDGETS)[number];

export function formatMoney(value: number, currency: string, locale: string) {
  return `${groupNumber(Math.round(value), locale)} ${currency}`;
}

export function Money({
  value,
  currency,
  locale,
  className,
}: {
  value: number;
  currency: string;
  locale: string;
  className?: string;
}) {
  return <span className={cn("tabular-nums", className)}>{formatMoney(value, currency, locale)}</span>;
}

export function percentText(value: number, locale: string) {
  return `${new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 }).format(Math.abs(value))}%`;
}

/** ▲ 12,4% (green) / ▼ 3,1% (red). `goodWhenDown` flips the colours for "overdue"-like numbers. */
export function DeltaChip({ value, locale, goodWhenDown }: { value: number | null; locale: string; goodWhenDown?: boolean }) {
  if (value === null) return null;
  const up = value >= 0;
  const good = goodWhenDown ? !up : up;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs",
        good ? "bg-[var(--dash-money-soft)] text-text-primary" : "bg-[var(--dash-red-soft)] text-dash-red"
      )}
    >
      {up ? "▲" : "▼"} {percentText(value, locale)}
    </span>
  );
}

/** ↗ 12,4% without a background (chart headers). */
export function DeltaInline({ value, locale }: { value: number | null; locale: string }) {
  if (value === null) return null;
  return (
    <span className={cn("text-sm", value >= 0 ? "text-text-primary" : "text-dash-red")}>
      {value >= 0 ? "↗" : "↘"} {percentText(value, locale)}
    </span>
  );
}

export function Sparkline({ values, color, className }: { values: number[]; color: string; className?: string }) {
  const w = 104;
  const h = 34;
  if (values.length < 2) return <svg className={className} width={w} height={h} aria-hidden />;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values
    .map((v, i) => `${((i / (values.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`)
    .join(" ");
  return (
    <svg className={className} width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function WidgetCard({
  title,
  subtitle,
  badge,
  menu,
  className,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  badge?: ReactNode;
  menu?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("flex flex-col rounded-[10px] border border-border-subtle bg-surface p-4", className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-text-primary">
            {title}
            {badge}
          </h2>
          {subtitle && <p className="mt-1 text-[13px] text-text-secondary">{subtitle}</p>}
        </div>
        {menu}
      </header>
      {children}
    </section>
  );
}

export function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex size-6 items-center justify-center rounded-full bg-[var(--dash-red-soft)] text-xs text-dash-red">
      {count}
    </span>
  );
}

/** "…" menu of every widget: open the full report, export CSV, hide the widget. */
export function WidgetMenu({ href, onExport, onHide }: { href: string; onExport: () => void; onHide: () => void }) {
  const t = useTranslations("pages.dashboard.home.menu");
  const router = useRouter();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("label")}
        className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
      >
        <MoreHorizontal className="size-5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-44">
        <DropdownMenuItem onClick={() => router.push(href)}>
          <ArrowUpRight className="size-4" />
          {t("report")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onExport}>
          <Download className="size-4" />
          {t("export")}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={onHide}>
          <EyeOff className="size-4" />
          {t("hide")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function downloadCsv(fileName: string, rows: (string | number | null | undefined)[][]) {
  const escape = (v: string | number | null | undefined) => {
    const text = v === null || v === undefined ? "" : String(v);
    return /[",;\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  // BOM so Excel opens Cyrillic correctly.
  const csv = "﻿" + rows.map((r) => r.map(escape).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function Initials({ name }: { name: string }) {
  const letters = name
    .split(/\s+/)
    .map((w) => w.match(/[\p{L}\p{N}]/u)?.[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border-subtle text-[10px] text-text-secondary">
      {letters || "?"}
    </span>
  );
}

export function relativeTime(iso: string, now: number, locale: string) {
  const diff = (new Date(iso).getTime() - now) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: "auto", style: "short" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(Math.round(diff), "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}
