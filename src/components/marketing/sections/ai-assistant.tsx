import { getLocale, getTranslations } from "next-intl/server";
import { FileText, Sparkles } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { FeatureList } from "@/components/marketing/primitives/feature-list";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { UiFrame } from "@/components/marketing/primitives/ui-frame";

const points = ["p1", "p2", "p3", "p4"] as const;

// Weekly revenue, thousands of TJS: 8 actual weeks, then 4 forecast weeks with a range.
const actual = [14, 16, 15, 18, 17, 20, 19, 22];
const forecast = [21, 22, 23, 24]; // ≈ 86.4k over 30 days
const spread = [2, 3, 4.5, 5.5];

export async function AiAssistant() {
  const [t, locale] = await Promise.all([getTranslations("landing.ai"), getLocale()]);
  const d = (k: string, v?: Record<string, number>) => t(`demo.${k}`, v);

  const customers = [
    { name: d("c1"), days: 21 },
    { name: d("c2"), days: 17 },
    { name: d("c3"), days: 15 },
  ];

  return (
    <Section id="ai" labelledBy="ai-title">
      <SectionHeader id="ai-title" index="06" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

      <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        {/* Ask a question */}
        <UiFrame summary={d("summary")} frameClassName="flex h-full flex-col">
          <div className="flex flex-1 flex-col gap-4 p-5">
            <p className="max-w-[85%] self-end rounded-xl rounded-tr-sm bg-mk-s2 px-3 py-2 text-mk-text">
              {d("question")}
            </p>
            <div className="flex gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-mk-border-strong text-mk-accent-text">
                <Sparkles className="size-3.5" strokeWidth={1.75} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                <p className="text-mk-text">{d("answer")}</p>
                <ul className="divide-y divide-mk-border rounded-xl border border-mk-border bg-mk-bg">
                  {customers.map((c) => (
                    <li key={c.name} className="flex items-center justify-between gap-3 px-3 py-2.5">
                      <span className="truncate text-mk-text">{c.name}</span>
                      <span className="mk-ledger shrink-0 text-[11px] text-mk-warm">{d("days", { n: c.days })}</span>
                    </li>
                  ))}
                </ul>
                <span className="inline-flex h-8 items-center gap-1.5 self-start rounded-lg border border-mk-border-strong px-3 text-[12px] text-mk-text">
                  <FileText className="size-3.5" />
                  {d("draft")}
                </span>
              </div>
            </div>
          </div>
        </UiFrame>

        {/* Forecast */}
        <div aria-hidden className="flex flex-col gap-4 rounded-2xl border border-mk-border bg-mk-s1 p-5 text-[13px]">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-mk-muted">{d("forecastTitle")}</span>
              <LedgerNumber value={86400} locale={locale} currency="TJS" className="text-3xl text-mk-text" />
            </div>
            <div className="flex flex-col items-end gap-1.5">
              <span className="text-[11px] text-mk-muted">{d("confidence")}</span>
              <span className="mk-ledger text-mk-text">72%</span>
              <span className="h-1 w-16 overflow-hidden rounded-full bg-mk-s2">
                <span className="block h-full w-[72%] rounded-full bg-mk-accent" />
              </span>
            </div>
          </div>
          <ForecastChart />
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-mk-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full bg-mk-accent-text" />
              {d("actual")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-4 border-t-2 border-dashed border-mk-accent-text" />
              {d("forecast")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-mk-accent/20" />
              {d("range")}
            </span>
          </div>
          <p className="border-t border-mk-border pt-3 text-[12px] text-mk-muted">{d("basis")}</p>
        </div>
      </div>

      <div className="mt-12 flex flex-col gap-8">
        <FeatureList
          className="sm:grid-cols-2 lg:grid-cols-4"
          items={points.map((p) => ({ title: t(`${p}.title`), text: t(`${p}.text`) }))}
        />
        <p className="text-sm text-mk-muted">{t("plan")}</p>
      </div>
    </Section>
  );
}

/** Actual line, dashed forecast and its range band, one y-axis, recessive grid. */
function ForecastChart() {
  const W = 320;
  const H = 130;
  const pad = { l: 4, r: 4, t: 8, b: 8 };
  const n = actual.length + forecast.length;
  const [min, max] = [8, 30];
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (n - 1);
  const y = (v: number) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const last = actual.length - 1;

  const actualPath = actual.map((v, i) => `${i ? "L" : "M"}${x(i)},${y(v)}`).join("");
  const fIdx = forecast.map((_, i) => last + 1 + i);
  const forecastPath = `M${x(last)},${y(actual[last])}` + forecast.map((v, i) => `L${x(fIdx[i])},${y(v)}`).join("");
  const upper = forecast.map((v, i) => `L${x(fIdx[i])},${y(v + spread[i])}`).join("");
  const lower = [...forecast].reverse().map((v, ri) => {
    const i = forecast.length - 1 - ri;
    return `L${x(fIdx[i])},${y(v - spread[i])}`;
  }).join("");
  const band = `M${x(last)},${y(actual[last])}${upper}${lower}Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="presentation">
      {[10, 20].map((v) => (
        <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} className="stroke-mk-border" strokeWidth="1" />
      ))}
      <line x1={0} x2={W} y1={H - pad.b} y2={H - pad.b} className="stroke-mk-border-strong" strokeWidth="1" />
      <line x1={x(last)} x2={x(last)} y1={pad.t} y2={H - pad.b} className="stroke-mk-border-strong" strokeDasharray="2 3" />
      <path d={band} className="fill-mk-accent/20" />
      <path d={actualPath} fill="none" className="stroke-mk-accent-text" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <path d={forecastPath} fill="none" className="stroke-mk-accent-text" strokeWidth="2" strokeDasharray="5 4" strokeLinecap="round" />
      <circle cx={x(last)} cy={y(actual[last])} r="4" className="fill-mk-accent-text stroke-mk-s1" strokeWidth="2" />
    </svg>
  );
}
