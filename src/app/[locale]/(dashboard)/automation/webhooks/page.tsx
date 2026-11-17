import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { AutomationContent } from "@/components/automation/automation-content";

export default async function AutomationWebhooksPage() {
  const t = await getTranslations("pages.automation.webhooksPage");

  return (
    <RouteGuard module="automation">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <AutomationContent />
    </RouteGuard>
  );
}
