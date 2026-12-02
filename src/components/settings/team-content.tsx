"use client";

import { CallButtons } from "@/components/calls/call-buttons";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useGetUsageQuery } from "@/lib/api/subscription.api";
import { MoreHorizontal, Pause, Play, UserPlus, Users as UsersIcon, UserX } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { useRole } from "@/lib/hooks/useRole";
import { useAppSelector } from "@/store/hooks";
import {
  useGetUsersQuery,
  useRemoveUserMutation,
  useUpdateUserMutation,
  useUpdateUserRoleMutation,
} from "@/lib/api/users.api";
import { useGetRolesQuery } from "@/lib/api/roles.api";
import { InviteUserSheet } from "./invite-user-sheet";
import { UserRbacRolePopover } from "./user-rbac-role-popover";
import type { UserRole } from "@/types/enums";
import { intlLocale } from "@/lib/chat/format";

const ROLES: UserRole[] = [
  "Owner",
  "Admin",
  "Manager",
  "Sales",
  "Support",
  "Employee",
  "ReadOnly",
];

export function TeamContent() {
  const t = useTranslations("pages.settingsTeam");
  const tRole = useTranslations("enums.userRole");
  const tStatus = useTranslations("enums.userStatus");
  const { hasRole } = useRole();
  const canManage = hasRole(["Owner", "Admin"]);
  const currentUserId = useAppSelector((s) => s.auth.user?.id);

  const tCalls = useTranslations("chat.calls");
  const { data: users, isLoading } = useGetUsersQuery();
  const { data: roles } = useGetRolesQuery();
  const customRoles = (roles ?? []).filter((r) => !r.isSystemRole);
  const [updateUserRole] = useUpdateUserRoleMutation();
  const [updateUser] = useUpdateUserMutation();
  const [removeUser] = useRemoveUserMutation();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "Active" | "Invited" | "Suspended">("all");
  const locale = useLocale();
  const dateFmt = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  const { data: usage } = useGetUsageQuery();
  const seats = usage?.find((m) => m.metricKey === "max_users");

  const all = users ?? [];
  const count = (s: typeof filter) => (s === "all" ? all.length : all.filter((u) => u.status === s).length);
  const shown = all.filter((u) => filter === "all" || u.status === filter);
  const initials = (name: string) => (name.split(/\s+/).slice(0, 2).map((w) => Array.from(w)[0]).join("") || "?").toUpperCase();
  const statusPill = (s: string) =>
    s === "Active" ? "bg-success-bg text-success" : s === "Suspended" ? "bg-danger-bg text-danger" : s === "Invited" ? "bg-info-bg text-info" : "bg-warning-bg text-warning";

  return (
    <div className="space-y-4">
      {/* design H35a: status filters with counts, seats on the plan, invite on the right */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1" role="tablist">
          {(["all", "Active", "Invited", "Suspended"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={filter === s}
              onClick={() => setFilter(s)}
              className={cn(
                "h-7 rounded-md px-2.5 text-[12px] transition-colors",
                filter === s ? "bg-selected font-medium text-selected-ink" : "text-text-secondary hover:bg-fill hover:text-text-primary"
              )}
            >
              {s === "all" ? t("filterAll") : tStatus(s)} <span className="text-text-tertiary tabular-nums">· {count(s)}</span>
            </button>
          ))}
        </div>
        {seats && !seats.isUnlimited && seats.limit ? (
          <span className="text-[12px] text-text-tertiary tabular-nums">{t("seats", { used: seats.currentValue, total: seats.limit })}</span>
        ) : null}
        {canManage && (
          <Button type="button" className="ml-auto" onClick={() => setSheetOpen(true)}>
            <UserPlus className="size-3.5" />
            {t("invite")}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : !users || users.length === 0 ? (
        <EmptyState icon={UsersIcon} title={t("empty")} />
      ) : (
        <div className="rounded-[10px] border border-border-subtle bg-surface">
          <Table>
            <TableHeader>
              <TableRow className="border-border-subtle hover:bg-transparent">
                <TableHead>{t("columnUser")}</TableHead>
                <TableHead>{t("columnRole")}</TableHead>
                <TableHead>{t("columnStatus")}</TableHead>
                <TableHead>{t("columnLastLogin")}</TableHead>
                <TableHead className="w-24">{tCalls("title")}</TableHead>
                <TableHead className="w-16 text-right">{t("columnActions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((u) => {
                const isSelf = u.id === currentUserId;
                const suspended = u.status === "Suspended";
                return (
                  <TableRow key={u.id} className="border-border-subtle">
                    <TableCell>
                      <span className="flex items-center gap-2.5">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-fill text-[10px] font-semibold text-text-secondary">
                          {initials(u.name)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-medium text-text-primary">{u.name}</span>
                          <span className="block truncate text-[11px] text-text-tertiary">{u.email}</span>
                        </span>
                      </span>
                    </TableCell>
                    <TableCell>
                      {canManage && !isSelf ? (
                        <Select
                          value={u.role}
                          onValueChange={(value) =>
                            updateUserRole({ id: u.id, body: { role: value as UserRole } })
                          }
                        >
                          <SelectTrigger className="h-7 w-36 text-[12px]">
                            <SelectValue>
                              {(value: string) => tRole(value as UserRole)}
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {ROLES.map((r) => (
                              <SelectItem key={r} value={r}>
                                {tRole(r)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className="text-sm text-text-secondary">{tRole(u.role)}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", statusPill(u.status))}>
                        <span className="size-1.5 rounded-full bg-current" aria-hidden />
                        {tStatus(u.status)}
                      </span>
                    </TableCell>
                    <TableCell className="text-[12px] text-text-secondary tabular-nums">
                      {u.lastLoginAt ? dateFmt.format(new Date(u.lastLoginAt)) : "—"}
                    </TableCell>
                    <TableCell>
                      {!suspended && u.status === "Active" && <CallButtons userId={u.id} name={u.name} />}
                    </TableCell>
                    <TableCell>
                      {canManage && !isSelf && (
                        <div className="flex items-center justify-end gap-1">
                          {customRoles.length > 0 && (
                            <UserRbacRolePopover user={u} customRoles={customRoles} />
                          )}
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              aria-label={t("columnActions")}
                              className="flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary"
                            >
                              <MoreHorizontal className="size-4" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem
                                onClick={() => updateUser({ id: u.id, body: { status: suspended ? "Active" : "Suspended" } })}
                              >
                                {suspended ? <Play /> : <Pause />}
                                {suspended ? t("activate") : t("suspend")}
                              </DropdownMenuItem>
                              <DropdownMenuItem variant="destructive" onClick={() => removeUser(u.id)}>
                                <UserX />
                                {t("remove")}
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <InviteUserSheet open={sheetOpen} onOpenChange={setSheetOpen} />
    </div>
  );
}
