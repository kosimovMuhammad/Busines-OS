import { useRole } from "./useRole";
import type { PermAction, PermModule } from "@/lib/permissions/constants";

// Thin wrapper over useRole() for imperative checks (e.g. hiding a button), next to the
// render-or-nothing guard components in src/components/guards/.
export function usePermissions() {
  const { role, hasRole, hasPermission, permissionKeys } = useRole();

  return {
    role,
    permissions: permissionKeys,
    hasRole,
    hasPermission: (permission: string) => hasPermission(permission),
    hasAnyPermission: (permissions: string[]) => permissions.some((p) => hasPermission(p)),
    hasAllPermissions: (permissions: string[]) => permissions.every((p) => hasPermission(p)),
  };
}

export function usePermission(permission: string): boolean {
  const { hasPermission } = usePermissions();
  return hasPermission(permission);
}

// "May the signed-in user do <action> in <module>?" - answered by the backend's real permission set
// (GET /users/{id}/permissions, keys like "contacts.update"), the same set the API enforces. A control
// the user may not use is therefore never shown, instead of being shown and answering 403.
// While the set is still loading only Owner/Admin (who hold everything) see write controls.
export function useCan(module: PermModule, action: PermAction): boolean {
  const { hasPermission } = useRole();
  return hasPermission(`${module}.${action}`);
}

// Shorthand for the write actions; kept as its own name for the many existing call sites.
export function useCanMutate(module: PermModule, action: Exclude<PermAction, "read"> = "update"): boolean {
  return useCan(module, action);
}

// Hard role === "Owner" check for OWNER_ONLY_FEATURES - see OwnerOnlyGuard
// for why this bypasses the permission-grant path rather than using
// hasRole(["Owner"]) (same effect today, but this name documents that it's
// intentionally never meant to widen to "Owner or Admin").
export function useIsOwner(): boolean {
  const { role } = useRole();
  return role === "Owner";
}
