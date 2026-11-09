import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { DealDetailContent } from "@/components/deals/detail/deal-detail-content";
import { getAllowedRoles } from "@/lib/permissions/constants";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const t = await getTranslations("pages.deals.detail");

  return (
    <RouteGuard roles={getAllowedRoles("deals")}>
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <DealDetailContent id={id} />
    </RouteGuard>
  );
}
