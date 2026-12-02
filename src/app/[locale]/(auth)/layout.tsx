import { AppIntlProvider } from "@/components/shared/app-intl-provider";
import { AuthShell } from "@/components/auth-shell/auth-shell";
import { htmlLang } from "@/lib/marketing/site";
import type { AppLocale } from "@/i18n/routing";

// Sign-in pages use the app's own Nexus OS tokens and Inter (not the landing page's styles).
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
      <div lang={htmlLang[locale as AppLocale] ?? locale} className="min-h-svh font-sans">
        <AuthShell>{children}</AuthShell>
      </div>
    </AppIntlProvider>
  );
}
