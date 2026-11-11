import { getTranslations } from "next-intl/server";
import { CtaAnchor, CtaLink } from "@/components/marketing/primitives/cta-link";
import { Eyebrow } from "@/components/marketing/primitives/section";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { GirihGate } from "@/components/marketing/decor/girih-gate";
import { ThreadStation } from "@/components/marketing/decor/thread-line";
import { HeroDemo } from "./hero-demo";

/** "Message → Money": copy and CTAs on the left, the coded product loop on the right. */
export async function Hero() {
  const [t, tBrand] = await Promise.all([getTranslations("landing"), getTranslations("brand")]);

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <GirihGate place="landing">
        <GirihPattern className="mk-girih-fade-left -z-10" />
      </GirihGate>
      <ThreadStation kind="message" label={t("thread.message")} className="top-28" />
      <div className="mk-container grid items-center gap-14 pb-20 pt-16 md:pb-28 md:pt-24 lg:grid-cols-[minmax(0,1fr)_minmax(0,540px)] lg:gap-12">
        <div className="flex flex-col gap-6">
          {/* The product's slogan ("Интеллект в основе" / "Ақл дар маркази он"), the same
              line the sign-in pages show large. */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="mk-display mk-slogan text-xl font-semibold sm:text-2xl">{tBrand("tagline")}</p>
            <span aria-hidden className="hidden h-px w-8 bg-mk-border-strong sm:block" />
            <Eyebrow>{t("hero.eyebrow")}</Eyebrow>
          </div>
          <h1
            id="hero-title"
            className="mk-display text-[2.5rem] font-semibold leading-[1.04] text-mk-text sm:text-6xl lg:text-5xl xl:text-[4.25rem]"
          >
            {t("hero.title")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-mk-muted md:text-lg">
            {t("hero.lead")}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <CtaLink href="/register">{t("hero.primaryCta")}</CtaLink>
            <CtaAnchor href="#pricing" variant="ghost">
              {t("hero.secondaryCta")}
            </CtaAnchor>
          </div>
        </div>
        <HeroDemo />
      </div>
    </section>
  );
}
