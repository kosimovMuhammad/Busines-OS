import { RouteGuard } from "@/components/guards/route-guard";
import { RequireRole } from "@/components/shared/require-role";
import { AutomationList } from "@/components/automation/automation-list";
import { SettingsNav } from "@/components/settings/settings-nav";

// The list draws its own header (title, templates, new automation). It sits in the Settings frame
// because automation is listed under Settings; the editor pages keep the full width.
export default function AutomationPage() {
  return (
    <RouteGuard module="automation">
      <RequireRole roles={["Owner", "Admin"]}>
        <div className="flex flex-col gap-6 lg:flex-row">
          <SettingsNav />
          <div className="min-w-0 flex-1 space-y-6">
            <AutomationList />
          </div>
        </div>
      </RequireRole>
    </RouteGuard>
  );
}
