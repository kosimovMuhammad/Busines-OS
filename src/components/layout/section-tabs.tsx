"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { useVisibleNav } from "./use-visible-nav";

/**
 * Tabs above a page that shares one menu item with others (Contacts | Companies, Tasks | Meetings,
 * Reports | Client analytics | Attendance). Each tab is its own URL; nothing shows for a single page.
 */
export function SectionTabs() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const entries = useVisibleNav();

  const item = entries
    .flatMap((e) => (e.kind === "link" ? [e.item] : e.group.items))
    .find((i) => i.tabs?.some((tab) => pathname.startsWith(tab.href)));
  if (!item?.tabs || item.tabs.length < 2) return null;

  return (
    <nav aria-label={t(item.titleKey ?? item.labelKey)} className="-mb-2 flex flex-wrap gap-1.5">
      {item.tabs.map((tab) => {
        const active = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors",
              active
                ? "bg-accent-primary text-white shadow-sm"
                : "border border-border-subtle bg-surface text-text-secondary hover:text-text-primary"
            )}
          >
            {t(tab.titleKey ?? tab.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
