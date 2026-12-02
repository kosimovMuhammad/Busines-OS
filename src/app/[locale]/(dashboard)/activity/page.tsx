import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { ActivityContent } from "@/components/activity/activity-content";

export default async function Page() {
  const t = await getTranslations("pages.activity");
  return (
    <RouteGuard module="activityLog">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <ActivityContent />
    </RouteGuard>
  );
}
