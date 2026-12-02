import type { LucideIcon } from "lucide-react";
import type { UserRole } from "@/types/enums";
import {
  PenLine,
  Database,
  Sparkles,
  Bot,
  Building2,
  Calendar,
  ChartColumn,
  Clock,
  FileInput,
  FileText,
  Folder,
  History,
  House,
  Inbox,
  Kanban,
  Link2,
  Megaphone,
  MessagesSquare,
  Network,
  ShieldCheck,
  Truck,
  UserRound,
  Wallet,
  Warehouse,
  Workflow,
  PackageSearch,
  Phone,
  PieChart,
  Receipt,
  SquareCheck,
  Users,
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
  | "inventory"
  | "calls"
  | "commLog"
  | "activityLog"
  | "employees"
  | "structure"
  | "rolesAccess"
  | "orgChart"
  | "aiQuery"
  | "aiDrafts"
  | "templates"
  | "expenses"
  | "stock"
  | "purchases";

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
  extraModules: process.env.NEXT_PUBLIC_ENABLE_EXTRA_MODULES !== "false",
};

export type NavGroupLabelKey =
  | "crmSection"
  | "aiSection"
  | "teamSection"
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
  | { kind: "group"; group: NavGroup }
  /** A small caps label above the links that follow it (e.g. "CRM"); hidden when nothing follows. */
  | { kind: "section"; titleKey: NavGroupLabelKey };

const enabled = (item: { featureFlag?: FeatureFlag }) => !item.featureFlag || featureFlags[item.featureFlag];

// Nexus OS shell (design/claude-design "1 - App Shell"): daily pages on top, a CRM section, then folding
// groups. Every page has its own item; Settings sits at the bottom of the sidebar.
const marketingGroup: NavGroup = {
  key: "marketing",
  titleKey: "marketingSection",
  icon: Megaphone,
  items: [
    { href: "/campaigns", labelKey: "campaigns", icon: Megaphone },
    { href: "/templates", labelKey: "templates", icon: FileText },
    { href: "/web-forms", labelKey: "webForms", icon: FileInput },
    { href: "/automation", labelKey: "automation", icon: Workflow },
    { href: "/journal", labelKey: "commLog", icon: MessagesSquare },
  ],
};

const aiGroup: NavGroup = {
  key: "ai",
  titleKey: "aiSection",
  icon: Bot,
  // design F25: the three AI pages straight from the sidebar
  items: [
    { href: "/ai/assistant", labelKey: "aiAssistant", icon: Sparkles, requiresAiFeature: true },
    { href: "/ai/query", labelKey: "aiQuery", icon: Database, requiresAiFeature: true },
    { href: "/ai/drafts", labelKey: "aiDrafts", icon: PenLine, requiresAiFeature: true },
  ],
};

const financeGroup: NavGroup = {
  key: "finance",
  titleKey: "financeSection",
  icon: Receipt,
  items: [
    { href: "/invoices", labelKey: "invoicing", icon: Receipt },
    { href: "/contracts", labelKey: "contracts", icon: FileText, featureFlag: "extraModules" },
    { href: "/expenses", labelKey: "expenses", icon: Wallet, featureFlag: "extraModules" },
    { href: "/inventory", labelKey: "inventory", icon: PackageSearch, featureFlag: "extraModules" },
    { href: "/stock", labelKey: "stock", icon: Warehouse, featureFlag: "extraModules" },
    { href: "/purchases", labelKey: "purchases", icon: Truck, featureFlag: "extraModules" },
  ],
};

// "Analytics" opens a summary of its pages; each page is a sub-item.
const insightsGroup: NavGroup = {
  key: "insights",
  titleKey: "insightsSection",
  icon: ChartColumn,
  href: "/insights",
  items: [
    { href: "/reports", labelKey: "reports", icon: ChartColumn },
    { href: "/client-analytics", labelKey: "clientAnalytics", icon: PieChart },
  ],
};

const teamGroup: NavGroup = {
  key: "team",
  titleKey: "teamSection",
  icon: Users,
  // design H35–H40: the team pages live in the sidebar (their screens stay under /settings)
  items: [
    { href: "/settings/team", labelKey: "employees", icon: UserRound },
    { href: "/settings/organization", labelKey: "structure", icon: Network },
    { href: "/settings/org-chart", labelKey: "orgChart", icon: Workflow },
    { href: "/settings/roles", labelKey: "rolesAccess", icon: ShieldCheck },
    { href: "/attendance", labelKey: "attendance", icon: Clock },
    { href: "/activity", labelKey: "activityLog", icon: History },
  ],
};

const allNavEntries: NavEntry[] = [
  { kind: "link", item: { href: "/dashboard", labelKey: "dashboard", icon: House } },
  { kind: "link", item: { href: "/communications", labelKey: "communications", icon: Inbox } },
  { kind: "link", item: { href: "/tasks", labelKey: "tasks", icon: SquareCheck } },
  { kind: "link", item: { href: "/calendar", labelKey: "calendar", icon: Calendar } },
  { kind: "link", item: { href: "/calls", labelKey: "calls", icon: Phone } },
  { kind: "link", item: { href: "/files", labelKey: "files", icon: Folder, featureFlag: "extraModules" } },
  { kind: "section", titleKey: "crmSection" },
  { kind: "link", item: { href: "/contacts", labelKey: "contacts", icon: Users } },
  { kind: "link", item: { href: "/companies", labelKey: "companies", icon: Building2 } },
  { kind: "link", item: { href: "/deals", labelKey: "deals", icon: Kanban } },
  { kind: "link", item: { href: "/booking", labelKey: "booking", icon: Link2 } },
  { kind: "group", group: marketingGroup },
  { kind: "group", group: aiGroup },
  { kind: "group", group: financeGroup },
  { kind: "group", group: insightsGroup },
  { kind: "group", group: teamGroup },
];

export const navEntries: NavEntry[] = allNavEntries
  .map((entry): NavEntry | null => {
    if (entry.kind === "section") return entry;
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
  | "developers"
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
      { key: "sessions", href: "/settings/security", roles: ADMIN },
    ],
  },
  {
    key: "company",
    items: [
      { key: "general", href: "/settings" },
      { key: "pipelines", href: "/settings/pipelines", roles: [...ADMIN, "Manager"] },
      { key: "integrations", href: "/settings/integrations", roles: ADMIN },
      { key: "developers", href: "/settings/developers", roles: ADMIN },
      { key: "plan", href: "/settings/plan", roles: ADMIN },
      { key: "usage", href: "/settings/ai-usage", roles: ADMIN },
      { key: "auditLog", href: "/settings/audit-log", roles: ADMIN },
    ],
  },
  {
    key: "other",
    items: [{ key: "platformAdmin", href: "/settings/platform", platformAdminOnly: true }],
  },
];
