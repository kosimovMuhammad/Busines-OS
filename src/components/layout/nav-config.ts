import type { LucideIcon } from "lucide-react";
import type { UserRole } from "@/types/enums";
import {
  Bot,
  ChartColumn,
  Clock,
  PieChart,
  CalendarCheck,
  CircleCheck,
  Contact,
  FileInput,
  FileText,
  Gem,
  LayoutGrid,
  Megaphone,
  MessagesSquare,
  PackageSearch,
  Receipt,
} from "lucide-react";

export type NavLabelKey =
  | "dashboard"
  | "aiAssistant"
  | "contacts"
  | "companies"
  | "deals"
  | "tasks"
  | "communications"
  | "whatsapp"
  | "telegram"
  | "instagram"
  | "email"
  | "invoicing"
  | "contracts"
  | "files"
  | "calendar"
  | "reports"
  | "attendance"
  | "campaigns"
  | "webForms"
  | "clientAnalytics"
  | "booking"
  | "automation"
  | "inventory";

export type NavItem = {
  href: string;
  labelKey: NavLabelKey;
  icon: LucideIcon;
  // Plan-gated (ai_features), not role-gated - kept separate from the
  // role-based ROLE_MODULE_MAP/filterNavEntries so a user who has the role
  // to reach /ai but whose company plan lacks ai_features sees a locked
  // state (upsell) rather than the item vanishing entirely.
  requiresAiFeature?: boolean;
  // Hidden from the sidebar unless the flag is on. The pages and code stay.
  featureFlag?: FeatureFlag;
  // Shown in the sidebar instead of labelKey (e.g. "Clients" for Contacts + Companies).
  titleKey?: NavTitleKey;
  // Pages merged under this one menu item; each keeps its own URL and is reached by tabs above the page.
  // The first tab is the item itself. Each tab is checked against the role map like a menu item.
  tabs?: NavTab[];
};

export type NavTab = {
  href: string;
  labelKey: NavLabelKey;
  /** Shown on the tab instead of labelKey. */
  titleKey?: NavTitleKey;
  featureFlag?: FeatureFlag;
};

/** Display-only names that are not modules of their own. */
export type NavTitleKey = "clients" | "meetings";

// Inventory, Contracts and Files are out of scope for the current MVP.
// Set NEXT_PUBLIC_ENABLE_EXTRA_MODULES=true to show them again.
export type FeatureFlag = "extraModules";

export const featureFlags: Record<FeatureFlag, boolean> = {
  extraModules: process.env.NEXT_PUBLIC_ENABLE_EXTRA_MODULES === "true",
};

export type NavGroupLabelKey =
  | "communicationsSection"
  | "financeSection"
  | "operationsSection"
  | "marketingSection"
  | "insightsSection";

export type NavGroup = {
  key: string;
  titleKey: NavGroupLabelKey;
  icon: LucideIcon;
  items: NavItem[];
  /** The group title opens this summary page (and unfolds the group). */
  href?: string;
};

export type NavEntry =
  | { kind: "link"; item: NavItem }
  | { kind: "group"; group: NavGroup };

const enabled = (item: { featureFlag?: FeatureFlag }) => !item.featureFlag || featureFlags[item.featureFlag];

// The sidebar keeps only what people open every day. Related pages share one item and switch by tabs
// (as Pipedrive / amoCRM do); automation is set up once, so it lives in Settings.
const clientsItem: NavItem = {
  href: "/contacts",
  labelKey: "contacts",
  titleKey: "clients",
  icon: Contact,
  tabs: [
    { href: "/contacts", labelKey: "contacts" },
    { href: "/companies", labelKey: "companies" },
  ],
};

const tasksItem: NavItem = {
  href: "/tasks",
  labelKey: "tasks",
  icon: CircleCheck,
  tabs: [
    { href: "/tasks", labelKey: "tasks" },
    { href: "/calendar", labelKey: "calendar", titleKey: "meetings" },
  ],
};

const invoicesItem: NavItem = {
  href: "/invoices",
  labelKey: "invoicing",
  icon: Receipt,
  tabs: [
    { href: "/invoices", labelKey: "invoicing" },
    { href: "/contracts", labelKey: "contracts", featureFlag: "extraModules" },
  ],
};

// "Analytics" opens a summary of all three pages; each page is a sub-item.
const insightsGroup: NavGroup = {
  key: "insights",
  titleKey: "insightsSection",
  icon: ChartColumn,
  href: "/insights",
  items: [
    { href: "/reports", labelKey: "reports", icon: ChartColumn },
    { href: "/client-analytics", labelKey: "clientAnalytics", icon: PieChart },
    { href: "/attendance", labelKey: "attendance", icon: Clock },
  ],
};

const marketingGroup: NavGroup = {
  key: "marketing",
  titleKey: "marketingSection",
  icon: Megaphone,
  items: [
    { href: "/campaigns", labelKey: "campaigns", icon: Megaphone },
    { href: "/web-forms", labelKey: "webForms", icon: FileInput },
    { href: "/booking", labelKey: "booking", icon: CalendarCheck },
  ],
};

const operationsGroup: NavGroup = {
  key: "operations",
  titleKey: "operationsSection",
  icon: PackageSearch,
  items: [
    { href: "/inventory", labelKey: "inventory", icon: PackageSearch, featureFlag: "extraModules" },
    { href: "/files", labelKey: "files", icon: FileText, featureFlag: "extraModules" },
  ],
};

const allNavEntries: NavEntry[] = [
  { kind: "link", item: { href: "/dashboard", labelKey: "dashboard", icon: LayoutGrid } },
  { kind: "link", item: { href: "/communications", labelKey: "communications", icon: MessagesSquare } },
  { kind: "link", item: { href: "/ai", labelKey: "aiAssistant", icon: Bot, requiresAiFeature: true } },
  { kind: "link", item: clientsItem },
  { kind: "link", item: { href: "/deals", labelKey: "deals", icon: Gem } },
  { kind: "link", item: tasksItem },
  { kind: "link", item: invoicesItem },
  { kind: "group", group: marketingGroup },
  // only flagged modules today: disappears while they are off
  { kind: "group", group: operationsGroup },
  { kind: "group", group: insightsGroup },
];

export const navEntries: NavEntry[] = allNavEntries
  .map((entry): NavEntry | null => {
    if (entry.kind === "link") {
      if (!enabled(entry.item)) return null;
      const tabs = entry.item.tabs?.filter(enabled);
      return { kind: "link", item: { ...entry.item, tabs } };
    }
    const items = entry.group.items.filter(enabled);
    return items.length ? { kind: "group", group: { ...entry.group, items } } : null;
  })
  .filter((e): e is NavEntry => e !== null);

/** Is this pathname one of the item's pages (itself or one of its tabs)? */
export const navItemMatches = (item: NavItem, pathname: string) =>
  [item.href, ...(item.tabs ?? []).map((t) => t.href)].some((href) => pathname.startsWith(href));

export type SettingsItemKey =
  | "profile"
  | "notifications"
  | "preferences"
  | "general"
  | "branches"
  | "departments"
  | "pipelines"
  | "automation"
  | "team"
  | "roles"
  | "integrations"
  | "plan"
  | "usage"
  | "sessions"
  | "auditLog"
  | "platformAdmin";

export type SettingsGroupKey =
  | "personal"
  | "company"
  | "channels"
  | "plan"
  | "security"
  | "other";

export type SettingsNavItem = {
  key: SettingsItemKey;
  href: string;
  roles?: readonly UserRole[];
  // IsPlatformAdmin is an internal-ops-only flag, not a tenant RBAC role -
  // kept separate from `roles` so it can't be widened to a real role by
  // accident. See RouteGuard's platformAdminOnly branch.
  platformAdminOnly?: boolean;
};

export type SettingsNavGroup = { key: SettingsGroupKey; items: SettingsNavItem[] };

const ADMIN = ["Owner", "Admin"] as const;

export const settingsNavGroups: SettingsNavGroup[] = [
  {
    key: "personal",
    items: [
      { key: "profile", href: "/settings/profile" },
      { key: "notifications", href: "/settings/notifications" },
      { key: "preferences", href: "/settings/preferences" },
    ],
  },
  {
    key: "company",
    items: [
      { key: "general", href: "/settings" },
      { key: "branches", href: "/settings/branches", roles: [...ADMIN, "Manager"] },
      { key: "departments", href: "/settings/departments", roles: [...ADMIN, "Manager"] },
      { key: "pipelines", href: "/settings/pipelines", roles: [...ADMIN, "Manager"] },
      // the page stays at /automation (its editor needs the full width); it is set up once, so it is listed here
      { key: "automation", href: "/automation", roles: ADMIN },
      { key: "team", href: "/settings/team" },
      { key: "roles", href: "/settings/roles", roles: ADMIN },
    ],
  },
  {
    key: "channels",
    items: [{ key: "integrations", href: "/settings/integrations", roles: ADMIN }],
  },
  {
    key: "plan",
    items: [
      { key: "plan", href: "/settings/plan", roles: ADMIN },
      { key: "usage", href: "/settings/ai-usage", roles: ADMIN },
    ],
  },
  {
    key: "security",
    items: [
      { key: "sessions", href: "/settings/security", roles: ADMIN },
      { key: "auditLog", href: "/settings/audit-log", roles: ADMIN },
    ],
  },
  {
    key: "other",
    items: [{ key: "platformAdmin", href: "/settings/platform", platformAdminOnly: true }],
  },
];
