import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { CallsContent } from "@/components/calls/calls-content";

export default async function Page() {
  const t = await getTranslations("pages.calls");
  return (
    <RouteGuard module="calls">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <CallsContent />
    </RouteGuard>
  );
}
