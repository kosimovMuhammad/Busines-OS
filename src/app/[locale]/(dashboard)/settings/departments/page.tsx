import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { DepartmentsSection } from "@/components/settings/departments-section";

export default function Page() {
  return (
    <SettingsPageShell itemKey="departments">
      <RouteGuard module="settingsOrganization">
        <DepartmentsSection />
      </RouteGuard>
    </SettingsPageShell>
  );
}
