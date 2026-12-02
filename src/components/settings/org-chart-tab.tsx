"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Network, User } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { EmptyState } from "@/components/shared/empty-state";
import { useGetOrgChartForUserQuery, useGetOrgChartQuery } from "@/lib/api/orgChart.api";
import type { OrgChartDepartmentNode, OrgChartPerson } from "@/types/api";

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function PersonChip({ person, onClick }: { person: OrgChartPerson; onClick: (id: string) => void }) {
  return (
    <button
      type="button"
      onClick={() => onClick(person.id)}
      className="flex w-full items-center gap-2 rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 text-left text-[12px] text-text-primary transition-colors hover:border-acc-300 hover:bg-selected"
    >
      <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-fill text-[9px] font-semibold text-text-secondary">
        {initials(person.name) || <User className="size-3" />}
      </span>
      <span className="min-w-0 truncate font-medium">{person.name}</span>
    </button>
  );
}

function DepartmentNode({
  node,
  onSelectUser,
}: {
  node: OrgChartDepartmentNode;
  onSelectUser: (id: string) => void;
}) {
  const t = useTranslations("pages.settingsOrganization.orgChart");
  return (
    <div className="flex flex-col items-center">
      <div className="w-56 rounded-[10px] border border-border-subtle bg-surface p-3 shadow-[0_1px_0_var(--border-soft)]">
        <div className="flex items-center gap-2">
          <Network className="size-3.5 shrink-0 text-accent-text" />
          <p className="min-w-0 truncate text-[13px] font-semibold text-text-primary">{node.name}</p>
          <span className="ml-auto text-[11px] text-text-tertiary tabular-nums">{node.employees.length}</span>
        </div>
        {node.managerName && <p className="mt-0.5 truncate text-[11px] text-text-secondary">{t("managedBy", { name: node.managerName })}</p>}
        {node.employees.length > 0 ? (
          <div className="mt-2 space-y-1">
            {node.employees.map((employee) => (
              <PersonChip key={employee.id} person={employee} onClick={onSelectUser} />
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-text-tertiary">{t("noEmployees")}</p>
        )}
      </div>
      {node.children.length > 0 && (
        <>
          <span className="h-4 w-px bg-border-strong" aria-hidden />
          <div className="relative flex gap-4 pt-4">
            {/* the bar joining the children, from the first to the last centre */}
            {node.children.length > 1 && (
              <span className="absolute top-0 right-[7rem] left-[7rem] h-px bg-border-strong" aria-hidden />
            )}
            {node.children.map((child) => (
              <div key={child.id} className="relative flex flex-col items-center">
                <span className="absolute -top-4 h-4 w-px bg-border-strong" aria-hidden />
                <DepartmentNode node={child} onSelectUser={onSelectUser} />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function UserDetailSheet({ userId, onOpenChange }: { userId: string | null; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("pages.settingsOrganization.orgChart");
  const { data, isLoading } = useGetOrgChartForUserQuery(userId ?? "", { skip: !userId });

  return (
    <Sheet open={!!userId} onOpenChange={onOpenChange}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{data?.user.name ?? ""}</SheetTitle>
        </SheetHeader>

        <div className="flex flex-col gap-5 px-4">
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : data ? (
            <>
              <div>
                <p className="text-[12px] font-medium text-text-secondary">
                  {t("managementChain")}
                </p>
                {data.managementChain.length === 0 ? (
                  <p className="mt-2 text-sm text-text-tertiary">{t("noManager")}</p>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {data.managementChain.map((person, i) => (
                      <span key={person.id} className="flex items-center gap-1.5">
                        {i > 0 && <ChevronRight className="size-3.5 text-text-tertiary" />}
                        <span className="rounded-md border border-border-subtle bg-fill px-2 py-0.5 text-[12px] text-text-primary">
                          {person.name}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <p className="text-[12px] font-medium text-text-secondary">
                  {t("directReports")}
                </p>
                {data.directReports.length === 0 ? (
                  <p className="mt-2 text-sm text-text-tertiary">{t("noDirectReports")}</p>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {data.directReports.map((person) => (
                      <div
                        key={person.id}
                        className="rounded-md border border-border-subtle px-2.5 py-1.5 text-[13px] text-text-primary"
                      >
                        {person.name}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function OrgChartTab() {
  const t = useTranslations("pages.settingsOrganization.orgChart");
  const { data, isLoading } = useGetOrgChartQuery();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    );
  }

  const isEmpty =
    !data || (data.departments.length === 0 && data.unassignedEmployees.length === 0);

  if (isEmpty) {
    return <EmptyState icon={Network} title={t("empty")} />;
  }

  return (
    <div className="space-y-4">
      {/* design H37: the chart on a dotted canvas, scrollable both ways */}
      {data.departments.length > 0 && (
      <div
        className="overflow-auto rounded-[10px] border border-border-subtle bg-background p-6"
        style={{ backgroundImage: "radial-gradient(var(--border-strong) 1px, transparent 1px)", backgroundSize: "16px 16px" }}
      >
        <div className="flex w-max min-w-full justify-center gap-6">
          {data.departments.map((node) => (
            <DepartmentNode key={node.id} node={node} onSelectUser={setSelectedUserId} />
          ))}
        </div>
      </div>
      )}

      {data.unassignedEmployees.length > 0 && (
        <div className="rounded-[10px] border border-dashed border-border-strong bg-surface p-4">
          <p className="text-[13px] font-semibold text-text-primary">{t("unassigned")}</p>
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {data.unassignedEmployees.map((employee) => (
              <PersonChip key={employee.id} person={employee} onClick={setSelectedUserId} />
            ))}
          </div>
        </div>
      )}

      <UserDetailSheet userId={selectedUserId} onOpenChange={(open) => !open && setSelectedUserId(null)} />
    </div>
  );
}
