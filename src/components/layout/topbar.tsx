"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CalendarDays, Kanban, PanelLeft, Plus, Receipt, Search, SquareCheck, UserRound } from "lucide-react";
import { MobileNav } from "@/components/layout/sidebar";
import { ActiveTimerWidget } from "@/components/tasks/active-timer-widget";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useRouter } from "@/i18n/navigation";
import { useRole } from "@/lib/hooks/useRole";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSwitcher } from "./language-switcher";
import { NotificationsPanel } from "./notifications-panel";
import { GlobalSearchDialog } from "./global-search-dialog";
import { Breadcrumbs } from "./breadcrumbs";
import { useSidebarCollapsed } from "./sidebar-state";
import { AiDockToggle } from "@/components/ai/ai-dock";

const CREATE = [
  { key: "contact", href: "/contacts?new=1", icon: UserRound, module: "contacts", hotkey: "K" },
  { key: "deal", href: "/deals?new=1", icon: Kanban, module: "deals", hotkey: "D" },
  { key: "task", href: "/tasks?new=1", icon: SquareCheck, module: "tasks", hotkey: "T" },
  { key: "invoice", href: "/invoices?new=1", icon: Receipt, module: "invoices", hotkey: "I" },
  { key: "meeting", href: "/calendar?new=1", icon: CalendarDays, module: "calendar", hotkey: "M" },
] as const;

function CreateMenu() {
  const t = useTranslations("topbar.create");
  const router = useRouter();
  const { hasPermission } = useRole();
  const can = (module: string, action: string) => hasPermission(`${module}.${action}`);
  const items = CREATE.filter((i) => can(i.module, "create"));
  if (items.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface pr-1.5 pl-2.5 text-[13px] font-medium text-text-primary transition-colors hover:bg-fill">
        <Plus className="size-3.5" />
        <span className="hidden sm:inline">{t("button")}</span>
        <kbd className="hidden rounded border border-border-subtle bg-fill px-1 text-[10px] leading-4 text-text-secondary sm:inline">C</kbd>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {items.map(({ key, href, icon: Icon, hotkey }) => (
          <DropdownMenuItem key={key} onClick={() => router.push(href)} className="justify-between">
            <span className="flex items-center gap-2">
              <Icon className="size-4 text-text-secondary" />
              {t(key)}
            </span>
            <span className="text-[11px] text-text-faint">C {hotkey}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Topbar() {
  const t = useTranslations("topbar");
  const router = useRouter();
  const { hasPermission } = useRole();
  const can = (module: string, action: string) => hasPermission(`${module}.${action}`);
  const [searchOpen, setSearchOpen] = useState(false);
  const [collapsed, setCollapsed] = useSidebarCollapsed();

  useEffect(() => {
    let chord = 0;
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }
      // "C" then a letter: quick create (not while typing)
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || el?.closest("input, textarea, select, [contenteditable='true']")) return;
      const key = e.key.toUpperCase();
      if (key === "C" && !e.repeat) {
        chord = Date.now();
        return;
      }
      if (Date.now() - chord < 1200) {
        chord = 0;
        const item = CREATE.find((i) => i.hotkey === key);
        if (item && can(item.module, "create")) router.push(item.href);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- permission keys change rarely
  }, [router]);

  return (
    <header className="app-topbar sticky top-0 z-20 flex h-[52px] shrink-0 items-center gap-2 border-b border-border-subtle bg-background px-3 md:px-4">
      <MobileNav />
      <button
        type="button"
        onClick={() => setCollapsed(!collapsed)}
        aria-label={t("toggleSidebar")}
        className="hidden size-8 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-fill hover:text-text-primary md:flex"
      >
        <PanelLeft className="size-4" strokeWidth={1.75} />
      </button>

      <Breadcrumbs />

      <div className="ml-auto flex items-center gap-1.5">
        <ActiveTimerWidget />

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label={t("searchPlaceholder")}
          className="flex h-8 items-center gap-2 rounded-md border border-border-subtle bg-surface pr-1.5 pl-2.5 text-[13px] text-text-faint transition-colors hover:border-border-strong lg:w-60"
        >
          <Search className="size-3.5 shrink-0" />
          <span className="hidden flex-1 truncate text-left lg:inline">{t("search.short")}</span>
          <kbd className="hidden rounded border border-border-subtle bg-fill px-1 text-[10px] leading-4 text-text-secondary lg:inline">⌘K</kbd>
        </button>

        <CreateMenu />

        <div className="mx-1 hidden h-5 w-px bg-border-subtle sm:block" />

        <NotificationsPanel />
        <AiDockToggle />
        <LanguageSwitcher />
        <ThemeToggle />
      </div>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}
