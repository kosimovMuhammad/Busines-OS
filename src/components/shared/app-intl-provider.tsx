import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";

/**
 * Full client-side messages for the app route groups. The [locale] layout only
 * passes `common` + `landing` (to keep the public landing page light); without a
 * `messages` prop this server-rendered provider inherits every message from
 * src/i18n/request.ts, as the [locale] layout used to.
 */
export async function AppIntlProvider({
  params,
  children,
}: {
  params: Promise<{ locale: string }>;
  children: React.ReactNode;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
