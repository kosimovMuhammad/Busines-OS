import { routing, type AppLocale } from "@/i18n/routing";

/** Public origin of the marketing site (canonical URLs, hreflang, OG). */
export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://localhost:5173"
).replace(/\/$/, "");

/** BCP 47 tags: the app's `tj` route segment is Tajik, whose language code is `tg`. */
export const htmlLang: Record<AppLocale, string> = {
  ru: "ru",
  tj: "tg",
  en: "en",
};

/** Number/date formatting locale for Intl (Intl has no `tj`). */
export function intlLocale(locale: string): string {
  return htmlLang[locale as AppLocale] ?? locale;
}

/** Short labels for the locale switcher (always shown in their own language). */
export const localeLabels: Record<AppLocale, { short: string; name: string }> = {
  ru: { short: "RU", name: "Русский" },
  tj: { short: "TJ", name: "Тоҷикӣ" },
  en: { short: "EN", name: "English" },
};

export const locales = routing.locales;

/** In-page sections linked from the header and footer, in page order. */
export const navSections = [
  { id: "inbox", key: "inbox" },
  { id: "pipeline", key: "pipeline" },
  { id: "automation", key: "automation" },
  { id: "ai", key: "ai" },
  { id: "pricing", key: "pricing" },
  { id: "faq", key: "faq" },
] as const;
