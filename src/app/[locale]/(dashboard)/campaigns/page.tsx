import { RouteGuard } from "@/components/guards/route-guard";
import { CampaignsContent } from "@/components/campaigns/campaigns-content";

export default function CampaignsPage() {
  return (
    <RouteGuard module="campaigns">
      <CampaignsContent />
    </RouteGuard>
  );
}
