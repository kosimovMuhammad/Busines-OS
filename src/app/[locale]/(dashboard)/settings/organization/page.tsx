import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { OrganizationContent } from "@/components/settings/organization-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function SettingsOrganizationPage() {
  const t = await getTranslations("nav");

  return (
    <RouteGuard module="settingsOrganization">
      <PageHeader title={t("structure")} />
      <OrganizationContent />
    </RouteGuard>
  );
}
