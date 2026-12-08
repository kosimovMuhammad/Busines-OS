import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Hero } from "@/components/landing/hero";
import { Branches } from "@/components/landing/branches";
import { InboxStory } from "@/components/landing/inbox-story";
import { Faq, Pricing } from "@/components/landing/pricing";
import {
  Ai,
  Automation,
  ChannelStrip,
  Crm,
  FinalCta,
  Leads,
  Money,
  Problem,
  Roles,
  Start,
} from "@/components/landing/sections";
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
  const plans = await getPlans();

  // The three paid plans fill the Start / Pro / Business cards of the design.
  const paid = plans
    .filter((p) => p.isActive && p.priceMonthly > 0)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 3)
    .map((p) => ({ name: p.name, monthly: p.priceMonthly, yearly: p.priceYearly }));

  return (
    <>
      <JsonLd locale={locale} plans={plans} />
      <Hero />
      <ChannelStrip />
      <Problem />
      <Branches />
      <InboxStory />
      <Crm />
      <Ai />
      <Automation />
      <Money />
      <Leads />
      <Roles />
      <Start />
      <Pricing plans={paid} />
      <Faq />
      <FinalCta />
    </>
  );
}
