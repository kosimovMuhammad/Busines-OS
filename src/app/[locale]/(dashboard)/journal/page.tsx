import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { CommJournal } from "@/components/journal/comm-journal";

export default async function Page() {
  const t = await getTranslations("pages.journal");
  return (
    <RouteGuard module="commLog">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <CommJournal />
    </RouteGuard>
  );
}
