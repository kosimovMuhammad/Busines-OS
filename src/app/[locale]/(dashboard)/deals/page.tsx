import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { DealsBoard } from "@/components/deals/deals-board";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function DealsPage() {
  const t = await getTranslations("pages.deals");

  return (
    <RouteGuard module="deals">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <DealsBoard />
    </RouteGuard>
  );
}
