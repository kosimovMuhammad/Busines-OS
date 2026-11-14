"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, History, Loader2, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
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
import { cn, formatCompactNumber, formatCurrency } from "@/lib/utils";
import type { AiDataAnswer } from "@/types/api";

const inputClass =
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

/** A 3-letter upper-case unit is a currency code (TJS, USD); anything else is a plain count. */
export function formatDataValue(value: number, unit: string, locale: string) {
  if (/^[A-Z]{3}$/.test(unit)) return formatCurrency(value, unit, locale);
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value);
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

function QueryResult({ jobId, question }: { jobId: string; question: string }) {
  const t = useTranslations("pages.ai.hub.query");
  const locale = useLocale();
  const [isPending, setIsPending] = useState(true);
  const { data, error } = useGetAiQueryResultQuery(jobId, { pollingInterval: isPending ? 1500 : 0 });
  const status = usePollUntilReady({ id: jobId, data, error, timeoutMs: AI_JOB_TIMEOUT_MS });

  const [trackedStatus, setTrackedStatus] = useState(status);
  if (status !== trackedStatus) {
    setTrackedStatus(status);
    setIsPending(status === "pending" || status === "idle");
  }

  const answer = useMemo(() => parseDataAnswer(data?.resultRowsJson), [data?.resultRowsJson]);

  return (
    <div className="space-y-4 rounded-2xl border border-border-subtle bg-surface p-4">
      <p className="text-sm font-medium text-text-primary">{question}</p>

      {status === "pending" || status === "idle" ? (
        <div className="space-y-2">
          <p className="flex items-center gap-1.5 text-xs text-text-tertiary">
            <Loader2 className="size-3 animate-spin" />
            {t("working")}
          </p>
          <div className="h-40 animate-pulse rounded-xl bg-surface-elevated" />
        </div>
      ) : status === "success" && data ? (
        <>
          {data.answer && (
            <div className="flex items-start gap-2 rounded-xl border border-border-glow/30 bg-surface-elevated px-3.5 py-2.5">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-primary" />
              <p className="text-sm whitespace-pre-wrap text-text-primary">{data.answer}</p>
            </div>
          )}

          {answer && (
            <>
              {answer.headline != null && (
                <div>
                  <p className="text-xs text-text-tertiary">{answer.headlineLabel}</p>
                  <p className="text-2xl font-semibold tracking-tight text-text-primary">
                    {formatDataValue(answer.headline, answer.unit, locale)}
                  </p>
                </div>
              )}

              {answer.series.length > 1 && (
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={answer.series} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} stroke="var(--text-tertiary)" tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11 }}
                        stroke="var(--text-tertiary)"
                        tickFormatter={(v: number) => formatCompactNumber(v, locale)}
                        width={48}
                      />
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
                      <Bar dataKey="value" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {answer.rows.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <Button type="button" variant="outline" size="sm" onClick={() => downloadCsv(answer.report, answer)}>
                      <Download className="size-3.5" />
                      {t("csv")}
                    </Button>
                  </div>
                  <div className="max-h-80 overflow-auto rounded-xl border border-border-subtle">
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
                              <TableCell key={j} className={j > 0 ? "tabular-nums" : undefined}>
                                {cellValue}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-text-tertiary">{t("noRows")}</p>
              )}
            </>
          )}
        </>
      ) : (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger">
          {status === "timeout" ? t("timeout") : t("failed")}
        </p>
      )}
    </div>
  );
}

export function AiQueryPanel() {
  const t = useTranslations("pages.ai.hub.query");
  const locale = useLocale();
  const [question, setQuestion] = useState("");
  const [current, setCurrent] = useState<{ id: string; question: string } | null>(null);
  const [aiQuery, { isLoading }] = useAiQueryMutation();
  const { data: history } = useGetAiQueryHistoryQuery(10);

  const ask = async (preset?: string) => {
    const q = (preset ?? question).trim();
    if (!q) return;
    try {
      const result = await aiQuery({ question: q }).unwrap();
      setCurrent({ id: result.id, question: q });
      setQuestion("");
    } catch {
      // errorToastMiddleware shows the toast
    }
  };

  const examples = [0, 1, 2, 3, 4].map((i) => t(`examples.${i}`));

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_16rem]">
      <div className="space-y-4">
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface p-4">
          <div className="flex items-end gap-2">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              className={`${inputClass} min-h-12 resize-none`}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  ask();
                }
              }}
            />
            <Button type="button" size="icon" aria-label={t("ask")} onClick={() => ask()} disabled={isLoading || !question.trim()}>
              {isLoading ? <Loader2 className="animate-spin" /> : <Send />}
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            {examples.map((ex) => (
              <button
                key={ex}
                type="button"
                disabled={isLoading}
                onClick={() => ask(ex)}
                className="rounded-full border border-border-subtle bg-background px-3 py-1 text-xs text-text-secondary transition-colors hover:border-border-glow/50 hover:text-text-primary"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {current ? (
          <QueryResult key={current.id} jobId={current.id} question={current.question} />
        ) : (
          <EmptyState icon={Sparkles} title={t("empty")} />
        )}
      </div>

      <aside className="rounded-2xl border border-border-subtle bg-surface p-3">
        <p className="mb-2 flex items-center gap-1.5 px-1 text-xs font-medium text-text-tertiary uppercase">
          <History className="size-3.5" />
          {t("recent")}
        </p>
        {(history ?? []).length === 0 ? (
          <p className="px-1 py-2 text-xs text-text-tertiary">{t("noRecent")}</p>
        ) : (
          <ul className="space-y-0.5">
            {history!.map((h) => (
              <li key={h.id}>
                <button
                  type="button"
                  onClick={() => setCurrent({ id: h.id, question: h.question })}
                  className={cn(
                    "w-full rounded-lg px-2 py-1.5 text-left transition-colors",
                    current?.id === h.id ? "bg-accent-primary/10" : "hover:bg-surface-elevated"
                  )}
                >
                  <span className="line-clamp-2 text-sm text-text-primary">{h.question}</span>
                  <span className="text-[11px] text-text-tertiary">
                    {new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(h.createdAt))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}
