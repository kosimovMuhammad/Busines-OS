import { SessionProvider } from "@/components/shared/session-provider";
import { AppIntlProvider } from "@/components/shared/app-intl-provider";

// Signed-in pages that live outside the dashboard chrome (no sidebar/topbar), e.g. /welcome where an
// invited person fills in their profile before they can work. SessionProvider restores the session and
// sends anyone not signed in to /login.
export default function OnboardingLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <AppIntlProvider params={params}>
      <SessionProvider>
        <div className="relative flex min-h-screen w-full items-center justify-center overflow-y-auto bg-background px-4 py-10">
          <div className="relative z-10 w-full">{children}</div>
        </div>
      </SessionProvider>
    </AppIntlProvider>
  );
}
