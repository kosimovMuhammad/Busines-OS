import { Suspense } from "react";
import { RouteGuard } from "@/components/guards/route-guard";
import { RequireRole } from "@/components/shared/require-role";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkflowEditor } from "@/components/automation/workflow-editor";

export default async function AutomationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <RouteGuard module="automation">
      <RequireRole roles={["Owner", "Admin"]}>
        <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-[10px]" />}>
          <WorkflowEditor key={id} workflowId={id} />
        </Suspense>
      </RequireRole>
    </RouteGuard>
  );
}
