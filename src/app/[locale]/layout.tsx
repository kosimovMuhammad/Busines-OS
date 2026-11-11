import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { ErrorToastSync } from "@/components/shared/error-toast-sync";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();

  // Only what every route needs on the client: `common` (ErrorToastSync and shared
  // UI) and `landing` (the public page's few client islands). The app route groups
  // — (dashboard), (auth), (onboarding) — wrap themselves in a provider with all
  // messages, so the public landing page doesn't ship ~300 KB of dashboard strings.
  const shared = { common: messages.common, landing: messages.landing };

  return (
    <NextIntlClientProvider messages={shared}>
      <ErrorToastSync />
      {children}
    </NextIntlClientProvider>
  );
}
