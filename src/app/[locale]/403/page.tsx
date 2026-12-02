import { ShieldAlert } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export default async function ForbiddenPage() {
  const t = await getTranslations("pages.forbidden");

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">

      <div className="relative z-10 w-full max-w-md rounded-[10px] border border-border-subtle bg-surface p-8 text-center">
        <div className="mx-auto mb-6 flex size-11 items-center justify-center rounded-[8px] bg-danger-bg text-danger">
          <ShieldAlert className="size-5" />
        </div>
        <h1 className="text-xl font-semibold text-text-primary">{t("title")}</h1>
        <p className="mt-2 text-sm text-text-secondary">{t("subtitle")}</p>

        <Link
          href="/dashboard"
          className="mt-6 flex h-9 w-full items-center justify-center rounded-md bg-accent-primary text-[13px] font-medium text-primary-foreground transition-colors hover:bg-accent-hover"
        >
          {t("backToDashboard")}
        </Link>
      </div>
    </div>
  );
}
