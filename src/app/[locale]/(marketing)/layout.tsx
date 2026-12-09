import { getTranslations, setRequestLocale } from "next-intl/server";
import { LandingNav } from "@/components/landing/nav";
import { LandingFooter } from "@/components/landing/sections";
import { Reveal } from "@/components/landing/reveal";
import { LpRoot } from "@/components/landing/theme";
import { jetbrainsMono, onest } from "@/lib/marketing/fonts";
import { htmlLang } from "@/lib/marketing/site";
import type { AppLocale } from "@/i18n/routing";
import "@/components/landing/landing.css";

export default async function MarketingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("lp.nav");

  return (
    // The root layout's <html lang> is shared with the app (and fixed to "en"), so the
    // page language is set here for screen readers, hyphenation and translation tools.
    <LpRoot lang={htmlLang[locale as AppLocale] ?? locale} className={`lp ${onest.variable} ${jetbrainsMono.variable}`}>
      <a href="#main" className="skip">
        {t("skip")}
      </a>
      <LandingNav />
      <main id="main" tabIndex={-1} style={{ outline: "none" }}>
        {children}
      </main>
      <LandingFooter />
      <Reveal />
    </LpRoot>
  );
}
