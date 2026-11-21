"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Layers,
  Menu,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Link, usePathname } from "@/i18n/navigation";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import {
  navEntries,
  navItemMatches,
  type NavGroup,
  type NavItem,
} from "./nav-config";
import { useVisibleNav } from "./use-visible-nav";
import { AppGirih } from "./app-girih";

function NavLink({
  item,
  collapsed,
  title,
}: {
  item: NavItem;
  collapsed: boolean;
  title?: string;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const active = navItemMatches(item, pathname);
  const Icon = item.icon;
  const aiEnabled = useAiFeatureEnabled();

  if (item.requiresAiFeature && !aiEnabled) return null;

  return (
    <Link
      href={item.href}
      title={
        collapsed ? (title ?? t(item.titleKey ?? item.labelKey)) : undefined
      }
      className={cn(
        "group relative flex items-center gap-3 rounded-2xl px-4 py-3 text-[14px] font-medium transition-all mx-3",
        collapsed && "justify-center px-0 mx-2",
        active
          ? "bg-surface text-accent-text shadow-sm"
          : "text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5",
      )}
    >
      <Icon className="size-5 shrink-0" />
      {!collapsed && (
        <span className="truncate">{t(item.titleKey ?? item.labelKey)}</span>
      )}
    </Link>
  );
}

function NavGroupSection({
  group,
  collapsed,
  expanded,
  onToggle,
  onOpen,
}: {
  group: NavGroup;
  collapsed: boolean;
  expanded: boolean;
  onToggle: () => void;
  /** A group with its own page: unfold it when that page is opened. */
  onOpen?: () => void;
}) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const Icon = group.icon;
  const hasActiveChild = group.items.some((item) =>
    navItemMatches(item, pathname),
  );

  const onOwnPage = !!group.href && pathname.startsWith(group.href);

  if (collapsed) {
    return (
      <>
        {group.href && (
          <NavLink
            item={{ href: group.href, labelKey: "reports", icon: group.icon }}
            collapsed
            title={t(group.titleKey)}
          />
        )}
        {group.items.map((item) => (
          <NavLink key={item.href} item={item} collapsed={collapsed} />
        ))}
      </>
    );
  }

  const chevron = (
    <ChevronDown
      className={cn(
        "size-4 shrink-0 transition-transform",
        (hasActiveChild && !expanded) || onOwnPage
          ? "text-accent-text"
          : "text-text-tertiary",
        !expanded && "-rotate-90",
      )}
    />
  );

  return (
    <div>
      {group.href ? (
        // the title opens the summary page; the arrow beside it only folds the group
        <div className="relative mx-3 w-[calc(100%-24px)]">
          <Link
            href={group.href}
            onClick={onOpen}
            aria-current={onOwnPage ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-2xl py-3 pr-11 pl-4 text-[14px] font-medium transition-all",
              onOwnPage || (hasActiveChild && !expanded)
                ? "bg-surface text-accent-text shadow-sm"
                : hasActiveChild
                  ? "font-semibold text-text-primary hover:bg-black/5 dark:hover:bg-white/5"
                  : "text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5",
            )}
          >
            <Icon className="size-5 shrink-0" />
            <span className="truncate">{t(group.titleKey)}</span>
          </Link>
          <button
            type="button"
            onClick={onToggle}
            aria-label={t(group.titleKey)}
            aria-expanded={expanded}
            className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-xl"
          >
            {chevron}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "group relative mx-3 flex items-center justify-between rounded-2xl px-4 py-3 text-[14px] font-medium transition-all",
            "w-[calc(100%-24px)]",
            // same pill as an open top-level page while the group is folded; when open, the pill moves to the sub-page
            hasActiveChild && !expanded
              ? "bg-surface text-accent-text shadow-sm"
              : hasActiveChild
                ? "font-semibold text-text-primary hover:bg-black/5 dark:hover:bg-white/5"
                : "text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5",
          )}
        >
          <span className="flex min-w-0 items-center gap-3">
            <Icon className="size-5 shrink-0" />
            <span className="truncate">{t(group.titleKey)}</span>
          </span>
          {chevron}
        </button>
      )}
      {expanded && (
        <div className="ml-[27px] mt-0.5 space-y-0.5 border-l border-border-subtle pb-1 pl-4">
          {group.items.map((item) => {
            const active = navItemMatches(item, pathname);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "block truncate rounded-lg px-3 py-2 text-[13px] transition-colors",
                  active
                    ? "bg-surface font-medium text-accent-text shadow-sm"
                    : "text-text-tertiary hover:text-text-primary",
                )}
              >
                {t(item.titleKey ?? item.labelKey)}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SettingsNavSection({ collapsed }: { collapsed: boolean }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  // automation is listed under Settings
  const settingsActive =
    pathname.startsWith("/settings") || pathname.startsWith("/automation");

  return (
    <Link
      href="/settings"
      title={collapsed ? t("settings") : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-2xl px-4 py-3 text-[14px] font-medium transition-all mx-3",
        collapsed && "justify-center px-0 mx-2",
        settingsActive
          ? "bg-accent-gradient glow-accent text-white"
          : "text-text-secondary hover:bg-black/5 hover:text-text-primary dark:hover:bg-white/5",
      )}
    >
      <Settings className="size-[18px] shrink-0" />
      {!collapsed && <span className="truncate">{t("settings")}</span>}
    </Link>
  );
}

export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const t = useTranslations("nav");
  const brand = useTranslations("brand");
  const pathname = usePathname();
  const visibleNavEntries = useVisibleNav();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      for (const entry of navEntries) {
        if (entry.kind === "group") {
          initial[entry.group.key] =
            (!!entry.group.href && pathname.startsWith(entry.group.href)) ||
            entry.group.items.some((item) => navItemMatches(item, pathname));
        }
      }
      return initial;
    },
  );

  const toggleGroup = (key: string) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  const openGroup = (key: string) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: true }));

  return (
    <aside
      className={cn(
        "app-sidebar sticky top-3 ml-3 my-3 hidden h-[calc(100vh-24px)] shrink-0 flex-col rounded-3xl bg-surface-elevated border border-border-subtle transition-[width] duration-200 md:flex isolate overflow-hidden",
        collapsed ? "w-19" : "w-[260px]",
      )}
      data-collapsed={collapsed || undefined}
    >
      {/* Girih as on the public pages, in the empty lower part of the sidebar,
          fading out before the menu items. On/off and colour: Settings → Preferences. */}
      <AppGirih
        id="app-sidebar-girih"
        place="sidebar"
        className="-z-10"
        mask="linear-gradient(to top, #000 0%, rgba(0,0,0,0.55) 30%, transparent 60%)"
      />
      <div
        className={cn(
          "flex items-center gap-3 px-6 py-6",
          collapsed && "justify-center px-0",
        )}
      >
        <div className="bg-accent-gradient flex size-9 shrink-0 items-center justify-center rounded-xl text-white">
          <Layers className="size-5" />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-lg font-semibold text-text-primary">
              {brand("name")}
            </div>
            <div className="truncate text-[10px] font-medium tracking-widest text-text-tertiary uppercase">
              {brand("tagline")}
            </div>
          </div>
        )}
      </div>

      <nav
        className={cn(
          "no-scrollbar flex-1 overflow-y-auto px-3",
          collapsed ? "space-y-1" : "space-y-0.5",
        )}
      >
        {visibleNavEntries.map((entry) =>
          entry.kind === "link" ? (
            <NavLink
              key={entry.item.href}
              item={entry.item}
              collapsed={collapsed}
            />
          ) : (
            <NavGroupSection
              key={entry.group.key}
              group={entry.group}
              collapsed={collapsed}
              expanded={collapsed ? true : !!expandedGroups[entry.group.key]}
              onToggle={() => toggleGroup(entry.group.key)}
              onOpen={() => openGroup(entry.group.key)}
            />
          ),
        )}
      </nav>

      <div className="space-y-1 p-3">
        <SettingsNavSection collapsed={collapsed} />

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs text-text-tertiary transition-colors hover:bg-surface-elevated hover:text-text-secondary"
        >
          {collapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <>
              <ChevronLeft className="size-4" />
              <span>{t("collapse")}</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const t = useTranslations("nav");
  const brand = useTranslations("brand");
  const pathname = usePathname();
  const visibleNavEntries = useVisibleNav();
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => {
      const initial: Record<string, boolean> = {};
      for (const entry of navEntries) {
        if (entry.kind === "group") {
          initial[entry.group.key] =
            (!!entry.group.href && pathname.startsWith(entry.group.href)) ||
            entry.group.items.some((item) => navItemMatches(item, pathname));
        }
      }
      return initial;
    },
  );

  const toggleGroup = (key: string) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  const openGroup = (key: string) =>
    setExpandedGroups((prev) => ({ ...prev, [key]: true }));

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
        className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-border-subtle text-text-secondary transition-colors hover:text-text-primary md:hidden"
      >
        <Menu className="size-5" />
      </button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="flex flex-col gap-0 bg-surface-elevated p-0"
        >
          <div className="flex items-center gap-3 px-6 py-6">
            <div className="bg-accent-gradient flex size-9 shrink-0 items-center justify-center rounded-xl text-white">
              <Layers className="size-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-lg font-semibold text-text-primary">
                {brand("name")}
              </div>
              <div className="truncate text-[10px] font-medium tracking-widest text-text-tertiary uppercase">
                {brand("tagline")}
              </div>
            </div>
          </div>

          <nav className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto px-3">
            {visibleNavEntries.map((entry) =>
              entry.kind === "link" ? (
                <NavLink
                  key={entry.item.href}
                  item={entry.item}
                  collapsed={false}
                />
              ) : (
                <NavGroupSection
                  key={entry.group.key}
                  group={entry.group}
                  collapsed={false}
                  expanded={!!expandedGroups[entry.group.key]}
                  onToggle={() => toggleGroup(entry.group.key)}
                  onOpen={() => openGroup(entry.group.key)}
                />
              ),
            )}
          </nav>

          <div className="p-3">
            <SettingsNavSection collapsed={false} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
