"use client";

import { useTranslations } from "next-intl";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RequireRole } from "@/components/shared/require-role";
import { ProductsTab } from "./products-tab";
import { CategoriesTab } from "./categories-tab";
import { SuppliersTab } from "./suppliers-tab";
import { PurchaseOrdersTab } from "./purchase-orders-tab";
import { StockTab } from "./stock-tab";
import { ExpensesTab } from "./expenses-tab";

export type InventorySection = "products" | "categories" | "suppliers" | "purchaseOrders" | "stock" | "expenses";
const ALL: InventorySection[] = ["products", "categories", "suppliers", "purchaseOrders", "stock", "expenses"];
const PANEL: Record<InventorySection, () => React.ReactNode> = {
  products: () => <ProductsTab />,
  categories: () => <CategoriesTab />,
  suppliers: () => <SuppliersTab />,
  purchaseOrders: () => <PurchaseOrdersTab />,
  stock: () => <StockTab />,
  expenses: () => <ExpensesTab />,
};

// Design G: Products, Stock, Purchases and Expenses each have a page in the Finance menu; a page with one
// section shows it without tabs.
function InventoryInner({ sections }: { sections: InventorySection[] }) {
  const t = useTranslations("pages.inventory.tabs");
  if (sections.length === 1) return <>{PANEL[sections[0]]()}</>;
  return (
    <Tabs defaultValue={sections[0]}>
      <TabsList variant="line" className="w-full justify-start gap-4 border-b border-border-subtle">
        {sections.map((s) => (
          <TabsTrigger key={s} value={s}>
            {t(s)}
          </TabsTrigger>
        ))}
      </TabsList>
      {sections.map((s) => (
        <TabsContent key={s} value={s} className="mt-4">
          {PANEL[s]()}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function InventoryContent({ sections = ALL }: { sections?: InventorySection[] }) {
  return (
    <RequireRole roles={["Owner", "Admin", "Manager", "Sales", "ReadOnly"]}>
      <InventoryInner sections={sections} />
    </RequireRole>
  );
}
