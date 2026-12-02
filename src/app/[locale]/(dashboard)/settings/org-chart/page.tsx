import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { OrgChartTab } from "@/components/settings/org-chart-tab";

// Design H37: the org chart as its own page under "Team".
export default async function OrgChartPage() {
  const t = await getTranslations("nav");
  return (
    <RouteGuard module="settingsOrganization">
      <PageHeader title={t("orgChart")} />
      <OrgChartTab />
    </RouteGuard>
  );
}
