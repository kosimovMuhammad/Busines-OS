import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { getAllowedRoles } from "@/lib/permissions/constants";
import { PipelinesContent } from "@/components/settings/pipelines-content";

export default function Page() {
  return (
    <SettingsPageShell itemKey="pipelines">
      <RouteGuard roles={getAllowedRoles("settingsOrganization")}>
        <PipelinesContent />
      </RouteGuard>
    </SettingsPageShell>
  );
}
