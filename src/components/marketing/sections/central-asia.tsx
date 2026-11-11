import { getTranslations } from "next-intl/server";
import { Section, SectionHeader } from "@/components/marketing/primitives/section";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { GirihGate } from "@/components/marketing/decor/girih-gate";

const facts = ["f1", "f2", "f3", "f4"] as const;

/** The one place the warm (saffron) accent carries the section: girih in --mk-warm. */
export async function CentralAsia() {
  const t = await getTranslations("landing.region");

  return (
    <Section id="region" labelledBy="region-title">
      <div className="relative isolate overflow-hidden rounded-3xl border border-mk-border bg-mk-s1">
        <div className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full md:w-3/5">
          <GirihGate place="landing">
            <GirihPattern
              id="mk-girih-region"
              size={120}
              style={{
                color: "var(--mk-pattern-region)",
                maskImage: "linear-gradient(to left, #000 20%, transparent 95%)",
              }}
            />
          </GirihGate>
        </div>

        <div className="grid gap-12 p-6 md:p-12 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
          <div className="flex flex-col gap-10">
            <SectionHeader
              id="region-title"
              index="09"
              eyebrow={<span className="text-mk-warm">{t("eyebrow")}</span>}
              title={t("title")}
              lead={t("lead")}
            />
            <dl className="flex flex-col">
              {facts.map((f) => (
                <div key={f} className="grid gap-1 border-t border-mk-border py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
                  <dt className="mk-ledger text-xs uppercase tracking-[0.12em] text-mk-muted">{t(`${f}.k`)}</dt>
                  <dd className="text-[15px] text-mk-text">{t(`${f}.v`)}</dd>
                </div>
              ))}
            </dl>
          </div>

          <figure className="flex flex-col justify-end gap-3 self-end rounded-2xl border border-mk-border bg-mk-bg/80 p-6 backdrop-blur-sm">
            <p lang="tg" className="mk-display text-3xl font-semibold leading-tight text-mk-text md:text-4xl">
              {t("sample")}
            </p>
            <figcaption className="text-sm text-mk-muted">{t("sampleNote")}</figcaption>
          </figure>
        </div>
      </div>
    </Section>
  );
}
