import { getLocale, getTranslations } from "next-intl/server";
import { Download } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { UiFrame } from "@/components/marketing/primitives/ui-frame";
import { cn } from "@/lib/utils";

// Monthly revenue (TJS), sums to the 248 600 KPI.
const months = [31000, 35200, 38400, 43100, 48500, 52400];
const team = [
  { key: "e1", won: 9, lost: 12, tasks: 41 },
  { key: "e2", won: 7, lost: 13, tasks: 38 },
  { key: "e3", won: 5, lost: 16, tasks: 29 },
] as const; // 21 won / 62 closed = 34%

export async function Analytics() {
  const [t, locale] = await Promise.all([getTranslations("landing.analytics"), getLocale()]);
  const max = 60000;

  return (
    <Section id="analytics" labelledBy="analytics-title">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
        <SectionHeader id="analytics-title" index="07" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

        <UiFrame summary={t("summary")}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-mk-border px-4">
            <ul className="flex gap-4 overflow-hidden">
              {(["sales", "revenue", "tasks", "team"] as const).map((k) => (
                <li
                  key={k}
                  className={cn(
                    "border-b-2 py-3 text-[12px]",
                    k === "revenue" ? "border-mk-accent text-mk-text" : "border-transparent text-mk-muted",
                  )}
                >
                  {t(`tabs.${k}`)}
                </li>
              ))}
            </ul>
            <span className="inline-flex h-7 items-center gap-1.5 rounded-md border border-mk-border-strong px-2.5 text-[11px] text-mk-text">
              <Download className="size-3" />
              {t("export")}
            </span>
          </div>

          <div className="grid grid-cols-3 divide-x divide-mk-border border-b border-mk-border">
            <Kpi label={t("revenue")} note={t("vsPrev")}>
              <LedgerNumber value={248600} locale={locale} currency="TJS" className="text-mk-text" />
            </Kpi>
            <Kpi label={t("winRate")}>
              <span className="mk-ledger text-mk-text">34%</span>
            </Kpi>
            <Kpi label={t("overdue")}>
              <span className="mk-ledger text-mk-danger">3</span>
            </Kpi>
          </div>

          <div className="grid gap-px bg-mk-border md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            {/* Revenue by month: single series, one hue; only the latest bar is labelled */}
            <div className="flex flex-col gap-3 bg-mk-s1 p-4">
              <span className="text-[12px] text-mk-muted">{t("byMonth")}</span>
              <div className="flex h-40 items-end gap-3 border-b border-mk-border-strong">
                {months.map((v, i) => {
                  const latest = i === months.length - 1;
                  return (
                    <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                      {latest && <LedgerNumber value={v} locale={locale} className="text-[11px] text-mk-text" />}
                      <span
                        className={cn("w-full max-w-9 rounded-t-[4px]", latest ? "bg-mk-accent" : "bg-mk-accent/35")}
                        style={{ height: `${(v / max) * 100}%` }}
                      />
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-3">
                {months.map((_, i) => (
                  <span key={i} className="mk-ledger flex-1 text-center text-[10.5px] text-mk-muted">
                    {t(`m${i + 1}`)}
                  </span>
                ))}
              </div>
            </div>

            {/* Per-employee table */}
            <div className="bg-mk-s1 p-4">
              <table className="w-full text-left text-[12px]">
                <thead>
                  <tr className="text-[11px] text-mk-muted">
                    <th className="pb-2 font-normal">{t("employee")}</th>
                    <th className="pb-2 text-right font-normal">{t("won")}</th>
                    <th className="pb-2 text-right font-normal">{t("lost")}</th>
                    <th className="pb-2 text-right font-normal">{t("tasksDone")}</th>
                  </tr>
                </thead>
                <tbody className="mk-ledger">
                  {team.map((e) => (
                    <tr key={e.key} className="border-t border-mk-border">
                      <td className="py-2.5 font-sans text-mk-text">{t(e.key)}</td>
                      <td className="py-2.5 text-right text-mk-money">{e.won}</td>
                      <td className="py-2.5 text-right text-mk-muted">{e.lost}</td>
                      <td className="py-2.5 text-right text-mk-text">{e.tasks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </UiFrame>
      </div>
    </Section>
  );
}

function Kpi({ label, note, children }: { label: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 px-4 py-3">
      <span className="text-[11px] leading-snug text-mk-muted">{label}</span>
      <span className="mt-auto text-lg md:text-xl">{children}</span>
      {note && <span className="text-[11px] leading-snug text-mk-money">{note}</span>}
    </div>
  );
}
