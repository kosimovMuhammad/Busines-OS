import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { InventoryContent } from "@/components/inventory/inventory-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function InventoryPage() {
  const t = await getTranslations("nav");

  return (
    <RouteGuard module="inventory">
      {/* design G31: the page is "Products" (stock and purchases have their own pages) */}
      <PageHeader title={t("inventory")} />
      <InventoryContent sections={["products", "categories", "suppliers"]} />
    </RouteGuard>
  );
}
