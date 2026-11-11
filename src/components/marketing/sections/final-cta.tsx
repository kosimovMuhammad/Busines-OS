import { getLocale, getTranslations } from "next-intl/server";
import { Check } from "lucide-react";
import { CtaLink } from "@/components/marketing/primitives/cta-link";
import { LedgerNumber } from "@/components/marketing/primitives/ledger-number";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { GirihGate } from "@/components/marketing/decor/girih-gate";
import { ThreadStation } from "@/components/marketing/decor/thread-line";

/** The thread ends here: the hero's invoice, paid. */
export async function FinalCta() {
  const [t, locale, tThread] = await Promise.all([
    getTranslations("landing.cta"),
    getLocale(),
    getTranslations("landing.thread"),
  ]);

  return (
    <section aria-labelledby="cta-title" className="relative py-20 md:py-28">
      <ThreadStation kind="paid" label={tThread("paid")} className="top-32" />
      <div className="mk-container">
        <div className="relative isolate overflow-hidden rounded-3xl border border-mk-border bg-mk-s1 px-6 py-14 md:px-14 md:py-20">
          <GirihGate place="landing">
            <GirihPattern id="mk-girih-cta" className="mk-girih-fade-left -z-10" />
          </GirihGate>
          <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div className="flex flex-col gap-5">
              <h2 id="cta-title" className="mk-display text-3xl font-semibold leading-[1.08] text-mk-text md:text-5xl">
                {t("title")}
              </h2>
              <p className="max-w-lg text-base text-mk-muted md:text-lg">{t("lead")}</p>
              <div className="mt-2 flex flex-wrap gap-3">
                <CtaLink href="/register">{t("primary")}</CtaLink>
                <CtaLink href="/login" variant="ghost">
                  {t("secondary")}
                </CtaLink>
              </div>
            </div>
            <div aria-hidden className="flex items-center justify-between gap-4 rounded-xl border border-mk-border bg-mk-bg px-4 py-3.5">
              <span className="flex items-center gap-2 text-[13px] text-mk-muted">
                <span className="flex size-5 items-center justify-center rounded-full bg-mk-money text-mk-bg">
                  <Check className="size-3" strokeWidth={3} />
                </span>
                <span className="mk-ledger">{t("receipt")}</span>
              </span>
              <LedgerNumber value={12400} locale={locale} currency="TJS" className="text-lg text-mk-money" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
