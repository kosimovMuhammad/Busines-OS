import { AppIntlProvider } from "@/components/shared/app-intl-provider";
import { AuthShell } from "@/components/auth-shell/auth-shell";
import { onest } from "@/lib/marketing/fonts";
import { htmlLang } from "@/lib/marketing/site";
import type { AppLocale } from "@/i18n/routing";
// Shares the public pages' "Silk Road Ledger" tokens, girih and display font.
import "../(marketing)/marketing.css";

export default async function AuthLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  return (
    <AppIntlProvider params={params}>
      <div lang={htmlLang[locale as AppLocale] ?? locale} className={`mk ${onest.variable} min-h-svh font-sans`}>
        <AuthShell>{children}</AuthShell>
      </div>
    </AppIntlProvider>
  );
}
