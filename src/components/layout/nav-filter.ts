import type { NavEntry, NavItem, NavTab } from "./nav-config";
import { hasModuleAccess } from "@/lib/permissions/utils";
import { MODULE_READ_PERMISSION, type Role } from "@/lib/permissions/constants";

// A sidebar item is shown when the role's module map allows it AND the user's real permission set
// (from the backend) holds the module's read key - so a role an Admin narrowed in Settings -> Roles
// loses the menu item too. `canRead` is useRole().hasPermission; while permissions are still loading it
// should answer true so the role map alone decides (no flicker).
//
// An item with tabs is checked tab by tab: it stays while at least one of its pages is allowed, and then
// points at (and is named for permissions after) the first allowed one.
export function filterNavEntries(
  entries: NavEntry[],
  role: Role | null,
  canRead: (permissionKey: string) => boolean = () => true
): NavEntry[] {
  const allowed = (page: NavItem | NavTab) => {
    if (!hasModuleAccess(role, page.labelKey)) return false;
    const key = MODULE_READ_PERMISSION[page.labelKey];
    return !key || canRead(key);
  };
  const visibleItem = (item: NavItem): NavItem | null => {
    if (!item.tabs?.length) return allowed(item) ? item : null;
    const tabs = item.tabs.filter(allowed);
    if (tabs.length === 0) return null;
    return { ...item, href: tabs[0].href, labelKey: tabs[0].labelKey, tabs };
  };

  return entries
    .map((entry): NavEntry | null => {
      if (entry.kind === "section") return entry;
      if (entry.kind === "link") {
        const item = visibleItem(entry.item);
        return item ? { kind: "link", item } : null;
      }
      const items = entry.group.items.map(visibleItem).filter((i): i is NavItem => i !== null);
      if (items.length === 0) return null;
      return { kind: "group", group: { ...entry.group, items } };
    })
    .filter((entry): entry is NavEntry => entry !== null)
    // a section label stays only when a link follows it
    .filter((entry, i, all) => entry.kind !== "section" || all[i + 1]?.kind === "link");
}
