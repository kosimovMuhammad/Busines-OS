"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { useAppSelector } from "@/store/hooks";
import { useRole } from "@/lib/hooks/useRole";
import { selectIsPlatformAdmin } from "@/store/authSelectors";
import { FullScreenLoading } from "@/components/shared/full-screen-loading";
import { getAllowedRoles, MODULE_READ_PERMISSION, type ModuleKey } from "@/lib/permissions/constants";
import type { UserRole } from "@/types/enums";

// Page-level gate: redirects instead of rendering a fallback in place.
// Mirrors SessionProvider's status-gate (never redirects while auth is "loading") + effect-redirect pattern so a
// disallowed user never flashes the protected content before being sent away.
//
// `module` is the normal way to guard a page: the role must have the module in ROLE_MODULE_MAP AND the
// user's real permission set must contain the module's read key (MODULE_READ_PERMISSION) - so a role an
// Admin narrowed in Settings -> Roles loses the page too, not just its API calls.
export function RouteGuard({
  module,
  permission,
  roles,
  // IsPlatformAdmin is an internal-ops-only flag, not a tenant RBAC role -
  // kept as its own branch rather than folded into `roles`/`permission` so
  // it can't be widened to "Owner" or any real role by accident.
  platformAdminOnly,
  redirectTo = "/403",
  children,
}: {
  module?: ModuleKey;
  permission?: string;
  roles?: UserRole[];
  platformAdminOnly?: boolean;
  redirectTo?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const authenticated = useAppSelector((s) => s.auth.status === "authenticated");
  const isPlatformAdmin = useAppSelector(selectIsPlatformAdmin);
  const { hasRole, hasPermission } = useRole();

  let allowed: boolean;
  if (platformAdminOnly) {
    allowed = isPlatformAdmin;
  } else if (module) {
    const moduleRoles = getAllowedRoles(module);
    const readKey = MODULE_READ_PERMISSION[module];
    // While permissions load, the role map alone decides (no redirect flash for allowed users).
    allowed = hasRole(moduleRoles) && (!readKey || hasPermission(readKey, moduleRoles));
  } else if (permission) {
    allowed = hasPermission(permission);
  } else {
    allowed = !!roles && hasRole(roles);
  }

  useEffect(() => {
    if (authenticated && !allowed) {
      router.replace(redirectTo);
    }
  }, [authenticated, allowed, redirectTo, router]);

  if (!authenticated || !allowed) {
    return <FullScreenLoading />;
  }

  return <>{children}</>;
}
