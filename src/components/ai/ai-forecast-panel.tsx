"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Sparkles, TrendingUp } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { useGetAiForecastQuery } from "@/lib/api/ai.api";
import { cn, formatCompactNumber, formatCurrency } from "@/lib/utils";

const PERIODS = ["week", "month", "quarter", "year"] as const;
type Period = (typeof PERIODS)[number];

export function AiForecastPanel() {
  const t = useTranslations("pages.ai.hub.forecast");
  const locale = useLocale();
  const [period, setPeriod] = useState<Period>("month");
  const { data, isFetching, isError, refetch } = useGetAiForecastQuery({ period });

  const money = (v: number) => formatCurrency(v, data?.currency ?? "TJS", locale);
  const chartData = data
    ? [
        ...(data.history ?? []).map((p) => ({ label: p.label, amount: p.amount, forecast: false })),
        { label: t("next"), amount: data.estimatedAmount, forecast: true },
      ]
    : [];

  return (
    <div className="space-y-4">
      <div role="tablist" aria-label={t("period")} className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
        {PERIODS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={period === key}
            onClick={() => setPeriod(key)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm transition-colors",
              period === key ? "bg-accent-primary text-white" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {t(`periods.${key}`)}
          </button>
        ))}
      </div>

      {isError ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
          {t("failed")}
          <button type="button" className="font-medium underline" onClick={() => refetch()}>
            {t("retry")}
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-[1.2fr_1fr]">
            <div className="bg-accent-gradient rounded-2xl p-5 text-white">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Sparkles className="size-4" />
                {t("expected", { period: t(`periods.${period}`).toLowerCase() })}
              </div>
              {isFetching || !data ? (
                <div className="mt-4 space-y-2">
                  <Skeleton className="h-9 w-1/2 bg-white/20" />
                  <Skeleton className="h-4 w-2/3 bg-white/20" />
                </div>
              ) : (
                <>
                  <p className="mt-3 text-3xl font-semibold tracking-tight">{money(data.estimatedAmount)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    {data.changePercent != null && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-white/15 px-2 py-0.5 font-medium">
                        {data.changePercent >= 0 ? (
                          <ArrowUpRight className="size-3.5" />
                        ) : (
                          <ArrowDownRight className="size-3.5" />
                        )}
                        {data.changePercent >= 0 ? "+" : ""}
                        {data.changePercent.toFixed(1)}% {t("vsLast")}
                      </span>
                    )}
                    <span className="rounded-full bg-white/15 px-2 py-0.5 font-medium">
                      {t("confidence")} {Math.round(data.confidencePercent)}%
                    </span>
                  </div>
                  {data.low != null && data.high != null && (
                    <p className="mt-3 text-xs opacity-90">
                      {t("range", { low: money(data.low), high: money(data.high) })}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="rounded-2xl border border-border-subtle bg-surface p-4">
              <p className="mb-2 text-xs font-medium text-text-tertiary uppercase">{t("history")}</p>
              {isFetching || !data ? (
                <Skeleton className="h-44 w-full" />
              ) : (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--border-subtle)" strokeDasharray="4 4" />
                      <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--text-tertiary)", fontSize: 11 }} />
                      <YAxis
                        tickLine={false}
                        axisLine={false}
                        width={44}
                        tick={{ fill: "var(--text-tertiary)", fontSize: 11 }}
                        tickFormatter={(v: number) => formatCompactNumber(v, locale)}
                      />
                      <Tooltip
                        cursor={{ fill: "var(--surface-elevated)" }}
                        formatter={(v) => money(Number(v))}
                        contentStyle={{
                          background: "var(--surface-elevated)",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: 12,
                          fontSize: 12,
                          color: "var(--text-primary)",
                        }}
                      />
                      <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                        {chartData.map((d) => (
                          <Cell
                            key={d.label}
                            fill={d.forecast ? "var(--chart-2)" : "var(--chart-1)"}
                            fillOpacity={d.forecast ? 0.6 : 1}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-text-tertiary uppercase">{t("topExpected")}</p>
            {isFetching || !data ? (
              <Skeleton className="h-24 w-full rounded-2xl" />
            ) : data.topExpectedPayments.length === 0 ? (
              <EmptyState icon={TrendingUp} title={t("empty")} />
            ) : (
              <ul className="divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-surface">
                {data.topExpectedPayments.map((payment) => (
                  <li key={payment.contactId}>
                    <Link
                      href={`/contacts/${payment.contactId}`}
                      className="flex items-center justify-between px-4 py-2.5 text-sm transition-colors hover:bg-surface-elevated"
                    >
                      <span className="text-text-primary">{payment.contactName}</span>
                      <span className="font-medium text-text-secondary tabular-nums">{money(payment.amount)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
