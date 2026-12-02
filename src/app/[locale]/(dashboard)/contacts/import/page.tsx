import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/layout/page-header";
import { RouteGuard } from "@/components/guards/route-guard";
import { ContactImportWizard } from "@/components/contacts/contact-import-wizard";

export default async function ContactImportPage() {
  const t = await getTranslations("pages.contacts.importWizard");
  return (
    <RouteGuard module="contacts">
      <PageHeader title={t("title")} subtitle={t("subtitle")} />
      <ContactImportWizard />
    </RouteGuard>
  );
}
