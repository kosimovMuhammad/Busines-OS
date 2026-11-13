import { ContractDetailContent } from "@/components/contracts/contract-detail-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default async function ContractDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard module="contracts">
      <ContractDetailContent id={id} />
    </RouteGuard>
  );
}
