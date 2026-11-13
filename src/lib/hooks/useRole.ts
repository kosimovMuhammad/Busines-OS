import { useAppSelector } from "@/store/hooks";
import { useGetUserPermissionsQuery } from "@/lib/api/users.api";
import { selectUserId, selectUserRole } from "@/store/authSelectors";
import { hasPermission as hasPermissionUtil, hasRole as hasRoleUtil } from "@/lib/permissions/utils";
import type { UserRole } from "@/types/enums";

export function useRole() {
  const role = useAppSelector(selectUserRole);
  const userId = useAppSelector(selectUserId);

  // Backend resolves the effective permission set for the current user -
  // from their custom rbacRoleId when set, or the enum role otherwise -
  // so this single query is the source of truth for hasPermission().
  const { data: permissions } = useGetUserPermissionsQuery(userId ?? "", {
    skip: !userId,
  });

  const hasRole = (allowed: UserRole[]) => hasRoleUtil(role, allowed);

  // Falls back to the enum-based role matrix (via hasRole) while the live
  // permission set hasn't loaded yet, so gates still work on first paint.
  // Only a well-formed answer counts (a failed or unexpected response must not hide or show everything).
  const permissionKeys = Array.isArray(permissions?.permissionKeys) ? permissions.permissionKeys : null;
  const hasPermission = (key: string, fallbackRoles: UserRole[] = ["Owner", "Admin"]) => {
    if (permissionKeys) return hasPermissionUtil(permissionKeys, key);
    return hasRole(fallbackRoles);
  };

  return {
    role,
    hasRole,
    hasPermission,
    permissionKeys: permissionKeys ?? [],
  };
}
