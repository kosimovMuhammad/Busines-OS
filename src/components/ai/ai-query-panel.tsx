"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAiQueryMutation, useGetAiQueryHistoryQuery, useGetAiQueryResultQuery } from "@/lib/api/ai.api";
import { AI_JOB_TIMEOUT_MS, usePollUntilReady } from "@/lib/hooks/usePolling";
import { cn, formatCurrency } from "@/lib/utils";
import type { AiDataAnswer } from "@/types/api";
import { AiMark } from "./ai-tools";
import { AiBigNumber, AiCard, AiChip, AiError, AiLabel, AiOutlineButton, AiSegmented, groupNumber } from "./ai-ui";
import { intlLocale } from "@/lib/chat/format";

/** A 3-letter upper-case unit is a currency code (TJS, USD); anything else is a plain count. */
export function formatDataValue(value: number, unit: string, locale: string) {
  if (/^[A-Z]{3}$/.test(unit)) return formatCurrency(value, unit, locale);
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 1 }).format(value);
}

export function parseDataAnswer(json: string | null | undefined): AiDataAnswer | null {
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as Partial<AiDataAnswer>;
    return parsed && Array.isArray(parsed.series) && Array.isArray(parsed.rows) ? (parsed as AiDataAnswer) : null;
  } catch {
    return null;
  }
}

export function toCsv(columns: string[], rows: string[][]) {
  const cell = (v: string) => (/[",;\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [columns, ...rows].map((r) => r.map(cell).join(",")).join("\n");
}

function downloadCsv(name: string, data: AiDataAnswer) {
  // BOM so Excel opens Cyrillic headers correctly.
  const blob = new Blob(["﻿" + toCsv(data.columns, data.rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

/** "6m" -> 6 months, "30d" -> 30 days, ">30d" -> more than 30 days. */
function usePeriodLabel() {
  const t = useTranslations("pages.ai.hub.query.badges");
  return (period: string | null) => {
    const m = period?.match(/^(>)?(\d+)([md])$/);
    if (!m) return null;
    const n = Number(m[2]);
    const text = m[3] === "m" ? t("months", { count: n }) : t("days", { count: n });
    return m[1] ? t("moreThan", { value: text }) : text;
  };
}

function QueryResult({ jobId }: { jobId: string }) {
  const t = useTranslations("pages.ai.hub.query");
  const locale = useLocale();
  const periodLabel = usePeriodLabel();
  const [isPending, setIsPending] = useState(true);
  const [view, setView] = useState<"chart" | "table">("chart");
  const { data, error } = useGetAiQueryResultQuery(jobId, { pollingInterval: isPending ? 1500 : 0 });
  const status = usePollUntilReady({ id: jobId, data, error, timeoutMs: AI_JOB_TIMEOUT_MS });

  const [trackedStatus, setTrackedStatus] = useState(status);
  if (status !== trackedStatus) {
    setTrackedStatus(status);
    setIsPending(status === "pending" || status === "idle");
  }

  const answer = useMemo(() => parseDataAnswer(data?.resultRowsJson), [data?.resultRowsJson]);

  if (status === "pending" || status === "idle") {
    return (
      <AiCard glow className="space-y-4">
        <p className="flex items-center gap-2 text-sm text-text-secondary">
          <Loader2 className="size-4 animate-spin" />
          {t("working")}
        </p>
        <div className="h-9 w-1/2 animate-pulse rounded-xl bg-surface-elevated" />
        <div className="h-56 animate-pulse rounded-xl bg-surface-elevated" />
      </AiCard>
    );
  }

  if (status !== "success" || !data) {
    return <AiError>{status === "timeout" ? t("timeout") : t("failed")}</AiError>;
  }

  const currency = answer && /^[A-Z]{3}$/.test(answer.unit) ? answer.unit : undefined;
  const badges = answer
    ? [
        t.has(`badges.metric.${answer.metric}`) ? t(`badges.metric.${answer.metric}`) : null,
        periodLabel(answer.period) ? t("badges.period", { value: periodLabel(answer.period)! }) : null,
        answer.grouping && t.has(`badges.grouping.${answer.grouping}`)
          ? t("badges.groupBy", { value: t(`badges.grouping.${answer.grouping}`) })
          : null,
      ].filter(Boolean)
    : [];
  const hasChart = !!answer && answer.series.length > 1;
  const shownView = hasChart ? view : "table";

  return (
    <AiCard glow className="space-y-5">
      {badges.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {badges.map((b) => (
            <span key={b} className="rounded-md bg-accent-primary/20 px-2 py-0.5 text-xs font-medium text-text-primary">
              {b}
            </span>
          ))}
        </div>
      )}

      <div>
        {data.answer && <p className="text-[13px] text-text-secondary">{data.answer}</p>}
        {answer?.headline != null && (
          <div className="mt-2 inline-block border-b border-border-subtle pb-2">
            {answer.headlineLabel && <p className="text-xs text-text-tertiary">{answer.headlineLabel}</p>}
            <AiBigNumber value={groupNumber(answer.headline, locale)} unit={currency} />
          </div>
        )}
      </div>

      {answer && (answer.rows.length > 0 || hasChart) ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            {hasChart ? (
              <AiSegmented
                label={t("view")}
                value={view}
                onChange={setView}
                options={[
                  { value: "chart", label: t("chart") },
                  { value: "table", label: t("table") },
                ]}
              />
            ) : (
              <span />
            )}
            {answer.rows.length > 0 && (
              <AiOutlineButton onClick={() => downloadCsv(answer.report, answer)}>
                <Download className="size-4" />
                {t("csv")}
              </AiOutlineButton>
            )}
          </div>

          {shownView === "chart" ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={answer.series} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 13 }} />
                  <YAxis hide domain={[0, "dataMax"]} />
                  <Tooltip
                    cursor={{ fill: "var(--surface-elevated)" }}
                    formatter={(v) => formatDataValue(Number(v), answer.unit, locale)}
                    contentStyle={{
                      background: "var(--surface-elevated)",
                      border: "1px solid var(--border-subtle)",
                      borderRadius: 12,
                      fontSize: 12,
                      color: "var(--text-primary)",
                    }}
                  />
                  <Bar dataKey="value" fill="var(--accent-primary)" radius={[4, 4, 0, 0]} maxBarSize={120} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="max-h-96 overflow-auto rounded-xl border border-border-subtle">
              <Table>
                <TableHeader>
                  <TableRow>
                    {answer.columns.map((c) => (
                      <TableHead key={c}>{c}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {answer.rows.map((row, i) => (
                    <TableRow key={i}>
                      {row.map((cellValue, j) => (
                        <TableCell key={j} className={j > 0 ? "font-mono" : undefined}>
                          {cellValue}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      ) : (
        answer && <p className="text-sm text-text-tertiary">{t("noRows")}</p>
      )}
    </AiCard>
  );
}

export function AiQueryPanel() {
  const t = useTranslations("pages.ai.hub.query");
  const [question, setQuestion] = useState("");
  const [current, setCurrent] = useState<string | null>(null);
  const [aiQuery, { isLoading }] = useAiQueryMutation();
  const { data: history } = useGetAiQueryHistoryQuery(10);

  const ask = async (preset?: string) => {
    const q = (preset ?? question).trim();
    if (!q) return;
    try {
      const result = await aiQuery({ question: q }).unwrap();
      setCurrent(result.id);
      setQuestion(q);
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const examples = [0, 1, 2, 3].map((i) => t(`examples.${i}`));

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1fr_19rem]">
      <div className="min-w-0 space-y-5">
        <AiCard className="space-y-4">
          <form
            className="flex items-center gap-2 rounded-[10px] border border-border-subtle bg-surface py-1.5 pr-1.5 pl-5 focus-within:border-accent-primary focus-within:ring-3 focus-within:ring-ring"
            onSubmit={(e) => {
              e.preventDefault();
              void ask();
            }}
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              className="h-9 min-w-0 flex-1 bg-transparent text-base text-text-primary placeholder:text-text-tertiary focus:outline-none"
            />
            {question.trim() && (
              <button
                type="submit"
                disabled={isLoading}
                aria-label={t("ask")}
                className="flex h-9 items-center gap-2 rounded-xl bg-accent-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-60"
              >
                {isLoading ? <Loader2 className="size-4 animate-spin" /> : null}
                {t("ask")}
              </button>
            )}
          </form>
          <div className="flex flex-wrap gap-2">
            {examples.map((ex) => (
              <AiChip key={ex} disabled={isLoading} onClick={() => ask(ex)}>
                {ex}
              </AiChip>
            ))}
          </div>
        </AiCard>

        {current ? (
          <QueryResult key={current} jobId={current} />
        ) : (
          <div className="ai-stars flex min-h-[18rem] flex-col items-center justify-center gap-3 rounded-[10px] border border-border-subtle px-6 text-center">
            <AiMark className="size-9" />
            <p className="max-w-sm text-[13px] text-text-secondary">{t("empty")}</p>
          </div>
        )}
      </div>

      <AiCard className="h-fit space-y-3">
        <AiLabel>{t("recent")}</AiLabel>
        {(history ?? []).length === 0 ? (
          <p className="text-sm text-text-tertiary">{t("noRecent")}</p>
        ) : (
          <ul className="-mx-2 space-y-0.5">
            {history!.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => {
                    setCurrent(h.id);
                    setQuestion(h.question);
                  }}
                  className={cn(
                    "w-full rounded-lg px-2 py-2 text-left text-[13px] transition-colors",
                    current === h.id ? "bg-surface-elevated text-text-primary" : "text-text-secondary hover:text-text-primary"
                  )}
                >
                  {h.question}
                </button>
              </li>
            ))}
          </ul>
        )}
      </AiCard>
    </div>
  );
}
