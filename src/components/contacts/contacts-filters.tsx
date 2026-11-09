"use client";

import { useTranslations } from "next-intl";
import { ChevronDown, LayoutGrid, Search, Table2, X } from "lucide-react";
import { ViewSwitcher } from "@/components/ui/view-switcher";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { OptionMenu } from "@/components/tasks/task-menus";
import { cn } from "@/lib/utils";

const pill =
  "inline-flex h-[34px] items-center gap-1 rounded-md border border-dashed border-border-strong/60 px-2.5 text-xs text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary";
const pillActive = "border-solid border-accent-primary/60 bg-accent-primary/10 text-text-primary";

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
}) {
  const t = useTranslations("pages.contacts");
  const { data: users } = useGetUsersQuery();
  const { data: branches } = useGetBranchesQuery();

  const branchName = branches?.find((b) => b.id === branchId)?.name ?? "";
  const ownerName = users?.find((u) => u.id === ownerId)?.name ?? "";

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-tertiary" />
        <input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="h-[34px] w-72 rounded-md border border-border-subtle bg-surface pr-3 pl-8 text-xs text-text-primary outline-none placeholder:text-text-tertiary focus:border-accent-primary"
        />
      </div>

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

      <ViewSwitcher
        className="ml-auto"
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
