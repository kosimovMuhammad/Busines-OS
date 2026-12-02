"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Link } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetAiForecastQuery } from "@/lib/api/ai.api";
import { cn } from "@/lib/utils";
import type { AiForecastResult } from "@/types/api";
import { AiAvatar, AiBigNumber, AiError, AiLabel, AiSegmented, groupNumber } from "./ai-ui";

const PERIODS = ["week", "month", "quarter", "year"] as const;
type Period = (typeof PERIODS)[number];

function ConfidenceRing({ value }: { value: number }) {
  const r = 40;
  const length = 2 * Math.PI * r;
  return (
    <div className="relative size-24 shrink-0">
      <svg viewBox="0 0 100 100" className="size-24 -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" stroke="var(--surface-elevated)" strokeWidth="8" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke="var(--ai-teal)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${(length * Math.min(100, Math.max(0, value))) / 100} ${length}`}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-mono text-base font-bold text-text-primary">
        {Math.round(value)}%
      </span>
    </div>
  );
}

/** History as a solid line, then a dashed forecast segment with the low-high band. */
export function forecastChartData(data: AiForecastResult, nextLabel: string) {
  const history = data.history ?? [];
  const rows: { label: string; actual?: number; forecast?: number; band?: [number, number] }[] = history.map((p) => ({
    label: p.label,
    actual: p.amount,
  }));
  const last = rows[rows.length - 1];
  if (last?.actual != null) {
    last.forecast = last.actual;
    last.band = [last.actual, last.actual];
  }
  rows.push({
    label: nextLabel,
    forecast: data.estimatedAmount,
    band: [data.low ?? data.estimatedAmount, data.high ?? data.estimatedAmount],
  });
  return rows;
}

export function AiForecastPanel() {
  const t = useTranslations("pages.ai.hub.forecast");
  const locale = useLocale();
  const [period, setPeriod] = useState<Period>("month");
  const { data, isFetching, isError, refetch } = useGetAiForecastQuery({ period });
  const money = (v: number) => groupNumber(v, locale);
  const loading = isFetching || !data;
  const maxPayment = Math.max(1, ...(data?.topExpectedPayments ?? []).map((p) => p.amount));

  return (
    <div className="space-y-5">
      <AiSegmented
        label={t("period")}
        value={period}
        onChange={setPeriod}
        options={PERIODS.map((p) => ({ value: p, label: t(`periods.${p}`) }))}
      />

      {isError ? (
        <AiError
          action={
            <button type="button" className="font-medium underline" onClick={() => refetch()}>
              {t("retry")}
            </button>
          }
        >
          {t("failed")}
        </AiError>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_25rem]">
          <div className="ai-gradient-border space-y-4 rounded-[10px] p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <AiLabel>{t("expected", { period: t(`periods.${period}`) })}</AiLabel>
                {loading ? (
                  <Skeleton className="mt-3 h-14 w-64" />
                ) : (
                  <>
                    <div className="mt-2 inline-block border-b border-border-subtle pb-1">
                      <AiBigNumber value={money(data.estimatedAmount)} unit={data.currency} />
                    </div>
                    {data.changePercent != null && (
                      <p className={cn("mt-2 tabular-nums text-[13px]", data.changePercent >= 0 ? "text-ai-teal" : "text-danger")}>
                        {data.changePercent >= 0 ? "+" : ""}
                        {data.changePercent.toFixed(1)}% {t("vsLast")}
                      </p>
                    )}
                    {data.low != null && data.high != null && (
                      <p className="mt-1 text-xs text-text-tertiary">
                        {t("range", { low: money(data.low), high: money(data.high), currency: data.currency })}
                      </p>
                    )}
                  </>
                )}
              </div>
              {!loading && (
                <div className="flex flex-col items-center gap-1">
                  <ConfidenceRing value={data.confidencePercent} />
                  <span className="text-xs text-text-tertiary">{t("confidence")}</span>
                </div>
              )}
            </div>

            {loading ? (
              <Skeleton className="h-72 w-full" />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={forecastChartData(data, t("next"))} margin={{ top: 10, right: 6, bottom: 0, left: 6 }}>
                    <defs>
                      <linearGradient id="ai-fc-actual" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity={0.35} />
                        <stop offset="100%" stopColor="var(--accent-primary)" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--text-tertiary)", fontSize: 12 }} />
                    <YAxis hide domain={[0, "auto"]} />
                    <Tooltip
                      formatter={(v) =>
                        Array.isArray(v) ? `${money(Number(v[0]))} — ${money(Number(v[1]))}` : `${money(Number(v))} ${data.currency}`
                      }
                      contentStyle={{
                        background: "var(--surface-elevated)",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: 12,
                        fontSize: 12,
                        color: "var(--text-primary)",
                      }}
                    />
                    <Area dataKey="band" name={t("band")} stroke="none" fill="var(--ai-teal)" fillOpacity={0.15} isAnimationActive={false} />
                    <Area
                      dataKey="actual"
                      name={t("actual")}
                      type="linear"
                      stroke="var(--accent-primary)"
                      strokeWidth={2.5}
                      fill="url(#ai-fc-actual)"
                      dot={false}
                    />
                    <Line
                      dataKey="forecast"
                      name={t("next")}
                      type="linear"
                      stroke="var(--ai-teal)"
                      strokeWidth={2.5}
                      strokeDasharray="6 6"
                      dot={false}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="h-fit space-y-5 rounded-[10px] border border-border-subtle bg-surface p-6">
            <AiLabel>{t("topExpected")}</AiLabel>
            {loading ? (
              <Skeleton className="h-48 w-full" />
            ) : data.topExpectedPayments.length === 0 ? (
              <p className="text-sm text-text-tertiary">{t("empty")}</p>
            ) : (
              <ul className="space-y-5">
                {data.topExpectedPayments.map((p) => (
                  <li key={p.contactId}>
                    <Link href={`/contacts/${p.contactId}`} className="flex items-center gap-3">
                      <AiAvatar name={p.contactName} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-3">
                          <span className="truncate text-[13px] font-semibold text-text-primary">{p.contactName}</span>
                          <span className="shrink-0 tabular-nums text-[13px] text-text-primary">{money(p.amount)}</span>
                        </span>
                        <span className="mt-2 block h-1 rounded-full bg-surface-elevated">
                          <span
                            className="bg-ai-teal block h-1 rounded-full"
                            style={{ width: `${Math.max(4, (p.amount / maxPayment) * 100)}%` }}
                          />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
