import { Onest } from "next/font/google";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Header } from "@/components/marketing/chrome/header";
import { Footer } from "@/components/marketing/chrome/footer";
import { ThreadLine } from "@/components/marketing/decor/thread-line";
import { htmlLang } from "@/lib/marketing/site";
import type { AppLocale } from "@/i18n/routing";
import "./marketing.css";

// Display face. Unbounded / JetBrains Mono / Manrope lack the Tajik letters
// (ғ ӣ қ ӯ ҳ ҷ); Onest has them in its cyrillic-ext subset.
const onest = Onest({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-mk-display",
  display: "swap",
});

export default async function MarketingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing.a11y");

  return (
    // The root layout's <html lang> is shared with the app (and fixed to "en"), so the
    // page language is set here for screen readers, hyphenation and translation tools.
    <div
      lang={htmlLang[locale as AppLocale] ?? locale}
      className={`mk ${onest.variable} flex min-h-svh flex-col overflow-x-clip font-sans`}
    >
      <a
        href="#main"
        className="sr-only z-[60] rounded-md bg-mk-accent px-4 py-2 text-sm text-mk-on-accent focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
      >
        {t("skipToContent")}
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="relative flex-1 outline-none">
        <ThreadLine />
        {children}
      </main>
      <Footer />
    </div>
  );
}
