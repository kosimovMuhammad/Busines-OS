import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { getAllowedRoles } from "@/lib/permissions/constants";
import { AuditLogTab } from "@/components/settings/audit-log-tab";

export default function Page() {
  return (
    <SettingsPageShell itemKey="auditLog">
      <RouteGuard roles={getAllowedRoles("settingsSecurity")}>
        <AuditLogTab />
      </RouteGuard>
    </SettingsPageShell>
  );
}
