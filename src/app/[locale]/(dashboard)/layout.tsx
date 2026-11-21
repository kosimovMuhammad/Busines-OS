import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { PageTransition } from "@/components/layout/page-transition";
import { SectionTabs } from "@/components/layout/section-tabs";
import { SessionProvider } from "@/components/shared/session-provider";
import { CallProvider } from "@/lib/calls/call-store";
import { CallOverlay } from "@/components/communications/call-ui";
import { PasswordNudgeBanner } from "@/components/shared/password-nudge-banner";
import { AppIntlProvider } from "@/components/shared/app-intl-provider";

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
          <main className="flex-1 space-y-6 p-4 md:p-8">
            <PasswordNudgeBanner />
            <SectionTabs />
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
      </div>
        <CallOverlay />
      </CallProvider>
    </SessionProvider>
    </AppIntlProvider>
  );
}
