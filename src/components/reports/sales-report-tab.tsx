"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import { useGetEmployeePerformanceReportQuery, useGetRevenueReportQuery, useGetSalesReportQuery } from "@/lib/api/reports.api";
import { useReportExport } from "@/lib/hooks/useReportExport";
import { intlLocale } from "@/lib/chat/format";
import { ReportToolbar } from "./report-toolbar";
import type { DealStage } from "@/types/enums";

const CURRENCY = "TJS";

function Cell({ label, value, hint, danger }: { label: string; value: ReactNode; hint?: ReactNode; danger?: boolean }) {
  return (
    <div className="min-w-0 bg-surface p-4">
      <p className="truncate text-[12px] text-text-secondary">{label}</p>
      <p className={cn("mt-1 truncate text-[18px] leading-6 font-semibold tabular-nums", danger ? "text-danger" : "text-text-primary")}>{value}</p>
      {hint && <p className="mt-0.5 truncate text-[12px] text-text-tertiary">{hint}</p>}
    </div>
  );
}

function Card({ title, aside, children, className }: { title: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-[10px] border border-border-subtle bg-surface", className)}>
      <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
        <h3 className="text-[13px] font-semibold text-text-primary">{title}</h3>
        {aside}
      </header>
      {children}
    </section>
  );
}

/**
 * Design B7a, "Sales": won / value / average / cycle / lost in one strip, revenue by week and the stages
 * side by side, then the managers table.
 */
export function SalesReportTab() {
  const t = useTranslations("pages.reports.sales");
  const tStage = useTranslations("enums.dealStage");
  const locale = useLocale();
  const exportReport = useReportExport();

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const range = { from: from || undefined, to: to || undefined };
  const { data, isLoading } = useGetSalesReportQuery(range);
  const { data: revenue } = useGetRevenueReportQuery({ ...range, groupBy: "week" });
  const { data: people } = useGetEmployeePerformanceReportQuery(range);

  const money = (v: number) => formatCurrency(v, CURRENCY, locale);
  const num = (v: number, d = 1) => new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: d }).format(v);
  const compact = (v: number) => new Intl.NumberFormat(intlLocale(locale), { notation: "compact", maximumFractionDigits: 0 }).format(v);

  const cycles = (people ?? []).filter((p) => p.avgDealCycleDays != null && p.dealsWonCount > 0);
  const wonForCycle = cycles.reduce((n, p) => n + p.dealsWonCount, 0);
  const cycle = wonForCycle > 0 ? cycles.reduce((n, p) => n + (p.avgDealCycleDays ?? 0) * p.dealsWonCount, 0) / wonForCycle : null;
  const dayMonth = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" });
  // "2026-11-02" → "2 нояб." (the week start)
  const weeks = (revenue?.byPeriod ?? []).slice(-8).map((w) => ({
    ...w,
    periodLabel: /^\d{4}-\d{2}-\d{2}/.test(w.periodLabel) ? dayMonth.format(new Date(w.periodLabel.slice(0, 10) + "T00:00:00")) : w.periodLabel,
  }));
  const stages = (data?.byStage ?? []).filter((s) => s.count > 0);
  const maxStage = Math.max(1, ...stages.map((s) => s.count));
  const managers = [...(people ?? [])].sort((a, b) => b.dealsWonValue - a.dealsWonValue);

  return (
    <div className="space-y-4">
      <ReportToolbar from={from} to={to} onFromChange={setFrom} onToChange={setTo} onExport={() => exportReport("sales", { from, to })} />

      {isLoading || !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle md:grid-cols-3 xl:grid-cols-5">
            <Cell label={t("won")} value={t("dealsCount", { count: data.wonCount })} hint={t("ofTotal", { total: data.totalDeals })} />
            <Cell label={t("wonValue")} value={money(data.wonValue)} />
            <Cell label={t("average")} value={money(data.wonCount > 0 ? data.wonValue / data.wonCount : data.averageDealValue)} />
            <Cell label={t("cycle")} value={cycle == null ? "—" : t("days", { count: Math.round(cycle) })} />
            <Cell
              label={t("lost")}
              value={String(data.lostCount)}
              hint={data.winRatePercent == null ? undefined : t("winRateHint", { value: num(data.winRatePercent, 0) })}
              danger={data.lostCount > 0 && data.lostCount > data.wonCount}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card title={t("byWeek", { currency: CURRENCY })}>
              <div className="h-56 px-2 pb-3">
                {weeks.length === 0 ? (
                  <p className="px-2 pt-10 text-center text-[13px] text-text-tertiary">{t("noData")}</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={weeks} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid vertical={false} stroke="var(--border-soft)" />
                      <XAxis dataKey="periodLabel" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} />
                      <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={compact} tick={{ fontSize: 11, fill: "var(--text-tertiary)" }} />
                      <Tooltip
                        cursor={{ fill: "var(--fill)" }}
                        formatter={(v) => money(Number(v))}
                        contentStyle={{ background: "var(--surface)", border: "1px solid var(--border-subtle)", borderRadius: 8, fontSize: 12 }}
                      />
                      <Bar dataKey="revenue" fill="var(--accent-primary)" radius={[3, 3, 0, 0]} maxBarSize={56}>
                        <LabelList dataKey="revenue" position="top" formatter={(v) => compact(Number(v))} style={{ fontSize: 11, fontWeight: 600, fill: "var(--text-primary)" }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </div>
            </Card>

            <Card title={t("byStage")} aside={<span className="text-[12px] text-text-tertiary tabular-nums">{data.totalDeals}</span>}>
              <ul className="space-y-2.5 px-4 pb-4">
                {stages.map((s) => (
                  <li key={s.stage} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_2rem] items-center gap-3 text-[13px]">
                    <span className="truncate text-text-primary">{tStage(s.stage as DealStage)}</span>
                    <span className="h-2 overflow-hidden rounded-full bg-fill">
                      <span
                        className={cn("block h-full rounded-full", s.stage === "Won" ? "bg-success" : s.stage === "Lost" ? "bg-fill-2" : "bg-acc-300")}
                        style={{ width: `${(s.count / maxStage) * 100}%` }}
                      />
                    </span>
                    <span className="text-right text-text-secondary tabular-nums">{s.count}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {managers.length > 0 && (
            <Card title={t("byManager")}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-[13px]">
                  <thead>
                    <tr className="border-y border-border-subtle bg-fill/60 text-left text-[12px] text-text-secondary">
                      <th className="px-4 py-2 font-normal">{t("manager")}</th>
                      <th className="px-4 py-2 text-right font-normal">{t("won")}</th>
                      <th className="px-4 py-2 text-right font-normal">{t("wonValue")}</th>
                      <th className="px-4 py-2 font-normal">{t("conversion")}</th>
                      <th className="px-4 py-2 text-right font-normal">{t("overdueTasks")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {managers.map((m) => {
                      const closed = m.dealsWonCount + m.dealsLostCount;
                      const conv = closed > 0 ? (m.dealsWonCount / closed) * 100 : null;
                      return (
                        <tr key={m.userId} className="border-b border-border-soft last:border-0">
                          <td className="px-4 py-2.5 text-text-primary">{m.userName}</td>
                          <td className="px-4 py-2.5 text-right tabular-nums">{m.dealsWonCount}</td>
                          <td className="px-4 py-2.5 text-right font-medium tabular-nums">{money(m.dealsWonValue)}</td>
                          <td className="px-4 py-2.5">
                            <span className="flex items-center gap-2">
                              <span className="w-12 text-text-secondary tabular-nums">{conv == null ? "—" : `${num(conv)} %`}</span>
                              <span className="h-1.5 w-20 overflow-hidden rounded-full bg-fill">
                                <span className="block h-full rounded-full bg-accent-primary" style={{ width: `${conv ?? 0}%` }} />
                              </span>
                            </span>
                          </td>
                          <td className={cn("px-4 py-2.5 text-right tabular-nums", m.tasksOverdue > 0 ? "text-danger" : "text-text-secondary")}>{m.tasksOverdue}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
