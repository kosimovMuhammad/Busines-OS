import { getTranslations } from "next-intl/server";
import type { Plan } from "@/lib/marketing/plans";
import { htmlLang, siteUrl } from "@/lib/marketing/site";
import { faqKeys } from "@/components/marketing/sections/faq";

/** SoftwareApplication + FAQPage structured data for the landing page. */
export async function JsonLd({ locale, plans }: { locale: string; plans: Plan[] }) {
  const t = await getTranslations({ locale, namespace: "landing" });
  const prices = plans.map((p) => p.priceMonthly);
  const currency = plans[0]?.currency ?? "TJS";
  const lang = htmlLang[locale as keyof typeof htmlLang] ?? locale;

  const data = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "Business OS",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: `${siteUrl}/${locale}`,
      inLanguage: lang,
      description: t("meta.description"),
      offers: {
        "@type": "AggregateOffer",
        priceCurrency: currency,
        lowPrice: Math.min(...prices),
        highPrice: Math.max(...prices),
        offerCount: plans.length,
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      inLanguage: lang,
      mainEntity: faqKeys.map((k) => ({
        "@type": "Question",
        name: t(`faq.${k}.q`),
        acceptedAnswer: { "@type": "Answer", text: t(`faq.${k}.a`) },
      })),
    },
  ];

  return (
    <script
      type="application/ld+json"
      // JSON.stringify output with "<" escaped so the content can't close the script tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}
