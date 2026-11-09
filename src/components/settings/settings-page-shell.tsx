import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import type { SettingsItemKey } from "@/components/layout/nav-config";

// Shared page frame for settings sections: title/subtitle come from pages.settings.nav.items.<key>.
export async function SettingsPageShell({
  itemKey,
  children,
}: {
  itemKey: SettingsItemKey;
  children: React.ReactNode;
}) {
  const t = await getTranslations("pages.settings.nav.items");
  return (
    <>
      <PageHeader title={t(`${itemKey}.title`)} subtitle={t(`${itemKey}.subtitle`)} />
      {children}
    </>
  );
}
