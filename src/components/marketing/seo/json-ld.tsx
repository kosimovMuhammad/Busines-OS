import { getTranslations } from "next-intl/server";
import type { Plan } from "@/lib/marketing/plans";
import { htmlLang, siteUrl } from "@/lib/marketing/site";

/** SoftwareApplication + FAQPage structured data for the landing page. */
export async function JsonLd({ locale, plans }: { locale: string; plans: Plan[] }) {
  const t = await getTranslations({ locale, namespace: "landing" });
  const tLp = await getTranslations({ locale, namespace: "lp" });
  const faq = tLp.raw("faq.items") as [string, string][];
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
      mainEntity: faq.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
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
