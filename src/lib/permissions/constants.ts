import type { NavLabelKey } from "@/components/layout/nav-config";
import type { UserRole } from "@/types/enums";

// Reuse the backend's role type as-is (PascalCase: "Owner" | "Admin" | ...).
// A separate UPPER_SNAKE union would never match the real runtime values.
export type Role = UserRole;

export const ALL_ROLES: Role[] = [
  "Owner",
  "Admin",
  "Manager",
  "Sales",
  "Support",
  "Employee",
  "ReadOnly",
];

// Settings-area modules. These aren't top-level nav entries (they live under
// /settings sub-items, gated today by nav-config.ts's `settingsNavItems` roles list),
// but they're modules for RBAC purposes just like the top-level nav items.
export type SettingsModuleKey =
  | "settingsProfile"
  | "settingsCompany"
  | "settingsTeam"
  | "settingsOrganization" // departments / teams / branches
  | "settingsRoles" // roles & permissions
  | "settingsSecurity" // sessions / api keys / audit log
  | "settingsIntegrations"
  | "settingsPlan" // subscription / billing
  | "settingsNotifications"
  | "settingsAiUsage";

export const ALL_SETTINGS_MODULE_KEYS: SettingsModuleKey[] = [
  "settingsProfile",
  "settingsCompany",
  "settingsTeam",
  "settingsOrganization",
  "settingsRoles",
  "settingsSecurity",
  "settingsIntegrations",
  "settingsPlan",
  "settingsNotifications",
  "settingsAiUsage",
];

// Mirrors NavLabelKey in nav-config.ts exactly - kept as a runtime array
// because NavLabelKey itself is type-only.
export const ALL_NAV_MODULE_KEYS: NavLabelKey[] = [
  "dashboard",
  "attendance",
  "campaigns",
  "webForms",
  "booking",
  "aiAssistant",
  "contacts",
  "companies",
  "deals",
  "tasks",
  "communications",
  "whatsapp",
  "telegram",
  "instagram",
  "email",
  "invoicing",
  "contracts",
  "files",
  "calendar",
  "reports",
  "clientAnalytics",
  "automation",
  "inventory",
  "calls",
  "commLog",
  "activityLog",
  "employees",
  "structure",
  "rolesAccess",
  "templates",
  "expenses",
  "stock",
  "purchases",
];

export type ModuleKey = NavLabelKey | SettingsModuleKey;

export const ALL_MODULE_KEYS: ModuleKey[] = [
  ...ALL_NAV_MODULE_KEYS,
  ...ALL_SETTINGS_MODULE_KEYS,
];

// Baseline module visibility per role. This is the primary sidebar/route gate
// (role-map based) - see useRole.hasPermission() for the finer-grained,
// permission-key-based layer that sits on top of this for per-user overrides
// (e.g. an Owner granting a SALES user a single extra permission).
export const ROLE_MODULE_MAP: Record<Role, ModuleKey[]> = {
  Owner: ALL_MODULE_KEYS,

  Admin: [
    "dashboard",
    "attendance",
    "campaigns",
    "webForms",
    "booking",
    "contacts",
    "companies",
    "deals",
    "tasks",
    "calendar",
    "communications",
    "whatsapp",
    "telegram",
    "instagram",
    "email",
    "files",
    "invoicing",
    "contracts",
    "reports",
    "clientAnalytics",
    "aiAssistant",
    "automation",
    "inventory",
    "calls",
    "commLog",
    "activityLog",
    "settingsProfile",
    "settingsCompany",
    "settingsTeam",
    "settingsOrganization",
    "settingsRoles",
    "settingsSecurity",
    "settingsIntegrations",
    "settingsPlan",
    "settingsNotifications",
    "settingsAiUsage",
    // NOT: transferOwnership / deleteCompany / changeSubscriptionOwner -
    // those are OWNER_ONLY_FEATURES below, gated inside settingsPlan/settingsSecurity.
  ],

  Manager: [
    "dashboard",
    "attendance",
    "campaigns",
    "webForms",
    "booking",
    "contacts",
    "companies",
    "deals",
    "tasks",
    "calendar",
    "communications",
    "whatsapp",
    "telegram",
    "instagram",
    "email",
    "files",
    "invoicing",
    "reports",
    "clientAnalytics",
    "aiAssistant",
    "calls",
    "commLog",
    "activityLog",
    "settingsProfile",
    "settingsCompany",
    "settingsTeam",
    "settingsOrganization", // existing nav-config.ts settingsNavItems already opens this item to Manager
    "settingsNotifications",
    // NOT: contracts, automation, inventory, settingsRoles, settingsPlan,
    // settingsSecurity, settingsIntegrations
  ],

  Sales: [
    "dashboard",
    "attendance",
    "contacts",
    "companies",
    "deals",
    "tasks",
    "calendar",
    "communications",
    "whatsapp",
    "telegram",
    "instagram",
    "email",
    "files",
    "invoicing", // view-only, enforced at action level in Phase 6
    "aiAssistant",
    "calls",
    "commLog",
    "settingsProfile",
    "settingsCompany",
    "settingsTeam",
    "settingsNotifications",
    // NOT: reports (financial reports), settingsRoles, settingsPlan
  ],

  Support: [
    "dashboard",
    "attendance",
    "contacts",
    "companies",
    "whatsapp",
    "telegram",
    "instagram",
    "email",
    "communications",
    "tasks",
    "calendar",
    "files",
    "aiAssistant",
    "calls",
    "commLog",
    "settingsProfile",
    "settingsCompany",
    "settingsTeam",
    "settingsNotifications",
    // NOT: deals, invoicing, reports, settingsRoles, settingsPlan
  ],

  Employee: [
    "dashboard",
    "attendance",
    "tasks",
    "calendar",
    "files",
    "communications",
    "contacts",
    "companies",
    "aiAssistant",
    "calls",
    "settingsProfile",
    "settingsCompany",
    "settingsTeam",
    "settingsNotifications",
    // scoped to own/assigned records only - enforced at action/data level, not here
    // NOT: deals, invoicing, reports, contracts, inventory, automation, settingsRoles/Plan/etc
  ],

  ReadOnly: [
    "dashboard",
    "attendance",
    "contacts",
    "companies",
    "deals",
    "tasks",
    "calendar",
    "invoicing",
    "reports",
    "clientAnalytics",
    "files",
    "settingsProfile",
    "settingsCompany",
    "settingsTeam",
    "settingsNotifications",
    // all view-only - every mutating control disabled at action level (Phase 6/7)
  ],
};

// The team pages in the sidebar follow their settings screens: whoever may open Settings -> Team /
// Organization / Roles sees Employees / Structure / Roles under "Team".
for (const role of Object.keys(ROLE_MODULE_MAP) as Role[]) {
  const modules = ROLE_MODULE_MAP[role];
  const link = (from: ModuleKey, to: ModuleKey) => {
    if (modules.includes(from) && !modules.includes(to)) modules.push(to);
  };
  link("settingsTeam", "employees");
  link("settingsOrganization", "structure");
  link("settingsRoles", "rolesAccess");
  // templates are written by whoever runs campaigns
  link("campaigns", "templates");
  // the Finance pages split out of the inventory screen follow it
  link("inventory", "expenses");
  link("inventory", "stock");
  link("inventory", "purchases");
}

// Reverse lookup off ROLE_MODULE_MAP - used by RouteGuard on page.tsx files
// so each page declares its guard as "whoever the module map allows" rather
// than a second, hand-maintained roles list that could drift from it.
export function getAllowedRoles(moduleKey: ModuleKey): Role[] {
  return ALL_ROLES.filter((role) => ROLE_MODULE_MAP[role].includes(moduleKey));
}

// Action-level gating uses the BACKEND's permission keys ("<module>.<action>", from
// GET /users/{id}/permissions) - the exact set the API enforces - so a button is shown only when the
// request behind it would succeed. Defaults per system role (backend SystemRoles):
//   Owner/Admin  everything
//   Manager      CRM + inbox + invoices: read/create/update/delete; no billing, API keys, roles, webhooks, audit
//   Sales/Support/Employee ("Member")  CRM + inbox: read/create/update, never delete; invoices read-only;
//                only the chats assigned to them plus the unassigned queue
//   ReadOnly     read only
// Admins can change any role in Settings -> Roles; the UI follows automatically.
export type PermModule =
  | "activity"
  | "ai"
  | "analytics"
  | "apikeys"
  | "audit"
  | "automation"
  | "billing"
  | "calendar"
  | "categories"
  | "communications"
  | "company"
  | "contacts"
  | "contracts"
  | "dashboard"
  | "deals"
  | "email"
  | "expenses"
  | "files"
  | "instagram"
  | "inventory"
  | "invoices"
  | "notifications"
  | "organization"
  | "products"
  | "profile"
  | "purchaseorders"
  | "rbac"
  | "sessions"
  | "settings"
  | "suppliers"
  | "tasks"
  | "telegram"
  | "templates"
  | "users"
  | "webhooks"
  | "whatsapp";

export type PermAction = "read" | "create" | "update" | "delete";

// The permission a page needs before RouteGuard / the sidebar show it at all.
export const MODULE_READ_PERMISSION: Partial<Record<ModuleKey, string>> = {
  dashboard: "dashboard.read",
  attendance: "dashboard.read",
  campaigns: "communications.read",
  webForms: "contacts.read",
  booking: "calendar.read",
  aiAssistant: "ai.read",
  contacts: "contacts.read",
  companies: "contacts.read",
  deals: "deals.read",
  tasks: "tasks.read",
  communications: "communications.read",
  whatsapp: "whatsapp.read",
  telegram: "telegram.read",
  instagram: "instagram.read",
  email: "email.read",
  invoicing: "invoices.read",
  contracts: "contracts.read",
  files: "files.read",
  calendar: "calendar.read",
  reports: "analytics.read",
  clientAnalytics: "analytics.read",
  automation: "automation.read",
  inventory: "inventory.read",
  calls: "communications.read",
  commLog: "communications.read",
  activityLog: "activity.read",
  employees: "users.read",
  structure: "organization.read",
  rolesAccess: "rbac.read",
  templates: "templates.read",
  expenses: "expenses.read",
  stock: "inventory.read",
  purchases: "purchaseorders.read",
  settingsTeam: "users.read",
  settingsOrganization: "organization.read",
  settingsRoles: "rbac.read",
  settingsSecurity: "sessions.read",
  settingsIntegrations: "webhooks.read",
  settingsPlan: "billing.read",
  settingsAiUsage: "billing.read",
};

// Features that must check role === "Owner" directly, in addition to any
// permission check - never grantable to non-owners even via a custom
// permission grant.
export const OWNER_ONLY_FEATURES = [
  "transferOwnership",
  "deleteCompany",
  "changeSubscriptionOwner",
] as const;

export type OwnerOnlyFeature = (typeof OWNER_ONLY_FEATURES)[number];
