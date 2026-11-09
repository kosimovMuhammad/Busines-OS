"use client";

import { RequireRole } from "@/components/shared/require-role";
import { useRole } from "@/lib/hooks/useRole";
import { BranchesTab } from "./branches-tab";

export function BranchesSection() {
  const { hasRole } = useRole();
  return (
    <RequireRole roles={["Owner", "Admin", "Manager"]}>
      <BranchesTab canManage={hasRole(["Owner", "Admin"])} />
    </RequireRole>
  );
}
