import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { InsightsOverview } from "@/components/insights/insights-overview";

// Every role reaches the landing page; each block inside checks the page it summarises.
export default async function InsightsPage() {
  const t = await getTranslations("insights");

  return (
    <RouteGuard module="dashboard">
      <div className="space-y-6">
        <PageHeader title={t("title")} subtitle={t("subtitle")} />
        <InsightsOverview />
      </div>
    </RouteGuard>
  );
}
