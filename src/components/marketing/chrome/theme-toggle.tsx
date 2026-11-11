"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useTranslations } from "next-intl";

/**
 * Light/dark switch sharing next-themes with the dashboard. Both icons are rendered
 * and swapped by the `.dark` class, so server and client markup always match.
 */
export function ThemeToggle() {
  const t = useTranslations("landing.theme");
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label={t("toggle")}
      title={t("toggle")}
      className="flex size-9 items-center justify-center rounded-lg text-mk-muted transition-colors hover:bg-mk-s2 hover:text-mk-text"
    >
      <Sun aria-hidden className="hidden size-[18px] dark:block" strokeWidth={1.5} />
      <Moon aria-hidden className="size-[18px] dark:hidden" strokeWidth={1.5} />
    </button>
  );
}
