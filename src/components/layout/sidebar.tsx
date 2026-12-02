"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, ChevronsUpDown, Menu, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { useAppSelector } from "@/store/hooks";
import { useGetCompanyQuery } from "@/lib/api/company.api";
import { useGetUnreadCountsQuery } from "@/lib/api/conversations.api";
import { useGetMyWorkDayQuery, hoursMinutes } from "@/lib/api/attendance.api";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { navEntries, navItemMatches, type NavEntry, type NavGroup, type NavItem } from "./nav-config";
import { useVisibleNav } from "./use-visible-nav";
import { WorkDayWidget } from "@/components/attendance/work-day-widget";
import { useSidebarCollapsed } from "./sidebar-state";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { UserMenu } from "./user-menu";
import { TEAM_PAGES } from "./breadcrumbs";

// Nexus OS sidebar (design/claude-design "1 - App Shell"): 240px, flush to the edge, 1px line on the
// right, 32px rows, one indigo "selected" fill. Collapses to 56px icons.

const rowBase =
  "group flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] transition-colors duration-100";
const rowIdle = "text-text-secondary hover:bg-fill hover:text-text-primary";
const rowActive = "bg-selected font-medium text-selected-ink";

function useInboxUnread(): number {
  const { data } = useGetUnreadCountsQuery(undefined, { pollingInterval: 60_000 });
  return data?.totalConversations ?? 0;
}

function NavLink({ item, collapsed, badge }: { item: NavItem; collapsed: boolean; badge?: number }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const aiEnabled = useAiFeatureEnabled();
  if (item.requiresAiFeature && !aiEnabled) return null;
  const active = navItemMatches(item, pathname);
  const Icon = item.icon;
  const label = t(item.titleKey ?? item.labelKey);

  return (
    <Link
      href={item.href}
      title={collapsed ? label : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(rowBase, active ? rowActive : rowIdle, collapsed && "relative justify-center px-0")}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-selected-ink" : "text-text-secondary group-hover:text-text-primary")} strokeWidth={1.75} />
      {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!!badge && badge > 0 &&
        (collapsed ? (
          <span className="absolute top-0.5 right-1.5 min-w-4 rounded-full bg-accent-primary px-1 text-center text-[10px] leading-4 font-medium text-primary-foreground">
            {badge > 99 ? "99+" : badge}
          </span>
        ) : (
          <span className="rounded-full bg-accent-primary px-1.5 text-[11px] leading-[18px] font-medium text-primary-foreground tabular-nums">
            {badge > 99 ? "99+" : badge}
          </span>
        ))}
    </Link>
  );
}

function NavGroupSection({
  group,
  collapsed,
  expanded,
  onToggle,
}: {
  group: NavGroup;
  collapsed: boolean;
  expanded: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const aiEnabled = useAiFeatureEnabled();
  const items = group.items.filter((i) => !i.requiresAiFeature || aiEnabled);
  if (items.length === 0) return null;
  const onOwnPage = !!group.href && pathname.startsWith(group.href);
  const hasActive = onOwnPage || items.some((i) => navItemMatches(i, pathname));

  if (collapsed) {
    return (
      <>
        {items.map((item) => (
          <NavLink key={item.href} item={item} collapsed />
        ))}
      </>
    );
  }

  return (
    <div>
      <div className="flex items-center">
        {group.href ? (
          <Link
            href={group.href}
            className={cn(
              "flex h-7 min-w-0 flex-1 items-center rounded-md px-2.5 text-[12px] font-medium transition-colors",
              onOwnPage ? "text-selected-ink" : "text-text-secondary hover:text-text-primary",
            )}
          >
            <span className="truncate">{t(group.titleKey)}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            className={cn(
              "flex h-7 min-w-0 flex-1 items-center rounded-md px-2.5 text-left text-[12px] font-medium transition-colors",
              hasActive && !expanded ? "text-selected-ink" : "text-text-secondary hover:text-text-primary",
            )}
          >
            <span className="truncate">{t(group.titleKey)}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggle}
          aria-label={t(group.titleKey)}
          aria-expanded={expanded}
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-text-faint hover:bg-fill hover:text-text-secondary"
        >
          <ChevronRight className={cn("size-3.5 transition-transform duration-150", expanded && "rotate-90")} />
        </button>
      </div>
      {expanded && (
        <div className="space-y-px pb-1">
          {items.map((item) => (
            <NavLink key={item.href} item={item} collapsed={false} />
          ))}
        </div>
      )}
    </div>
  );
}

function NavList({ entries, collapsed }: { entries: NavEntry[]; collapsed: boolean }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const unread = useInboxUnread();
  const [expanded, setExpanded] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const entry of navEntries) {
      if (entry.kind === "group") {
        initial[entry.group.key] =
          (!!entry.group.href && pathname.startsWith(entry.group.href)) ||
          entry.group.items.some((item) => navItemMatches(item, pathname));
      }
    }
    return initial;
  });

  return (
    <nav className={cn("no-scrollbar flex-1 space-y-px overflow-y-auto py-2", collapsed ? "px-2" : "px-2")}>
      {entries.map((entry, i) => {
        if (entry.kind === "section") {
          return collapsed ? (
            <div key={`s${i}`} className="mx-2 my-2 h-px bg-border-subtle" />
          ) : (
            <div key={`s${i}`} className="px-2.5 pt-4 pb-1 text-[11px] font-medium text-text-faint">
              {t(entry.titleKey)}
            </div>
          );
        }
        if (entry.kind === "link") {
          return (
            <NavLink
              key={entry.item.href}
              item={entry.item}
              collapsed={collapsed}
              badge={entry.item.href === "/communications" ? unread : undefined}
            />
          );
        }
        const prev = entries[i - 1];
        return (
          <div key={entry.group.key} className={cn(prev?.kind !== "group" && !collapsed && "pt-3")}>
            <NavGroupSection
              group={entry.group}
              collapsed={collapsed}
              expanded={collapsed || !!expanded[entry.group.key]}
              onToggle={() => setExpanded((p) => ({ ...p, [entry.group.key]: !p[entry.group.key] }))}
            />
          </div>
        );
      })}
    </nav>
  );
}

function initials(name: string) {
  return Array.from(name.trim())
    .filter((_, i, a) => i === 0 || a[i - 1] === " ")
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function Workspace({ collapsed }: { collapsed: boolean }) {
  const brand = useTranslations("brand");
  const nav = useTranslations("nav");
  const stored = useAppSelector((s) => s.auth.company);
  const { data: fetched } = useGetCompanyQuery();
  const company = fetched ?? stored;
  const name = company?.name || brand("name");
  // design S1: "city · main branch" under the company name
  const { data: branches } = useGetBranchesQuery();
  const hq = branches?.find((b) => b.isHeadquarters) ?? (branches?.length === 1 ? branches[0] : undefined);
  const subtitle = hq ? [hq.city, nav("mainBranch")].filter(Boolean).join(" · ") : company?.industry || brand("tagline");
  return (
    <div className={cn("flex h-[52px] shrink-0 items-center gap-2.5 border-b border-border-subtle", collapsed ? "justify-center px-2" : "px-3")}>
      <div className="flex size-6 shrink-0 items-center justify-center rounded-md bg-text-primary text-[12px] font-semibold text-background">
        {Array.from(name)[0]?.toUpperCase()}
      </div>
      {!collapsed && (
        <>
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[13px] font-semibold text-text-primary">{name}</div>
            <div className="truncate text-[11px] text-text-secondary">{subtitle}</div>
          </div>
          <ChevronsUpDown className="size-3.5 shrink-0 text-text-faint" />
        </>
      )}
    </div>
  );
}

function UserBlock({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("attendance.widget");
  const user = useAppSelector((s) => s.auth.user);
  const { data } = useGetMyWorkDayQuery(undefined, { pollingInterval: 5 * 60_000 });
  if (!user) return null;
  const day = data?.today ?? null;
  const dot = day?.status === "working" ? "bg-success" : day?.status === "paused" ? "bg-warning" : "bg-text-faint";
  const status = day ? `${t(`status.${day.status}`)} · ${hoursMinutes(day.workedMinutes)}` : user.email;

  return (
    <div className={cn("flex items-center gap-1 border-t border-border-subtle py-2", collapsed ? "justify-center px-2" : "px-2")}>
    {/* click the name: profile or sign out */}
    <UserMenu
      title={collapsed ? user.name : undefined}
      className={cn("flex min-w-0 flex-1 items-center gap-2.5 rounded-md py-1 text-left hover:bg-fill", collapsed ? "justify-center" : "px-1.5")}
    >
      <span className="relative shrink-0">
        {user.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- user avatar from storage
          <img src={user.avatarUrl} alt="" className="size-7 rounded-full object-cover" />
        ) : (
          <span className="flex size-7 items-center justify-center rounded-full bg-acc-100 text-[10px] font-semibold text-selected-ink">
            {initials(user.name)}
          </span>
        )}
        <span className={cn("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-background", dot)} />
      </span>
      {!collapsed && (
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-[13px] font-medium text-text-primary">{user.name}</span>
          <span className="block truncate text-[11px] text-text-secondary tabular-nums">{status}</span>
        </span>
      )}
    </UserMenu>
      {!collapsed && <WorkDayWidget compact />}
    </div>
  );
}

function SettingsLink({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const active = pathname.startsWith("/settings") && !TEAM_PAGES.some((p) => pathname.startsWith(p));
  return (
    <div className="px-2 pb-2">
      <Link
        href="/settings"
        title={collapsed ? t("settings") : undefined}
        className={cn(rowBase, active ? rowActive : rowIdle, collapsed && "justify-center px-0")}
      >
        <Settings className="size-4 shrink-0" strokeWidth={1.75} />
        {!collapsed && <span className="truncate">{t("settings")}</span>}
      </Link>
    </div>
  );
}

export function Sidebar() {
  const [collapsed] = useSidebarCollapsed();
  const entries = useVisibleNav();

  return (
    <aside
      className={cn(
        "app-sidebar sticky top-0 hidden h-screen shrink-0 flex-col border-r border-border-subtle bg-background transition-[width] duration-200 md:flex",
        collapsed ? "w-14" : "w-60",
      )}
      data-collapsed={collapsed || undefined}
    >
      <Workspace collapsed={collapsed} />
      <NavList entries={entries} collapsed={collapsed} />
      <SettingsLink collapsed={collapsed} />
      <UserBlock collapsed={collapsed} />
    </aside>
  );
}

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const t = useTranslations("nav");
  const pathname = usePathname();
  const entries = useVisibleNav();

  // Close the drawer on navigation so it doesn't stay open over the new page.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("openMenu")}
        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border-subtle text-text-secondary transition-colors hover:text-text-primary md:hidden"
      >
        <Menu className="size-4" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="flex w-60 flex-col gap-0 bg-background p-0">
          <Workspace collapsed={false} />
          <NavList entries={entries} collapsed={false} />
          <SettingsLink collapsed={false} />
          <UserBlock collapsed={false} />
        </SheetContent>
      </Sheet>
    </>
  );
}
