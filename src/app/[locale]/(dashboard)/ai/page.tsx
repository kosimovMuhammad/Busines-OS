import { Suspense } from "react";
import { AiContent } from "@/components/ai/ai-content";
import { RouteGuard } from "@/components/guards/route-guard";
import { Skeleton } from "@/components/ui/skeleton";

// The hub draws its own header ("AI Hub" + the tool title), so no PageHeader here.
export default function AiPage() {
  return (
    <RouteGuard module="aiAssistant">
      {/* AiContent reads ?tool= via useSearchParams. */}
      <Suspense fallback={<Skeleton className="h-[32rem] w-full rounded-[10px]" />}>
        <AiContent />
      </Suspense>
    </RouteGuard>
  );
}
