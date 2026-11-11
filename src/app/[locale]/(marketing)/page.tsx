import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/marketing/hero/hero";
import { Problem } from "@/components/marketing/sections/problem";
import { Inbox } from "@/components/marketing/sections/inbox";
import { Pipeline } from "@/components/marketing/sections/pipeline";
import { Bento } from "@/components/marketing/sections/bento";
import { Automation } from "@/components/marketing/sections/automation";
import { AiAssistant } from "@/components/marketing/sections/ai-assistant";
import { Analytics } from "@/components/marketing/sections/analytics";
import { Security } from "@/components/marketing/sections/security";
import { CentralAsia } from "@/components/marketing/sections/central-asia";
import { Testimonials } from "@/components/marketing/sections/testimonials";
import { Pricing } from "@/components/marketing/sections/pricing";
import { Faq } from "@/components/marketing/sections/faq";
import { FinalCta } from "@/components/marketing/sections/final-cta";
import { JsonLd } from "@/components/marketing/seo/json-ld";
import { getPlans } from "@/lib/marketing/plans";
import { htmlLang, locales, siteUrl } from "@/lib/marketing/site";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "landing.meta" });
  const languages = Object.fromEntries(
    locales.map((l) => [htmlLang[l], `${siteUrl}/${l}`]),
  );

  const ogLocale = { ru: "ru_RU", tj: "tg_TJ", en: "en_US" } as const;
  const current = (locale in ogLocale ? locale : "ru") as keyof typeof ogLocale;

  return {
    metadataBase: new URL(siteUrl),
    title: t("title"),
    description: t("description"),
    alternates: {
      canonical: `/${locale}`,
      languages: { ...languages, "x-default": `${siteUrl}/ru` },
    },
    // og:image comes from the sibling opengraph-image.tsx
    openGraph: {
      type: "website",
      siteName: "Business OS",
      url: `/${locale}`,
      title: t("title"),
      description: t("description"),
      locale: ogLocale[current],
      alternateLocale: Object.values(ogLocale).filter((l) => l !== ogLocale[current]),
    },
    twitter: { card: "summary_large_image", title: t("title"), description: t("description") },
  };
}

export default async function MarketingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const plans = await getPlans(); // fetch is deduped with the Pricing section's call

  return (
    <>
      <JsonLd locale={locale} plans={plans} />
      <Hero />
      <Problem />
      <Inbox />
      <Pipeline />
      <Bento />
      <Automation />
      <AiAssistant />
      <Analytics />
      <Security />
      <CentralAsia />
      <Testimonials />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}
