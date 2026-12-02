import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { CompanySettingsContent } from "@/components/settings/company-settings-content";

// Design I44: the company page (title from the settings menu, "Компания").
export default function SettingsPage() {
  return (
    <SettingsPageShell itemKey="general">
      <CompanySettingsContent />
    </SettingsPageShell>
  );
}
