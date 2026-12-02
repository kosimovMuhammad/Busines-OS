import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { PageTransition } from "@/components/layout/page-transition";
import { SessionProvider } from "@/components/shared/session-provider";
import { CallProvider } from "@/lib/calls/call-store";
import { CallOverlay } from "@/components/communications/call-ui";
import { PasswordNudgeBanner } from "@/components/shared/password-nudge-banner";
import { AppIntlProvider } from "@/components/shared/app-intl-provider";
import { AiDock } from "@/components/ai/ai-dock";

export default function DashboardLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <AppIntlProvider params={params}>
    <SessionProvider>
      <CallProvider>
      <div className="app-shell flex min-h-screen bg-background">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <div className="flex min-w-0 flex-1">
            <main className="min-w-0 flex-1 space-y-5 px-4 py-5 md:px-6">
              <PasswordNudgeBanner />
              <PageTransition>{children}</PageTransition>
            </main>
            <AiDock />
          </div>
        </div>
      </div>
        <CallOverlay />
      </CallProvider>
    </SessionProvider>
    </AppIntlProvider>
  );
}
