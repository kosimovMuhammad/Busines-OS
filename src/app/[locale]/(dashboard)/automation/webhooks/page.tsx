import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { AutomationContent } from "@/components/automation/automation-content";
import { SettingsNav } from "@/components/settings/settings-nav";

export default async function AutomationWebhooksPage() {
  const t = await getTranslations("pages.automation.webhooksPage");

  return (
    <RouteGuard module="automation">
      <div className="flex flex-col gap-6 lg:flex-row">
        <SettingsNav />
        <div className="min-w-0 flex-1 space-y-6">
          <PageHeader title={t("title")} subtitle={t("subtitle")} />
          <AutomationContent />
        </div>
      </div>
    </RouteGuard>
  );
}
