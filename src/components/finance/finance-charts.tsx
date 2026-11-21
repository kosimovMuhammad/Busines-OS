"use client";

import { useLocale, useTranslations } from "next-intl";
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Banknote } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { ExpenseSummary, InvoiceSummary } from "@/types/api";
import { OTHER_COLOR, cardClass, categoryColor, pillTriggerClass, useMoney } from "./finance-ui";

const MONTH_OPTIONS = [3, 6, 12];

/** Paid money per month: one series, so a title and no legend; crosshair + tooltip on hover. */
export function RevenueChart({
  summary,
  loading,
  months,
  onMonthsChange,
}: {
  summary?: InvoiceSummary;
  loading: boolean;
  months: number;
  onMonthsChange: (m: number) => void;
}) {
  const t = useTranslations("pages.finance.revenue");
  const locale = useLocale();
  const money = useMoney(locale);
  const currency = summary?.currency ?? "TJS";
  const monthShort = new Intl.DateTimeFormat(locale, { month: "short" });
  const monthLong = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" });
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });

  const points = (summary?.byMonth ?? []).map((m) => {
    const d = new Date(m.month);
    return { label: monthShort.format(d).replace(".", ""), full: monthLong.format(d), paid: m.paid };
  });
  const total = points.reduce((s, p) => s + p.paid, 0);

  return (
    <section className={cn(cardClass, "flex min-h-[23rem] flex-col p-6")}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-text-primary">{t("title")}</h2>
          <p className="mt-1 text-xs text-text-secondary">{t("subtitle", { total: `${money(total)} ${currency}` })}</p>
        </div>
        <Select value={String(months)} onValueChange={(v) => v && onMonthsChange(Number(v))}>
          <SelectTrigger className={pillTriggerClass} aria-label={t("range")}>
            <SelectValue>{(v: string) => t("months", { count: Number(v) })}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            {MONTH_OPTIONS.map((m) => (
              <SelectItem key={m} value={String(m)}>
                {t("months", { count: m })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-5 min-h-60 flex-1">
        {loading ? (
          <Skeleton className="h-full w-full" />
        ) : (
          <ResponsiveContainer width="100%" height="100%" minHeight={240}>
            <AreaChart data={points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="financeRevenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.14} />
                  <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border-subtle)" strokeDasharray="3 5" />
              <YAxis
                width={52}
                tickLine={false}
                axisLine={false}
                tickCount={5}
                tickFormatter={(v: number) => compact.format(v)}
                tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
              />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={10} tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} />
              <Tooltip
                cursor={{ stroke: "var(--text-tertiary)", strokeWidth: 1 }}
                content={({ active, payload }) => {
                  const p = active ? (payload?.[0]?.payload as (typeof points)[number] | undefined) : undefined;
                  if (!p) return null;
                  return (
                    <div className="rounded-xl bg-surface px-3 py-2 shadow-[0_6px_20px_rgba(60,30,20,0.12)] ring-1 ring-border-subtle">
                      <p className="text-xs text-text-secondary first-letter:uppercase">{p.full}</p>
                      <p className="mt-0.5 text-sm font-semibold text-text-primary tabular-nums">
                        {money(p.paid)} {currency}
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey="paid"
                stroke="var(--accent-primary)"
                strokeWidth={2}
                fill="url(#financeRevenueFill)"
                dot={false}
                activeDot={{ r: 5, fill: "var(--accent-primary)", stroke: "var(--surface)", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

const MAX_SLICES = 5;

/** This month's spending by category: a donut with the total inside and a legend that doubles as the table. */
export function ExpensesDonut({ summary, loading }: { summary?: ExpenseSummary; loading: boolean }) {
  const t = useTranslations("pages.finance.expenseChart");
  const locale = useLocale();
  const money = useMoney(locale);
  const all = summary?.categories ?? [];

  const rows = summary?.byCategory ?? [];
  const named = rows.filter((r) => all.indexOf(r.category) > -1 && all.indexOf(r.category) < MAX_SLICES);
  const rest = rows.filter((r) => !named.includes(r));
  const slices = [
    ...named.map((r) => ({ name: r.category, value: r.amount, color: categoryColor(r.category, all) })),
    ...(rest.length ? [{ name: t("other"), value: rest.reduce((s, r) => s + r.amount, 0), color: OTHER_COLOR }] : []),
  ];

  return (
    <section className={cn(cardClass, "flex min-h-[23rem] flex-col p-6")}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-text-primary">{t("title")}</h2>
          <p className="mt-1 text-xs text-text-secondary">{t("subtitle", { currency: summary?.currency ?? "TJS" })}</p>
        </div>
        <Banknote className="size-4 text-text-tertiary" aria-hidden />
      </div>

      {loading ? (
        <Skeleton className="mx-auto mt-6 size-40 rounded-full" />
      ) : slices.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-sm text-text-tertiary">{t("empty")}</p>
      ) : (
        <>
          <div className="relative mx-auto mt-4 size-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={slices}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="74%"
                  outerRadius="100%"
                  startAngle={90}
                  endAngle={-270}
                  stroke="var(--surface)"
                  strokeWidth={2}
                  cornerRadius={4}
                  isAnimationActive={false}
                >
                  {slices.map((s) => (
                    <Cell key={s.name} fill={s.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    const p = active ? payload?.[0] : undefined;
                    if (!p) return null;
                    return (
                      <div className="rounded-xl bg-surface px-3 py-2 text-xs shadow-[0_6px_20px_rgba(60,30,20,0.12)] ring-1 ring-border-subtle">
                        <p className="text-text-secondary">{String(p.name)}</p>
                        <p className="font-semibold text-text-primary tabular-nums">{money(Number(p.value))}</p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] text-text-secondary">{t("total")}</span>
              <span className="text-lg font-semibold text-text-primary tabular-nums">{money(summary?.total ?? 0)}</span>
              <span className="text-[10px] text-text-tertiary">{summary?.currency}</span>
            </div>
          </div>

          <ul className="mt-auto space-y-2 pt-6 text-xs">
            {slices.map((s) => (
              <li key={s.name} className="flex items-center gap-2">
                <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-text-secondary">{s.name}</span>
                <span className="text-text-primary tabular-nums">{money(s.value)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
