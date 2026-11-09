import { Palette } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SettingsPageShell } from "@/components/settings/settings-page-shell";
import { EmptyState } from "@/components/shared/empty-state";

export default async function Page() {
  const common = await getTranslations("common");
  return (
    <SettingsPageShell itemKey="branding">
      <EmptyState icon={Palette} title={common("comingSoon")} />
    </SettingsPageShell>
  );
}
