import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { TemplatesTab } from "@/components/contracts/templates-tab";

// design E22: templates have their own page under Marketing (the same list as Contracts -> Templates)
export default async function TemplatesPage() {
  const t = await getTranslations("nav");
  const tt = await getTranslations("pages.templatesPage");
  return (
    <RouteGuard module="templates">
      <PageHeader title={t("templates")} subtitle={tt("subtitle")} />
      <TemplatesTab />
    </RouteGuard>
  );
}
