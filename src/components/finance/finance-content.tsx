"use client";

import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Banknote, CalendarDays, CircleAlert, CircleCheck, Clock, FileText, Plus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { AddPaymentSheet } from "@/components/invoices/add-payment-sheet";
import { DeleteInvoiceDialog } from "@/components/invoices/delete-invoice-dialog";
import { ShipDialog } from "@/components/invoices/invoice-shipping";
import { DeleteExpenseDialog } from "@/components/inventory/delete-expense-dialog";
import { useGetInvoiceQuery, useGetInvoiceSummaryQuery, useUpdateInvoiceStatusMutation } from "@/lib/api/invoices.api";
import { useGetExpenseSummaryQuery, useGetExpensesQuery } from "@/lib/api/expenses.api";
import { useRemindInvoiceMutation } from "@/lib/api/analytics.api";
import { useCan } from "@/lib/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { Expense, Invoice } from "@/types/api";
import { BASE_CURRENCY, cardClass, isoDay, useMoney } from "./finance-ui";
import { ExpensesDonut, RevenueChart } from "./finance-charts";
import { InvoicesPanel } from "./invoices-panel";
import { ExpensesPanel } from "./expenses-panel";
import { InvoiceDialog } from "./invoice-dialog";
import { ExpenseDialog } from "./expense-dialog";
import { InvoiceSheet } from "./invoice-sheet";
import type { InvoiceActions } from "./invoice-menu";

type Tab = "invoices" | "expenses";

function Kpi({
  label,
  icon: Icon,
  value,
  currency,
  loading,
  tone,
  children,
}: {
  label: string;
  icon: LucideIcon;
  value: string;
  currency: string;
  loading: boolean;
  tone?: "danger";
  children: ReactNode;
}) {
  return (
    <div className={cn(cardClass, "flex min-h-36 flex-col p-5")}>
      <div className="flex items-start justify-between gap-3">
        <span className="pt-2 text-xs text-text-secondary">{label}</span>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-primary/10 text-accent-text">
          <Icon className="size-4" />
        </span>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-9 w-3/4" />
      ) : (
        <p className={cn("mt-2 text-[1.9rem] leading-tight font-semibold tabular-nums", tone === "danger" ? "text-danger" : "text-text-primary")}>
          {value} <span className="text-[11px] font-normal text-text-tertiary">{currency}</span>
        </p>
      )}
      <p className="mt-auto flex items-center gap-1.5 pt-3 text-[11px] text-text-secondary">{children}</p>
    </div>
  );
}

/** Ship an invoice picked from the list (the dialog needs its rows, so it loads the invoice). */
function ShipFor({ invoiceId, onClose }: { invoiceId: string | null; onClose: () => void }) {
  const { data } = useGetInvoiceQuery(invoiceId ?? "", { skip: !invoiceId });
  if (!invoiceId || !data || data.id !== invoiceId) return null;
  return <ShipDialog invoice={data} open onOpenChange={(o) => !o && onClose()} />;
}

/**
 * Finance: money owed, late, received and spent this month; paid money per month and spending by category;
 * then invoices and expenses in two tabs. Everything that changes data opens a dialog owned here.
 */
export function FinanceContent() {
  const t = useTranslations("pages.finance");
  const locale = useLocale();
  const money = useMoney(locale);
  const params = useSearchParams();
  const canExpenses = useCan("expenses", "read");
  const [tab, setTab] = useState<Tab>(params?.get("tab") === "expenses" ? "expenses" : "invoices");
  const activeTab: Tab = canExpenses ? tab : "invoices";

  const [months, setMonths] = useState(6);
  const summary = useGetInvoiceSummaryQuery({ months, currency: BASE_CURRENCY });

  const now = new Date();
  const monthFrom = isoDay(new Date(now.getFullYear(), now.getMonth(), 1));
  const monthTo = isoDay(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(now);
  const spent = useGetExpenseSummaryQuery(
    { from: `${monthFrom}T00:00:00`, to: `${monthTo}T23:59:59`, currency: BASE_CURRENCY },
    { skip: !canExpenses }
  );
  const expenseCount = useGetExpensesQuery({ page: 1, limit: 1 }, { skip: !canExpenses });

  // categories in use first (their order fixes the colours), then the suggested ones not used yet
  const suggested = t.raw("expenseForm.suggested") as string[];
  const used = spent.data?.categories ?? [];
  const formCategories = Array.from(new Set([...used, ...suggested]));

  const [invoiceDialog, setInvoiceDialog] = useState<{ open: boolean; invoice: Invoice | null }>({ open: false, invoice: null });
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [shipFor, setShipFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);
  const [expenseDialog, setExpenseDialog] = useState<{ open: boolean; expense: Expense | null }>({ open: false, expense: null });
  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);

  const [updateStatus] = useUpdateInvoiceStatusMutation();
  const [remind] = useRemindInvoiceMutation();

  const actions: InvoiceActions = {
    open: (inv) => setSheetId(inv.id),
    edit: (inv) => setInvoiceDialog({ open: true, invoice: inv }),
    pay: (inv) => setPayFor(inv.id),
    ship: (inv) => setShipFor(inv.id),
    remove: (inv) => setDeleting(inv),
    setStatus: (inv, status) => {
      updateStatus({ id: inv.id, body: { status } })
        .unwrap()
        .then(() => toast.success(t("statusChanged")))
        .catch(() => {});
    },
    remind: (inv) => {
      remind(inv.id)
        .unwrap()
        .then((r) => toast.success(t(r.channel === "email" ? "remindedEmail" : "remindedWhatsapp")))
        .catch(() => {});
    },
  };

  const s = summary.data;
  const cur = s?.currency ?? BASE_CURRENCY;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <PermissionGuard module="expenses" action="create">
              <Button type="button" variant="outline" onClick={() => setExpenseDialog({ open: true, expense: null })}>
                <Plus className="size-4" />
                {t("addExpense")}
              </Button>
            </PermissionGuard>
            <PermissionGuard module="invoices" action="create">
              <Button type="button" onClick={() => setInvoiceDialog({ open: true, invoice: null })}>
                <Plus className="size-4" />
                {t("newInvoice")}
              </Button>
            </PermissionGuard>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label={t("kpi.outstanding")} icon={Clock} loading={summary.isLoading} value={money(s?.outstandingAmount ?? 0)} currency={cur}>
          {t("kpi.outstandingNote", { count: s?.outstandingCount ?? 0 })}
        </Kpi>
        <Kpi label={t("kpi.overdue")} icon={CircleAlert} tone="danger" loading={summary.isLoading} value={money(s?.overdueAmount ?? 0)} currency={cur}>
          <CircleAlert className="size-3.5" />
          {t("kpi.overdueNote", { count: s?.overdueCount ?? 0 })}
        </Kpi>
        <Kpi label={t("kpi.paid")} icon={CircleCheck} loading={summary.isLoading} value={money(s?.paidThisMonth ?? 0)} currency={cur}>
          <CircleCheck className="size-3.5" />
          {t("kpi.paidNote")}
        </Kpi>
        {canExpenses && (
          <Kpi label={t("kpi.spent")} icon={Banknote} loading={spent.isLoading} value={money(spent.data?.total ?? 0)} currency={spent.data?.currency ?? cur}>
            {t("kpi.spentNote")}
          </Kpi>
        )}
      </div>

      <div className={cn("grid gap-4", canExpenses && "lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]")}>
        <RevenueChart summary={s} loading={summary.isLoading} months={months} onMonthsChange={setMonths} />
        {canExpenses && <ExpensesDonut summary={spent.data} loading={spent.isLoading} />}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border-subtle">
        <div className="flex gap-6" role="tablist" aria-label={t("title")}>
          {(
            [
              { key: "invoices", icon: FileText, label: t("tabs.invoices"), count: s?.totalCount },
              ...(canExpenses ? [{ key: "expenses", icon: Banknote, label: t("tabs.expenses"), count: expenseCount.data?.total }] : []),
            ] as { key: Tab; icon: LucideIcon; label: string; count?: number }[]
          ).map((item) => {
            const active = activeTab === item.key;
            const Icon = item.icon;
            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className={cn(
                  "-mb-px inline-flex items-center gap-2 border-b-2 px-1 pb-3 text-sm transition-colors",
                  active ? "border-accent-primary font-semibold text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"
                )}
              >
                <Icon className={cn("size-4", active && "text-accent-text")} />
                {item.label}
                {item.count != null && (
                  <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-[10px] text-text-secondary tabular-nums">{item.count}</span>
                )}
              </button>
            );
          })}
        </div>
        <span className="mb-3 inline-flex items-center gap-1.5 text-xs text-text-secondary">
          <CalendarDays className="size-3.5" />
          {monthLabel}
        </span>
      </div>

      {activeTab === "invoices" ? (
        <InvoicesPanel summary={s} actions={actions} />
      ) : (
        <ExpensesPanel
          categories={used}
          colorOrder={used}
          onEdit={(e) => setExpenseDialog({ open: true, expense: e })}
          onDelete={setDeletingExpense}
        />
      )}

      <InvoiceDialog open={invoiceDialog.open} invoice={invoiceDialog.invoice} onOpenChange={(open) => setInvoiceDialog((d) => ({ ...d, open }))} />
      <InvoiceSheet invoiceId={sheetId} onOpenChange={(open) => !open && setSheetId(null)} actions={actions} />
      {payFor && <AddPaymentSheet open onOpenChange={(open) => !open && setPayFor(null)} invoiceId={payFor} />}
      <ShipFor invoiceId={shipFor} onClose={() => setShipFor(null)} />
      <DeleteInvoiceDialog
        invoice={deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        onDeleted={() => {
          if (deleting && deleting.id === sheetId) setSheetId(null);
        }}
      />
      <ExpenseDialog
        open={expenseDialog.open}
        expense={expenseDialog.expense}
        categories={formCategories}
        onOpenChange={(open) => setExpenseDialog((d) => ({ ...d, open }))}
      />
      <DeleteExpenseDialog expense={deletingExpense} onOpenChange={(open) => !open && setDeletingExpense(null)} />
    </div>
  );
}
