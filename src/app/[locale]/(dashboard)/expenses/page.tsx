import { RouteGuard } from "@/components/guards/route-guard";
import { ExpensesPage } from "@/components/inventory/expenses-page";

export default function Page() {
  return (
    <RouteGuard module="expenses">
      <ExpensesPage />
    </RouteGuard>
  );
}
