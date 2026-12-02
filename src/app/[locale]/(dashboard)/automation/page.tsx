import { RouteGuard } from "@/components/guards/route-guard";
import { RequireRole } from "@/components/shared/require-role";
import { AutomationList } from "@/components/automation/automation-list";

// Design E24a: automation is a Marketing page of its own (not inside the Settings frame).
export default function AutomationPage() {
  return (
    <RouteGuard module="automation">
      <RequireRole roles={["Owner", "Admin"]}>
        <AutomationList />
      </RequireRole>
    </RouteGuard>
  );
}
