import { getTranslations } from "next-intl/server";
import { RouteGuard } from "@/components/guards/route-guard";
import { RequireRole } from "@/components/shared/require-role";
import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { SettingsRow } from "@/components/settings/settings-row";
import { ApiKeysTab } from "@/components/settings/api-keys-tab";
import { WebhooksTab } from "@/components/automation/webhooks-tab";

// Design I46, "Developers": API keys, then webhooks with their deliveries.
export default async function SettingsDevelopersPage() {
  const t = await getTranslations("pages.settings.developers");
  return (
    <SettingsPageShell itemKey="developers">
      <RequireRole roles={["Owner", "Admin"]}>
        <div className="max-w-5xl">
          <SettingsRow title={t("keys")} hint={t("keysHint")}>
            <ApiKeysTab />
          </SettingsRow>
          <RouteGuard module="automation">
            <SettingsRow title={t("webhooks")} hint={t("webhooksHint")}>
              <WebhooksTab />
            </SettingsRow>
          </RouteGuard>
        </div>
      </RequireRole>
    </SettingsPageShell>
  );
}
