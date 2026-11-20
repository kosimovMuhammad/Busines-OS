import { NextIntlClientProvider } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";

// Pages anyone can open without signing in (a website form, possibly inside an iframe on a client's site).
// Only the strings they need are sent to the browser.
export default async function PublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const messages = await getMessages();
  return <NextIntlClientProvider messages={{ publicForm: messages.publicForm, publicBooking: messages.publicBooking }}>{children}</NextIntlClientProvider>;
}
