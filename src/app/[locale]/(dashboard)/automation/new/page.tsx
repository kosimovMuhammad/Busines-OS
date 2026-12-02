import { Suspense } from "react";
import { RouteGuard } from "@/components/guards/route-guard";
import { RequireRole } from "@/components/shared/require-role";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkflowEditor } from "@/components/automation/workflow-editor";

// ?template=<key> pre-fills the editor from a ready-made scenario.
export default function NewAutomationPage() {
  return (
    <RouteGuard module="automation">
      <RequireRole roles={["Owner", "Admin"]}>
        <Suspense fallback={<Skeleton className="h-[40rem] w-full rounded-[10px]" />}>
          <WorkflowEditor />
        </Suspense>
      </RequireRole>
    </RouteGuard>
  );
}
