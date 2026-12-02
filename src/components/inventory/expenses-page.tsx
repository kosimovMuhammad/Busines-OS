"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Archive, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { PageHeader } from "@/components/layout/page-header";
import { Initials } from "@/components/finance/finance-ui";
import { useRole } from "@/lib/hooks/useRole";
import { useArchiveExpenseMutation, useGetExpenseSummaryQuery, useGetExpensesQuery } from "@/lib/api/expenses.api";
import { useGetInvoiceSummaryQuery } from "@/lib/api/invoices.api";
import { intlLocale } from "@/lib/chat/format";
import { cn } from "@/lib/utils";
import type { Expense } from "@/types/api";
import { ExpenseFormSheet } from "./expense-form-sheet";
import { DeleteExpenseDialog } from "./delete-expense-dialog";

const LIMIT = 20;

/**
 * Design G30, "Expenses": the month's total, its share of revenue and the expenses without a receipt,
 * the month's list, and the spending by category on the right.
 */
export function ExpensesPage() {
  const t = useTranslations("pages.inventory.expenses");
  const tp = useTranslations("pages.expensesPage");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const { hasRole } = useRole();
  const canEdit = hasRole(["Owner", "Admin", "Manager"]);

  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState(1);
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const last = new Date(now.getFullYear(), now.getMonth() + offset + 1, 0);
  const prevFirst = new Date(first.getFullYear(), first.getMonth() - 1, 1);
  const prevLast = new Date(first.getFullYear(), first.getMonth(), 0);
  // UTC instants: the API (Npgsql timestamptz) rejects times without a zone with a 500
  const range = { from: first.toISOString(), to: new Date(last.getFullYear(), last.getMonth(), last.getDate(), 23, 59, 59).toISOString() };

  const { data, isLoading } = useGetExpensesQuery({ ...range, page, limit: LIMIT });
  const { data: summary } = useGetExpenseSummaryQuery(range);
  const { data: prev } = useGetExpenseSummaryQuery({ from: prevFirst.toISOString(), to: new Date(prevLast.getFullYear(), prevLast.getMonth(), prevLast.getDate(), 23, 59, 59).toISOString() });
  const { data: invoices } = useGetInvoiceSummaryQuery({ months: 1 });
  const [archive] = useArchiveExpenseMutation();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const money = (v: number, digits = 2) =>
    new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  const monthLabel = new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" }).format(first);
  const dayLabel = new Intl.DateTimeFormat(intlLocale(locale), { day: "2-digit", month: "2-digit" });
  const currency = summary?.currency ?? "TJS";
  const rows = data?.data ?? [];
  const total = summary?.total ?? 0;
  const share = offset === 0 && invoices && invoices.paidThisMonth > 0 ? (total / invoices.paidThisMonth) * 100 : null;
  const noReceipt = rows.filter((e) => !e.receiptFileId).length;
  const categories = [...(summary?.byCategory ?? [])].sort((a, b) => b.amount - a.amount);
  const maxCat = Math.max(1, ...categories.map((c) => c.amount));
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const openCreate = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={tNav("expenses")}
        beside={
          <span className="flex items-center gap-1 text-[13px] text-text-secondary">
            <button type="button" aria-label={tp("prevMonth")} onClick={() => { setOffset((o) => o - 1); setPage(1); }} className="rounded p-0.5 hover:bg-fill">
              <ChevronLeft className="size-3.5" />
            </button>
            <span className="min-w-28 text-center">{monthLabel}</span>
            <button type="button" aria-label={tp("nextMonth")} disabled={offset >= 0} onClick={() => { setOffset((o) => Math.min(0, o + 1)); setPage(1); }} className="rounded p-0.5 hover:bg-fill disabled:opacity-30">
              <ChevronRight className="size-3.5" />
            </button>
          </span>
        }
        actions={
          canEdit ? (
            <Button type="button" onClick={openCreate}>
              <Plus className="size-4" />
              {t("create")}
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <Skeleton className="h-64 w-full rounded-[10px]" />
      ) : rows.length === 0 ? (
        <div
          className="flex min-h-[420px] items-center justify-center rounded-[10px] border border-border-subtle p-6"
          style={{ backgroundImage: "repeating-linear-gradient(135deg, transparent 0 14px, var(--border-soft) 14px 15px)" }}
        >
          <div className="max-w-sm rounded-[10px] border border-border-subtle bg-surface px-8 py-7 text-center">
            <span className="mx-auto flex size-9 items-center justify-center rounded-md bg-fill text-text-secondary">
              <Wallet className="size-4" />
            </span>
            <p className="mt-3 text-[15px] font-semibold text-text-primary">{tp("emptyTitle", { month: monthLabel })}</p>
            <p className="mt-1 text-[12px] text-text-secondary">{tp("emptyHint")}</p>
            {canEdit && (
              <Button type="button" variant="outline" className="mt-4" onClick={openCreate}>
                <Plus className="size-3.5" />
                {t("create")}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle sm:grid-cols-3">
              <div className="bg-surface p-4">
                <p className="text-[12px] text-text-secondary">{tp("total", { month: monthLabel })}</p>
                <p className="mt-1 text-[20px] font-semibold text-text-primary tabular-nums">
                  {money(total)} <span className="text-[12px] font-normal text-text-secondary">{currency}</span>
                </p>
                {prev && <p className="mt-0.5 text-[12px] text-text-tertiary tabular-nums">{tp("prev", { value: money(prev.total) })}</p>}
              </div>
              <div className="bg-surface p-4">
                <p className="text-[12px] text-text-secondary">{tp("share")}</p>
                <p className="mt-1 text-[20px] font-semibold text-text-primary tabular-nums">{share == null ? "—" : `${money(share, 1)} %`}</p>
                <p className="mt-0.5 text-[12px] text-text-tertiary">{tp("shareHint")}</p>
              </div>
              <div className="bg-surface p-4">
                <p className="text-[12px] text-text-secondary">{tp("noReceipt")}</p>
                <p className={cn("mt-1 text-[20px] font-semibold tabular-nums", noReceipt > 0 ? "text-warning" : "text-text-primary")}>{noReceipt}</p>
                <p className="mt-0.5 text-[12px] text-text-tertiary">{tp("noReceiptHint")}</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
              <table className="w-full min-w-[640px] text-[13px]">
                <thead>
                  <tr className="border-b border-border-subtle bg-fill/60 text-left text-[12px] text-text-secondary">
                    <th className="px-4 py-2 font-normal">{t("columnDate")}</th>
                    <th className="px-4 py-2 font-normal">{t("columnDescription")}</th>
                    <th className="px-4 py-2 font-normal">{t("columnCategory")}</th>
                    <th className="px-4 py-2 text-right font-normal">{tp("amount", { currency })}</th>
                    <th className="px-4 py-2 font-normal">{t("columnPaidBy")}</th>
                    <th className="w-24 px-2 py-2" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.id} className="group border-b border-border-soft last:border-0 hover:bg-fill/50">
                      <td className="px-4 py-2.5 text-text-secondary tabular-nums">{dayLabel.format(new Date(e.date))}</td>
                      <td className="max-w-[260px] truncate px-4 py-2.5 font-medium text-text-primary">{e.description || "—"}</td>
                      <td className="px-4 py-2.5">
                        {e.category ? <span className="rounded-md bg-fill px-2 py-0.5 text-[12px] text-text-secondary">{e.category}</span> : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right font-medium text-text-primary tabular-nums">{money(e.amount)}</td>
                      <td className="px-4 py-2.5">
                        <span className="flex items-center gap-2" title={e.paidByName}>
                          <Initials name={e.paidByName} className="size-6 text-[9px]" />
                          <span className="truncate text-text-secondary">{e.paidByName}</span>
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-right whitespace-nowrap">
                        {canEdit && (
                          <span className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                            <Button type="button" variant="ghost" size="icon-sm" aria-label={t("edit")} onClick={() => { setEditing(e); setSheetOpen(true); }}>
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button type="button" variant="ghost" size="icon-sm" aria-label={t("archive")} onClick={() => archive(e.id)}>
                              <Archive className="size-3.5" />
                            </Button>
                            <Button type="button" variant="ghost" size="icon-sm" aria-label={t("delete")} onClick={() => setDeleting(e)}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {totalPages > 1 && <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />}
          </div>

          <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
            <h3 className="mb-3 text-[13px] font-semibold text-text-primary">{tp("byCategory")}</h3>
            {categories.length === 0 ? (
              <p className="text-[12px] text-text-tertiary">—</p>
            ) : (
              <ul className="space-y-2.5">
                {categories.map((c) => (
                  <li key={c.category} className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 text-[13px]">
                    <span className="truncate text-text-primary">{c.category}</span>
                    <span className="h-1.5 overflow-hidden rounded-full bg-fill">
                      <span className="block h-full rounded-full bg-accent-primary" style={{ width: `${(c.amount / maxCat) * 100}%` }} />
                    </span>
                    <span className="text-right text-text-secondary tabular-nums">{money(c.amount, 0)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ExpenseFormSheet open={sheetOpen} onOpenChange={setSheetOpen} expense={editing} />
      <DeleteExpenseDialog expense={deleting} onOpenChange={(open) => !open && setDeleting(null)} />
    </div>
  );
}
