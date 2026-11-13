import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { RouteGuard } from "@/components/guards/route-guard";
import { PipelinesContent } from "@/components/settings/pipelines-content";

export default function Page() {
  return (
    <SettingsPageShell itemKey="pipelines">
      <RouteGuard module="settingsOrganization">
        <PipelinesContent />
      </RouteGuard>
    </SettingsPageShell>
  );
}
