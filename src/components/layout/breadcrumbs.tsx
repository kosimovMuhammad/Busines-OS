"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { navItemMatches, type NavGroupLabelKey, type NavItem } from "./nav-config";
import { useVisibleNav } from "./use-visible-nav";

type Crumb = { label: string; href?: string };

/** Team screens live under /settings but belong to the sidebar's "Команда" group. */
export const TEAM_PAGES = ["/settings/team", "/settings/organization", "/settings/org-chart", "/settings/roles", "/settings/branches", "/settings/departments"];

/** "CRM / Contacts" in the top bar, from the menu the user sees. A detail page links back to its list. */
export function Breadcrumbs() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const entries = useVisibleNav();

  const crumbs: Crumb[] = [];
  if (pathname.startsWith("/settings") && !TEAM_PAGES.some((p) => pathname.startsWith(p))) {
    crumbs.push({ label: t("settings"), href: "/settings" });
  } else {
    let section: NavGroupLabelKey | null = null;
    let found: { item: NavItem; parent: NavGroupLabelKey | null; parentHref?: string } | null = null;
    for (const e of entries) {
      if (e.kind === "section") section = e.titleKey;
      else if (e.kind === "link" && navItemMatches(e.item, pathname)) {
        found = { item: e.item, parent: section };
        break;
      } else if (e.kind === "group") {
        if (e.group.href && pathname.startsWith(e.group.href)) {
          crumbs.push({ label: t(e.group.titleKey), href: e.group.href });
          break;
        }
        const item = e.group.items.find((i) => navItemMatches(i, pathname));
        if (item) {
          found = { item, parent: e.group.titleKey, parentHref: e.group.href };
          break;
        }
      }
    }
    if (found) {
      if (found.parent) crumbs.push({ label: t(found.parent), href: found.parentHref });
      crumbs.push({ label: t(found.item.titleKey ?? found.item.labelKey), href: found.item.href });
    }
  }
  if (crumbs.length === 0) return <div className="min-w-0 flex-1" />;

  return (
    <nav aria-label="breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px]">
      {crumbs.map((c, i) => {
        const last = i === crumbs.length - 1;
        const onPage = last && c.href === pathname;
        const cls = cn("truncate", last ? "font-medium text-text-primary" : "text-text-secondary");
        return (
          <span key={i} className={cn("flex min-w-0 items-center gap-1.5", !last && "hidden sm:flex")}>
            {c.href && !onPage ? (
              <Link href={c.href} className={cn(cls, "hover:text-text-primary")}>
                {c.label}
              </Link>
            ) : (
              <span className={cls} aria-current={onPage ? "page" : undefined}>
                {c.label}
              </span>
            )}
            {!last && <span className="text-text-faint">/</span>}
          </span>
        );
      })}
    </nav>
  );
}
