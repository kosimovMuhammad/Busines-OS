import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { ProfileSettingsContent } from "@/components/settings/profile-settings-content";

export default function Page() {
  return (
    <SettingsPageShell itemKey="accountSecurity">
        <ProfileSettingsContent />
    </SettingsPageShell>
  );
}
