import { RouteGuard } from "@/components/guards/route-guard";
import { DealDetailContent } from "@/components/deals/detail/deal-detail-content";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <RouteGuard module="deals">
      <DealDetailContent id={id} />
    </RouteGuard>
  );
}
