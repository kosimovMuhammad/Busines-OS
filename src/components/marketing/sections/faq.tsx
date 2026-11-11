import { getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";

export const faqKeys = ["q1", "q2", "q3", "q4", "q5", "q6", "q7"] as const;

/** Native <details>: keyboard and screen-reader friendly, works without JavaScript. */
export async function Faq() {
  const t = await getTranslations("landing.faq");

  return (
    <Section id="faq" labelledBy="faq-title">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
        <SectionHeader id="faq-title" index="11" eyebrow={t("eyebrow")} title={t("title")} />
        <div className="border-b border-mk-border">
          {faqKeys.map((k) => (
            <details key={k} className="mk-faq group border-t border-mk-border">
              <summary className="flex cursor-pointer items-start justify-between gap-6 rounded-md py-5 text-base font-medium text-mk-text md:text-[17px]">
                {t(`${k}.q`)}
                <Plus aria-hidden className="mk-faq-icon mt-0.5 size-5 shrink-0 text-mk-muted" strokeWidth={1.5} />
              </summary>
              <p className="max-w-2xl pb-6 text-[15px] leading-relaxed text-mk-muted">{t(`${k}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </Section>
  );
}
