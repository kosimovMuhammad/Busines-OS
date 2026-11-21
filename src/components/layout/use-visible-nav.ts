"use client";

import { useMemo } from "react";
import { useRole } from "@/lib/hooks/useRole";
import { ALL_ROLES } from "@/lib/permissions/constants";
import { navEntries } from "./nav-config";
import { filterNavEntries } from "./nav-filter";

/** The menu entries this user may see (role map + real permission set). */
export function useVisibleNav() {
  const { role, hasPermission, permissionKeys } = useRole();
  return useMemo(
    () => filterNavEntries(navEntries, role, (key) => hasPermission(key, ALL_ROLES)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- hasPermission is rebuilt every render; the keys are what change
    [role, permissionKeys]
  );
}
