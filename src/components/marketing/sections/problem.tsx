import { getTranslations } from "next-intl/server";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";

const rows = ["r1", "r2", "r3", "r4"] as const;

/** Where a request lives today, as a short ledger: what → where. */
export async function Problem() {
  const t = await getTranslations("landing.problem");

  return (
    <Section id="problem" labelledBy="problem-title" className="border-t border-mk-border">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
        <SectionHeader
          id="problem-title"
          index="01"
          eyebrow={t("eyebrow")}
          title={t("title")}
          lead={t("lead")}
        />

        <div className="flex flex-col justify-end">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="mk-ledger text-[11px] uppercase tracking-[0.14em] text-mk-muted">
                <th scope="col" className="w-10 pb-3 font-normal">
                  <span className="sr-only">#</span>
                </th>
                <th scope="col" className="pb-3 font-normal">
                  <span className="sr-only">{t("eyebrow")}</span>
                </th>
                <th scope="col" className="pb-3 font-normal">
                  {t("where")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r} className="border-t border-mk-border align-baseline">
                  <td className="mk-ledger py-4 text-xs text-mk-muted">
                    {String(i + 1).padStart(2, "0")}
                  </td>
                  <th scope="row" className="py-4 pr-4 text-[15px] font-medium text-mk-text md:text-base">
                    {t(`${r}.what`)}
                  </th>
                  <td className="py-4 text-sm text-mk-muted md:text-[15px]">
                    {t(`${r}.where`)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-8 border-t border-mk-border-strong pt-5 text-base text-mk-text md:text-lg">
            {t("outro")}
          </p>
        </div>
      </div>
    </Section>
  );
}
