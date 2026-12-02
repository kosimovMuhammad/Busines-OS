"use client";

import { useLocale, useTranslations } from "next-intl";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetAiUsageQuery } from "@/lib/api/ai.api";
import { formatCompactNumber } from "@/lib/utils";
import { AiError, AiLabel, groupNumber } from "./ai-ui";
import { intlLocale } from "@/lib/chat/format";

const ENDPOINT_KEYS: Record<string, string> = {
  assistant: "assistant",
  "suggest-reply": "reply",
  query: "query",
  "draft-email": "email",
  draftEmail: "email",
  "generate-quotation": "quotation",
  quotation: "quotation",
  forecast: "forecast",
  summarize: "summary",
};

// Usage costs are metered in US dollars on the backend.
function usd(value: number, locale: string) {
  return new Intl.NumberFormat(intlLocale(locale), { style: "currency", currency: "USD", minimumFractionDigits: value > 0 && value < 1 ? 3 : 2, maximumFractionDigits: value > 0 && value < 1 ? 3 : 2 }).format(value);
}

export function AiUsageTool() {
  const t = useTranslations("pages.ai.hub.usage");
  const locale = useLocale();
  const { data, isLoading, isError, refetch } = useGetAiUsageQuery();

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-32 rounded-[10px]" />
          ))}
        </div>
        <Skeleton className="h-80 rounded-[10px]" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <AiError
        action={
          <button type="button" className="font-medium underline" onClick={() => refetch()}>
            {t("retry")}
          </button>
        }
      >
        {t("failed")}
      </AiError>
    );
  }

  const label = (endpoint: string) => (ENDPOINT_KEYS[endpoint] ? t(`endpoints.${ENDPOINT_KEYS[endpoint]}`) : endpoint);
  const rows = [...data.byEndpoint]
    .sort((a, b) => b.requestCount - a.requestCount)
    .map((r) => ({ ...r, label: label(r.endpoint) }));

  const stats = [
    { key: "requests", value: groupNumber(data.totalRequests, locale) },
    { key: "tokens", value: formatCompactNumber(data.totalTokensUsed, locale) },
    { key: "cost", value: usd(data.estimatedCost, locale) },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {stats.map((s) => (
          <div key={s.key} className="rounded-[10px] border border-border-subtle bg-surface p-6">
            <AiLabel>{t(s.key)}</AiLabel>
            <p className="mt-3 tabular-nums text-2xl font-semibold text-text-primary">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-[10px] border border-border-subtle bg-surface p-6">
        {rows.length === 0 ? (
          <p className="py-16 text-center text-sm text-text-tertiary">{t("empty")}</p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--text-secondary)", fontSize: 13 }} />
                <YAxis hide domain={[0, "dataMax"]} />
                <Tooltip
                  cursor={{ fill: "var(--surface-elevated)" }}
                  formatter={(v) => groupNumber(Number(v), locale)}
                  contentStyle={{
                    background: "var(--surface-elevated)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: 12,
                    fontSize: 12,
                    color: "var(--text-primary)",
                  }}
                />
                <Bar dataKey="requestCount" name={t("requests")} fill="var(--ai-teal)" radius={[4, 4, 0, 0]} maxBarSize={160} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {rows.length > 0 && (
        <div className="rounded-[10px] border border-border-subtle bg-surface px-6 py-3">
          <div className="grid grid-cols-[1fr_8rem_8rem] gap-4 border-b border-border-subtle py-3 text-[13px] text-text-secondary">
            <span>{t("tool")}</span>
            <span className="text-right">{t("requests")}</span>
            <span className="text-right">{t("cost")}</span>
          </div>
          <ul className="divide-y divide-border-subtle">
            {rows.map((r) => (
              <li key={r.endpoint} className="grid grid-cols-[1fr_8rem_8rem] gap-4 py-3 text-[13px]">
                <span className="font-semibold text-text-primary">{r.label}</span>
                <span className="text-right font-mono text-text-primary">{groupNumber(r.requestCount, locale)}</span>
                <span className="text-right font-mono text-text-primary">{usd(r.cost, locale)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
