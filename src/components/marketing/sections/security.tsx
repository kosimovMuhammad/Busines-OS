import { getTranslations } from "next-intl/server";
import { Check, Minus } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { FeatureList } from "@/components/marketing/primitives/feature-list";
import { UiFrame } from "@/components/marketing/primitives/ui-frame";
import { cn } from "@/lib/utils";

const points = ["p1", "p2", "p3", "p4"] as const;
const actions = ["view", "create", "edit", "del", "export"] as const;
// Sales manager: works with contacts and deals, cannot delete, no settings.
const matrix: Record<string, number[]> = {
  m1: [1, 1, 1, 0, 0],
  m2: [1, 1, 1, 0, 0],
  m3: [1, 1, 0, 0, 0],
  m4: [1, 0, 0, 0, 1],
  m5: [0, 0, 0, 0, 0],
};

export async function Security() {
  const t = await getTranslations("landing.security");
  const audit = [
    { time: "14:32", user: t("audit.u1"), action: t("audit.e1") },
    { time: "14:05", user: t("audit.u2"), action: t("audit.e2") },
    { time: "11:47", user: t("audit.u3"), action: t("audit.e3") },
  ];

  return (
    <Section id="security" labelledBy="security-title" className="border-t border-mk-border">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
        <div className="flex flex-col gap-10">
          <SectionHeader id="security-title" index="08" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
          <FeatureList
            className="sm:grid-cols-2"
            items={points.map((p) => ({ title: t(`${p}.title`), text: t(`${p}.text`) }))}
          />
        </div>

        <div className="flex flex-col gap-4">
          <UiFrame summary={t("summary")}>
            <div className="border-b border-mk-border px-4 py-3 font-medium text-mk-text">{t("matrix.role")}</div>
            <div className="overflow-hidden px-4 py-2">
              <table className="w-full table-fixed text-left">
                <thead>
                  <tr className="text-[11px] text-mk-muted">
                    <th className="w-[34%] py-2 font-normal">{t("matrix.module")}</th>
                    {actions.map((a) => (
                      <th key={a} className="truncate py-2 text-center font-normal">{t(`matrix.${a}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(matrix).map(([m, row]) => (
                    <tr key={m} className="border-t border-mk-border">
                      <td className="truncate py-2.5 text-mk-text">{t(`matrix.${m}`)}</td>
                      {row.map((on, i) => (
                        <td key={i} className="py-2.5">
                          <span
                            className={cn(
                              "mx-auto flex size-5 items-center justify-center rounded",
                              on ? "bg-mk-accent text-mk-on-accent" : "border border-mk-border text-mk-muted",
                            )}
                          >
                            {on ? <Check className="size-3" strokeWidth={2.5} /> : <Minus className="size-3" />}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </UiFrame>

          <div aria-hidden className="rounded-2xl border border-mk-border bg-mk-s1 text-[13px]">
            <div className="border-b border-mk-border px-4 py-3 font-medium text-mk-text">{t("audit.title")}</div>
            <ul className="divide-y divide-mk-border">
              {audit.map((e) => (
                <li key={e.time} className="flex items-baseline gap-3 px-4 py-2.5">
                  <span className="mk-ledger shrink-0 text-[11px] text-mk-muted">{e.time}</span>
                  <span className="min-w-0 text-mk-muted">
                    <span className="text-mk-text">{e.user}</span> {e.action}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </Section>
  );
}
