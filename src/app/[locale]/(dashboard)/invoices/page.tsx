import { FinanceContent } from "@/components/finance/finance-content";
import { RouteGuard } from "@/components/guards/route-guard";

// Finance: invoices and expenses. The page draws its own header (its buttons open dialogs).
export default function InvoicesPage() {
  return (
    <RouteGuard module="invoicing">
      <FinanceContent />
    </RouteGuard>
  );
}
