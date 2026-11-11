import type { MetadataRoute } from "next";
import { htmlLang, locales, siteUrl } from "@/lib/marketing/site";

/** Only the public landing page is listed; everything else is behind sign-in. */
export default function sitemap(): MetadataRoute.Sitemap {
  const languages = Object.fromEntries(locales.map((l) => [htmlLang[l], `${siteUrl}/${l}`]));
  return locales.map((l) => ({
    url: `${siteUrl}/${l}`,
    changeFrequency: "monthly",
    priority: l === "ru" ? 1 : 0.8,
    alternates: { languages },
  }));
}
