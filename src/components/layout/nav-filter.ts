import type { NavEntry, NavItem } from "./nav-config";
import { hasModuleAccess } from "@/lib/permissions/utils";
import { MODULE_READ_PERMISSION, type Role } from "@/lib/permissions/constants";

// A sidebar item is shown when the role's module map allows it AND the user's real permission set
// (from the backend) holds the module's read key - so a role an Admin narrowed in Settings -> Roles
// loses the menu item too. `canRead` is useRole().hasPermission; while permissions are still loading it
// should answer true so the role map alone decides (no flicker).
export function filterNavEntries(
  entries: NavEntry[],
  role: Role | null,
  canRead: (permissionKey: string) => boolean = () => true
): NavEntry[] {
  const visible = (item: NavItem) => {
    if (!hasModuleAccess(role, item.labelKey)) return false;
    const key = MODULE_READ_PERMISSION[item.labelKey];
    return !key || canRead(key);
  };

  return entries
    .map((entry): NavEntry | null => {
      if (entry.kind === "link") {
        return visible(entry.item) ? entry : null;
      }
      const items = entry.group.items.filter(visible);
      if (items.length === 0) return null;
      return { kind: "group", group: { ...entry.group, items } };
    })
    .filter((entry): entry is NavEntry => entry !== null);
}
