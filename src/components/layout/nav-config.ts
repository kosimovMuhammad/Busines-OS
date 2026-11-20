import type { LucideIcon } from "lucide-react";
import type { UserRole } from "@/types/enums";
import {
  Bot,
  Building2,
  Calendar,
  Clock,
  ChartColumn,
  CalendarCheck,
  CircleCheck,
  Contact,
  FileSignature,
  FileInput,
  FileText,
  Gem,
  LayoutGrid,
  Megaphone,
  MessagesSquare,
  PackageSearch,
  PieChart,
  Receipt,
  Workflow,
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
};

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
};

export type NavEntry =
  | { kind: "link"; item: NavItem }
  | { kind: "group"; group: NavGroup };

const enabled = (item: NavItem) => !item.featureFlag || featureFlags[item.featureFlag];

const financeGroup: NavGroup = {
  key: "finance",
  titleKey: "financeSection",
  icon: Receipt,
  items: [
    { href: "/invoices", labelKey: "invoicing", icon: Receipt },
    { href: "/contracts", labelKey: "contracts", icon: FileSignature, featureFlag: "extraModules" },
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
    { href: "/automation", labelKey: "automation", icon: Workflow },
  ],
};

const insightsGroup: NavGroup = {
  key: "insights",
  titleKey: "insightsSection",
  icon: ChartColumn,
  items: [
    { href: "/calendar", labelKey: "calendar", icon: Calendar },
    { href: "/reports", labelKey: "reports", icon: ChartColumn },
    { href: "/client-analytics", labelKey: "clientAnalytics", icon: PieChart },
    { href: "/attendance", labelKey: "attendance", icon: Clock },
  ],
};

const allNavEntries: NavEntry[] = [
  { kind: "link", item: { href: "/dashboard", labelKey: "dashboard", icon: LayoutGrid } },
  { kind: "link", item: { href: "/communications", labelKey: "communications", icon: MessagesSquare } },
  { kind: "link", item: { href: "/ai", labelKey: "aiAssistant", icon: Bot, requiresAiFeature: true } },
  { kind: "link", item: { href: "/contacts", labelKey: "contacts", icon: Contact } },
  { kind: "link", item: { href: "/companies", labelKey: "companies", icon: Building2 } },
  { kind: "link", item: { href: "/deals", labelKey: "deals", icon: Gem } },
  { kind: "link", item: { href: "/tasks", labelKey: "tasks", icon: CircleCheck } },
  { kind: "group", group: financeGroup },
  { kind: "group", group: marketingGroup },
  { kind: "group", group: operationsGroup },
  { kind: "group", group: insightsGroup },
];

export const navEntries: NavEntry[] = allNavEntries
  .map((entry): NavEntry | null => {
    if (entry.kind === "link") return enabled(entry.item) ? entry : null;
    const items = entry.group.items.filter(enabled);
    return items.length ? { kind: "group", group: { ...entry.group, items } } : null;
  })
  .filter((e): e is NavEntry => e !== null);

export type SettingsItemKey =
  | "profile"
  | "notifications"
  | "preferences"
  | "general"
  | "branches"
  | "departments"
  | "pipelines"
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
