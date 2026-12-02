import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { SecuritySettingsContent } from "@/components/settings/security-settings-content";
import { RouteGuard } from "@/components/guards/route-guard";

export default function SettingsSecurityPage() {
  return (
    <SettingsPageShell itemKey="sessions">
      <RouteGuard module="settingsSecurity">
        <SecuritySettingsContent />
      </RouteGuard>
    </SettingsPageShell>
  );
}
