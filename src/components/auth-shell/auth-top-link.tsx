"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";

/** "No account? Register a company" on sign-in, "Already have an account? Sign in" elsewhere. */
export function AuthTopLink() {
  const t = useTranslations("auth.shell");
  const onLogin = usePathname().startsWith("/login");
  return (
    <span className="flex items-center gap-2 text-[12px] text-text-secondary">
      <span className="hidden sm:inline">{t(onLogin ? "noAccount" : "haveAccount")}</span>
      <Link
        href={onLogin ? "/register" : "/login"}
        className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 font-medium text-text-primary hover:bg-fill"
      >
        {t(onLogin ? "register" : "login")}
      </Link>
    </span>
  );
}
