import { getTranslations } from "next-intl/server";
import { CtaAnchor, CtaLink } from "@/components/marketing/primitives/cta-link";
import { Eyebrow } from "@/components/marketing/primitives/section";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { ThreadStation } from "@/components/marketing/decor/thread-line";

/** Hero copy and CTAs. The coded "Message → Money" demo joins in Milestone 3. */
export async function Hero() {
  const t = await getTranslations("landing");

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden">
      <GirihPattern className="-z-10" />
      <ThreadStation kind="message" label={t("thread.message")} className="top-28" />
      <div className="mk-container flex flex-col gap-6 pb-24 pt-20 md:pb-32 md:pt-28">
        <Eyebrow>{t("hero.eyebrow")}</Eyebrow>
        <h1
          id="hero-title"
          className="mk-display max-w-3xl text-[2.5rem] font-semibold leading-[1.04] text-mk-text sm:text-6xl lg:text-[4.5rem]"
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
    </section>
  );
}
