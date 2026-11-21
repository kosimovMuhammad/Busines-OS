"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Archive, ArchiveRestore, MoreHorizontal, Pencil, Receipt, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { SearchInput } from "@/components/layout/page-header";
import { useArchiveExpenseMutation, useGetExpensesQuery, useRestoreExpenseMutation } from "@/lib/api/expenses.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { Expense } from "@/types/api";
import { RangeLabel, cardClass, categoryColor, pillTriggerClass, useMoney } from "./finance-ui";

const LIMIT = 10;
const ALL = "__all__";

const dateInputClass =
  "h-9 rounded-full border border-border-subtle bg-surface px-3.5 text-xs text-text-primary shadow-[0_1px_2px_rgba(60,30,20,0.05)] focus:ring-2 focus:ring-[#c8a165]/30 focus:outline-none";

/** The expenses tab: filters in one row above the table, then the table and its pages. */
export function ExpensesPanel({
  categories,
  colorOrder,
  onEdit,
  onDelete,
}: {
  /** what the category filter offers */
  categories: string[];
  /** all categories in their fixed colour order */
  colorOrder: string[];
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}) {
  const t = useTranslations("pages.finance.expenses");
  const locale = useLocale();
  const money = useMoney(locale);
  const date = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
  const canEdit = useCanMutate("expenses", "update");
  const canDelete = useCanMutate("expenses", "delete");

  const [searchInput, setSearchInput] = useState("");
  const search = useDebounce(searchInput, 300);
  const [category, setCategory] = useState("");
  const [paidById, setPaidById] = useState("");
  const [branchId, setBranchId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [archived, setArchived] = useState(false);
  const [page, setPage] = useState(1);
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  const { data: users } = useGetUsersQuery();
  const { data: branches } = useGetBranchesQuery();
  const { data, isLoading, isFetching } = useGetExpensesQuery({
    search: search.trim() || undefined,
    category: category || undefined,
    paidById: paidById || undefined,
    branchId: branchId || undefined,
    from: from ? `${from}T00:00:00` : undefined,
    to: to ? `${to}T23:59:59` : undefined,
    includeArchived: archived,
    page,
    limit: LIMIT,
  });
  const [archiveExpense] = useArchiveExpenseMutation();
  const [restoreExpense] = useRestoreExpenseMutation();

  const rows = data?.data ?? [];
  const total = data?.total ?? 0;
  const filtered = !!(search || category || paidById || branchId || from || to);

  const filterSelect = (value: string, set: (v: string) => void, all: string, items: { id: string; label: string }[]) => (
    <Select value={value || ALL} onValueChange={(v) => reset(set)(!v || v === ALL ? "" : v)}>
      <SelectTrigger className={pillTriggerClass} aria-label={all}>
        <SelectValue>{(v: string) => (v === ALL ? all : (items.find((i) => i.id === v)?.label ?? all))}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{all}</SelectItem>
        {items.map((i) => (
          <SelectItem key={i.id} value={i.id}>
            {i.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-semibold text-text-primary">{t("title")}</h3>
        <SearchInput
          value={searchInput}
          onChange={reset(setSearchInput)}
          placeholder={t("search")}
          className="max-w-64 [&_input]:h-9 [&_input]:rounded-xl [&_input]:text-xs"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filterSelect(category, setCategory, t("allCategories"), categories.map((c) => ({ id: c, label: c })))}
        {filterSelect(paidById, setPaidById, t("allPeople"), (users ?? []).map((u) => ({ id: u.id, label: u.name })))}
        {(branches?.length ?? 0) > 0 &&
          filterSelect(branchId, setBranchId, t("allBranches"), (branches ?? []).map((b) => ({ id: b.id, label: b.name })))}
        <input type="date" aria-label={t("from")} className={dateInputClass} value={from} onChange={(e) => reset(setFrom)(e.target.value)} />
        <span className="text-text-tertiary">—</span>
        <input type="date" aria-label={t("to")} className={dateInputClass} value={to} onChange={(e) => reset(setTo)(e.target.value)} />
        <label className="ml-1 flex items-center gap-2 text-xs text-text-secondary">
          <Switch checked={archived} onCheckedChange={(c) => reset(setArchived)(c === true)} />
          {t("showArchived")}
        </label>
      </div>

      <div className={cn(cardClass, "overflow-x-auto")}>
        <table className="w-full min-w-[880px] text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-left text-xs text-text-secondary">
              <th className="px-5 py-4 font-normal">{t("description")}</th>
              <th className="px-5 py-4 font-normal">{t("category")}</th>
              <th className="px-5 py-4 font-normal">{t("amount")}</th>
              <th className="px-5 py-4 font-normal">{t("date")}</th>
              <th className="px-5 py-4 font-normal">{t("paidBy")}</th>
              <th className="px-5 py-4 font-normal">{t("branch")}</th>
              <th className="w-16 px-5 py-4" aria-label={t("actions")} />
            </tr>
          </thead>
          <tbody>
            {isLoading || (isFetching && rows.length === 0)
              ? Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b border-border-subtle last:border-0">
                    <td colSpan={7} className="px-5 py-4">
                      <Skeleton className="h-9 w-full" />
                    </td>
                  </tr>
                ))
              : rows.map((e) => (
                  <tr
                    key={e.id}
                    className={cn("border-b border-border-subtle last:border-0", (isFetching || e.isArchived) && "opacity-60")}
                  >
                    <td className="px-5 py-5 text-text-primary">{e.description || "—"}</td>
                    <td className="px-5 py-5">
                      {e.category ? (
                        <span className="inline-flex items-center gap-1.5 rounded-md bg-surface-elevated px-2 py-1 text-[11px] text-text-secondary">
                          <span aria-hidden className="size-1.5 rounded-full" style={{ backgroundColor: categoryColor(e.category, colorOrder) }} />
                          {e.category}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-5 font-semibold whitespace-nowrap text-text-primary tabular-nums">
                      {money(Number(e.amount))} {e.currency}
                    </td>
                    <td className="px-5 py-5 text-text-tertiary tabular-nums">{date.format(new Date(e.date))}</td>
                    <td className="px-5 py-5 text-text-primary">{e.paidByName}</td>
                    <td className="px-5 py-5 text-text-secondary">{e.branchName ?? "—"}</td>
                    <td className="px-5 py-5 text-right">
                      {(canEdit || canDelete) && (
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            aria-label={t("menu")}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                          >
                            <MoreHorizontal className="size-4" />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44 rounded-2xl p-1.5">
                            <DropdownMenuItem className="gap-2.5 rounded-lg px-2.5 py-2" disabled={!canEdit} onClick={() => onEdit(e)}>
                              <Pencil /> {t("edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="gap-2.5 rounded-lg px-2.5 py-2"
                              disabled={!canEdit}
                              onClick={() => (e.isArchived ? restoreExpense(e.id) : archiveExpense(e.id))}
                            >
                              {e.isArchived ? <ArchiveRestore /> : <Archive />}
                              {e.isArchived ? t("restore") : t("archive")}
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              variant="destructive"
                              className="gap-2.5 rounded-lg px-2.5 py-2"
                              disabled={!canDelete}
                              onClick={() => onDelete(e)}
                            >
                              <Trash2 /> {t("delete")}
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </td>
                  </tr>
                ))}
          </tbody>
        </table>
        {!isLoading && !isFetching && rows.length === 0 && (
          <EmptyState icon={Receipt} title={filtered ? t("nothingFound") : t("empty")} />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <RangeLabel page={page} limit={LIMIT} total={total}>
          {(a, b) => t("range", { from: a, to: b, total })}
        </RangeLabel>
        <div className="ml-auto">
          <Pagination page={page} totalPages={Math.max(1, Math.ceil(total / LIMIT))} onPageChange={setPage} />
        </div>
      </div>
    </div>
  );
}
