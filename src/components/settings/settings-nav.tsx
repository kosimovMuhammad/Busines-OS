"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { useRole } from "@/lib/hooks/useRole";
import { useAppSelector } from "@/store/hooks";
import { selectIsPlatformAdmin } from "@/store/authSelectors";
import { settingsNavGroups } from "@/components/layout/nav-config";

export function SettingsNav() {
  const t = useTranslations("pages.settings.nav");
  const pathname = usePathname();
  const { hasRole } = useRole();
  const isPlatformAdmin = useAppSelector(selectIsPlatformAdmin);
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return settingsNavGroups
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => {
          if (item.platformAdminOnly && !isPlatformAdmin) return false;
          if (item.roles && !hasRole([...item.roles])) return false;
          if (!q) return true;
          const haystack = `${t(`items.${item.key}.title`)} ${t(`groups.${group.key}`)}`;
          return haystack.toLowerCase().includes(q);
        }),
      }))
      .filter((group) => group.items.length > 0);
  }, [query, hasRole, isPlatformAdmin, t]);

  return (
    <nav
      aria-label={t("search")}
      className="flex shrink-0 flex-col gap-4 rounded-3xl border border-border-subtle bg-surface-elevated p-3 lg:w-64"
    >
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-tertiary" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          className="h-10 w-full rounded-2xl border border-border-subtle bg-surface pr-3 pl-9 text-[13px] text-text-primary outline-none placeholder:text-text-tertiary focus:border-accent-primary"
        />
      </div>

      {groups.length === 0 && (
        <p className="px-3 py-2 text-[13px] text-text-tertiary">{t("noResults")}</p>
      )}

      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-0.5">
          <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-text-tertiary">
            {t(`groups.${group.key}`)}
          </p>
          {group.items.map((item) => {
            // "/settings" is only itself; other entries also own their sub-pages (/automation/webhooks)
            const active = pathname === item.href || (item.href !== "/settings" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-xl px-3 py-2 text-[14px] font-medium transition-all",
                  active
                    ? "bg-surface text-accent-primary shadow-sm"
                    : "text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5"
                )}
              >
                <span className="truncate">{t(`items.${item.key}.title`)}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
