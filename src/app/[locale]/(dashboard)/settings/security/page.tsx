import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { SessionsTab } from "@/components/settings/sessions-tab";
import { RouteGuard } from "@/components/guards/route-guard";
import { getAllowedRoles } from "@/lib/permissions/constants";

export default function SettingsSecurityPage() {
  return (
    <SettingsPageShell itemKey="sessions">
      <RouteGuard roles={getAllowedRoles("settingsSecurity")}>
        <SessionsTab />
      </RouteGuard>
    </SettingsPageShell>
  );
}
