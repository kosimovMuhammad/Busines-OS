import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { SessionsTab } from "@/components/settings/sessions-tab";
import { RouteGuard } from "@/components/guards/route-guard";

export default function SettingsSecurityPage() {
  return (
    <SettingsPageShell itemKey="sessions">
      <RouteGuard module="settingsSecurity">
        <SessionsTab />
      </RouteGuard>
    </SettingsPageShell>
  );
}
