import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { InventoryContent } from "@/components/inventory/inventory-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function Page() {
  const t = await getTranslations("nav");
  const s = await getTranslations("pages.inventory.pages");
  return (
    <RouteGuard module="stock">
      <PageHeader title={t("stock")} subtitle={s("stock")} />
      <InventoryContent sections={["stock"]} />
    </RouteGuard>
  );
}
