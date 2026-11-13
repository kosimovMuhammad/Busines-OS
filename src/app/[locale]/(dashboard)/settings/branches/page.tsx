import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { BranchesSection } from "@/components/settings/branches-section";

export default function Page() {
  return (
    <SettingsPageShell itemKey="branches">
      <RouteGuard module="settingsOrganization">
        <BranchesSection />
      </RouteGuard>
    </SettingsPageShell>
  );
}
