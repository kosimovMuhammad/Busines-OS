import { RouteGuard } from "@/components/guards/route-guard";
import { InvoicePrint } from "@/components/sales/invoice-print";

export default async function InvoicePrintPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteGuard module="invoicing">
      <InvoicePrint id={id} />
    </RouteGuard>
  );
}
