"use client";

import type { ReactNode } from "react";
import { useRole } from "@/lib/hooks/useRole";
import type { PermAction, PermModule } from "@/lib/permissions/constants";
import type { UserRole } from "@/types/enums";

// Inline/button-level gate: renders nothing (or `fallback`) when the user may not do it, so a control
// the API would refuse is never on screen. Prefer `module` + `action` (the backend's real permission
// keys, e.g. contacts + delete -> "contacts.delete"); `permission` takes a raw key; `roles` is only for
// the few Owner/Admin-only areas that have no permission key.
export function PermissionGuard({
  module,
  action,
  permission,
  roles,
  fallbackRoles,
  fallback = null,
  children,
}: {
  module?: PermModule;
  action?: PermAction;
  permission?: string;
  roles?: UserRole[];
  fallbackRoles?: UserRole[];
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { hasPermission, hasRole } = useRole();
  const key = module && action ? `${module}.${action}` : permission;
  const allowed = key ? hasPermission(key, fallbackRoles) : !!roles && hasRole(roles);
  if (!allowed) return <>{fallback}</>;
  return <>{children}</>;
}
