"use client";

import { useTranslations } from "next-intl";
import { ChevronDown, LayoutGrid, Table2, X } from "lucide-react";
import { ViewSwitcher } from "@/components/ui/view-switcher";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OptionMenu } from "@/components/tasks/task-menus";
import { cn } from "@/lib/utils";
import { SearchInput } from "@/components/layout/page-header";

const pill =
  "inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-medium text-text-primary transition-colors hover:bg-fill";
const pillActive = "border-acc-300 bg-selected text-selected-ink";

function PillBody({ label, active, onClear }: { label: string; active: boolean; onClear: () => void }) {
  return (
    <>
      {label}
      {active ? (
        <span
          role="button"
          tabIndex={0}
          aria-label="clear"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onClear();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") onClear();
          }}
          className="rounded p-0.5 hover:bg-surface-elevated"
        >
          <X className="size-3" />
        </span>
      ) : (
        <ChevronDown className="size-3 opacity-60" />
      )}
    </>
  );
}

export function ContactsFilters({
  search,
  onSearchChange,
  tag,
  onTagChange,
  ownerId,
  onOwnerIdChange,
  branchId,
  onBranchIdChange,
  hasFilters,
  onReset,
  view,
  onView,
  extra,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  tag: string;
  onTagChange: (value: string) => void;
  ownerId: string;
  onOwnerIdChange: (value: string) => void;
  branchId: string;
  onBranchIdChange: (value: string) => void;
  hasFilters: boolean;
  onReset: () => void;
  view: string;
  onView: (v: string) => void;
  /** Table options (density, columns) shown before the view switch. */
  extra?: React.ReactNode;
}) {
  const t = useTranslations("pages.contacts");
  const { data: users } = useGetUsersQuery();
  const { data: branches } = useGetBranchesQuery();

  const branchName = branches?.find((b) => b.id === branchId)?.name ?? "";
  const ownerName = users?.find((u) => u.id === ownerId)?.name ?? "";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput value={search} onChange={onSearchChange} placeholder={t("searchPlaceholder")} className="w-80 max-w-full" />

      <OptionMenu
        className={cn(pill, branchId && pillActive)}
        trigger={
          <PillBody
            label={branchId ? `${t("filtersLabel.branch")}: ${branchName}` : t("filtersLabel.branch")}
            active={!!branchId}
            onClear={() => onBranchIdChange("")}
          />
        }
        options={(branches ?? []).map((b) => ({ value: b.id, label: b.name }))}
        onSelect={onBranchIdChange}
      />

      <OptionMenu
        className={cn(pill, ownerId && pillActive)}
        trigger={
          <PillBody
            label={ownerId ? `${t("filtersLabel.owner")}: ${ownerName}` : t("filtersLabel.owner")}
            active={!!ownerId}
            onClear={() => onOwnerIdChange("")}
          />
        }
        options={(users ?? []).map((u) => ({ value: u.id, label: u.name }))}
        onSelect={onOwnerIdChange}
      />

      <Popover>
        <PopoverTrigger className={cn(pill, tag && pillActive)}>
          <PillBody
            label={tag ? `${t("filtersLabel.tag")}: ${tag}` : t("filtersLabel.tag")}
            active={!!tag}
            onClear={() => onTagChange("")}
          />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-52 p-2">
          <input
            autoFocus
            value={tag}
            onChange={(e) => onTagChange(e.target.value)}
            placeholder={t("tagPlaceholder")}
            className="h-[34px] w-full rounded-md border border-border-subtle bg-background px-2 text-xs text-text-primary outline-none focus:border-accent-primary"
          />
        </PopoverContent>
      </Popover>

      {hasFilters && (
        <button type="button" onClick={onReset} className="text-xs text-accent-primary hover:underline">
          {t("reset")}
        </button>
      )}

      <div className="ml-auto flex items-center gap-2">{extra}</div>
      <ViewSwitcher
        value={view}
        onChange={onView}
        ariaLabel={t("title")}
        options={[
          { value: "table", icon: Table2, label: t("view.table"), shortcut: "T" },
          { value: "cards", icon: LayoutGrid, label: t("view.cards"), shortcut: "G" },
        ]}
      />
    </div>
  );
}
