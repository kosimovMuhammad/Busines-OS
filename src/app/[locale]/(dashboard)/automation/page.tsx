import { RouteGuard } from "@/components/guards/route-guard";
import { RequireRole } from "@/components/shared/require-role";
import { AutomationList } from "@/components/automation/automation-list";

// The list draws its own header (title, templates, new automation).
export default function AutomationPage() {
  return (
    <RouteGuard module="automation">
      <RequireRole roles={["Owner", "Admin"]}>
        <AutomationList />
      </RequireRole>
    </RouteGuard>
  );
}
