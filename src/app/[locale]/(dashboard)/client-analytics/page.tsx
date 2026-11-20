import { RouteGuard } from "@/components/guards/route-guard";
import { ClientAnalyticsContent } from "@/components/client-analytics/client-analytics-content";

export default function ClientAnalyticsPage() {
  return (
    <RouteGuard module="clientAnalytics">
      <ClientAnalyticsContent />
    </RouteGuard>
  );
}
