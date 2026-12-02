"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Bell, Building2, Code2, CreditCard, Gauge, Kanban, Link2, Palette, ScrollText, Search, Shield, User, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { useRole } from "@/lib/hooks/useRole";
import { useAppSelector } from "@/store/hooks";
import { selectIsPlatformAdmin } from "@/store/authSelectors";
import { settingsNavGroups } from "@/components/layout/nav-config";

/** design I41: an icon in front of each item */
const ICON: Partial<Record<string, LucideIcon>> = {
  profile: User,
  notifications: Bell,
  preferences: Palette,
  sessions: Shield,
  general: Building2,
  pipelines: Kanban,
  integrations: Link2,
  developers: Code2,
  plan: CreditCard,
  usage: Gauge,
  auditLog: ScrollText,
};

/** Opened from the sidebar's "Team" group (design H35–H38): no settings column there. */
const TEAM_PAGES = ["/settings/team", "/settings/organization", "/settings/org-chart", "/settings/roles", "/settings/branches", "/settings/departments"];

export function SettingsNav() {
  const t = useTranslations("pages.settings.nav");
  const tPage = useTranslations("pages.settings");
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

  if (TEAM_PAGES.some((p) => pathname.startsWith(p))) return null;

  return (
    <nav
      aria-label={t("search")}
      className="flex shrink-0 flex-col gap-3 border-b border-border-subtle bg-background px-3 py-4 lg:sticky lg:top-0 lg:h-[calc(100vh-52px)] lg:w-56 lg:overflow-y-auto lg:border-r lg:border-b-0"
    >
      <p className="px-2 text-[15px] font-semibold text-text-primary">{tPage("title")}</p>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-tertiary" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("search")}
          className="h-8 w-full rounded-md border border-border-strong bg-surface pr-3 pl-8 text-[13px] text-text-primary outline-none placeholder:text-text-tertiary focus:border-accent-primary"
        />
      </div>

      {groups.length === 0 && (
        <p className="px-3 py-2 text-[13px] text-text-tertiary">{t("noResults")}</p>
      )}

      {groups.map((group) => (
        <div key={group.key} className="flex flex-col gap-0.5">
          <p className="px-2 pb-1 text-[11px] font-medium text-text-tertiary">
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
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-[13px] transition-colors",
                  active
                    ? "bg-selected font-medium text-selected-ink"
                    : "text-text-secondary hover:bg-fill hover:text-text-primary"
                )}
              >
                {(() => {
                  const Icon = ICON[item.key];
                  return Icon ? <Icon className="size-3.5 shrink-0" strokeWidth={1.75} /> : null;
                })()}
                <span className="truncate">{t(`items.${item.key}.title`)}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
