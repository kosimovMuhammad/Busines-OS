import { InvoiceDetailContent } from "@/components/invoices/invoice-detail-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard module="invoicing">
      <InvoiceDetailContent id={id} />
    </RouteGuard>
  );
}
