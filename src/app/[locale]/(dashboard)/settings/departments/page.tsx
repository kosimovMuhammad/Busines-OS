import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { getAllowedRoles } from "@/lib/permissions/constants";
import { DepartmentsSection } from "@/components/settings/departments-section";

export default function Page() {
  return (
    <SettingsPageShell itemKey="departments">
      <RouteGuard roles={getAllowedRoles("settingsOrganization")}>
        <DepartmentsSection />
      </RouteGuard>
    </SettingsPageShell>
  );
}
