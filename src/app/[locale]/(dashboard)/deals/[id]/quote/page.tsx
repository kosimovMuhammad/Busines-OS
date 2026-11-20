import { RouteGuard } from "@/components/guards/route-guard";
import { DealQuote } from "@/components/sales/deal-quote";

export default async function DealQuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteGuard module="deals">
      <DealQuote dealId={id} />
    </RouteGuard>
  );
}
