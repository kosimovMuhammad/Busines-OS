import { DealsBoard } from "@/components/deals/deals-board";
import { RouteGuard } from "@/components/guards/route-guard";

// The board draws its own header (title, pipeline, export, new deal).
export default function DealsPage() {
  return (
    <RouteGuard module="deals">
      <DealsBoard />
    </RouteGuard>
  );
}
