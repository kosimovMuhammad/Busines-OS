import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { AuditLogTab } from "@/components/settings/audit-log-tab";

export default function Page() {
  return (
    <SettingsPageShell itemKey="auditLog">
      <RouteGuard module="settingsSecurity">
        <AuditLogTab />
      </RouteGuard>
    </SettingsPageShell>
  );
}
