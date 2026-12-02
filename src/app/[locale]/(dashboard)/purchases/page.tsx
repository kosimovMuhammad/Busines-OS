import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { InventoryContent } from "@/components/inventory/inventory-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function Page() {
  const t = await getTranslations("nav");
  const s = await getTranslations("pages.inventory.pages");
  return (
    <RouteGuard module="purchases">
      <PageHeader title={t("purchases")} subtitle={s("purchases")} />
      <InventoryContent sections={["purchaseOrders","suppliers"]} />
    </RouteGuard>
  );
}
