import { Suspense } from "react";
import { RouteGuard } from "@/components/guards/route-guard";
import { Skeleton } from "@/components/ui/skeleton";
import { AiSection } from "@/components/ai/ai-section";

export default function Page() {
  return (
    <RouteGuard module="aiAssistant">
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-[10px]" />}>
        <AiSection section="assistant" />
      </Suspense>
    </RouteGuard>
  );
}
