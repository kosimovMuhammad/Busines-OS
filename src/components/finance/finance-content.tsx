"use client";

import { useOpenOnNew } from "@/lib/hooks/useOpenOnNew";
import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Plus, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { AddPaymentSheet } from "@/components/invoices/add-payment-sheet";
import { DeleteInvoiceDialog } from "@/components/invoices/delete-invoice-dialog";
import { ShipDialog } from "@/components/invoices/invoice-shipping";
import { useGetInvoiceQuery, useGetInvoiceSummaryQuery, useUpdateInvoiceStatusMutation } from "@/lib/api/invoices.api";
import { useRemindInvoiceMutation } from "@/lib/api/analytics.api";
import { cn } from "@/lib/utils";
import type { Invoice } from "@/types/api";
import { BASE_CURRENCY, useMoney } from "./finance-ui";
import { InvoicesPanel } from "./invoices-panel";
import { InvoiceDialog } from "./invoice-dialog";
import { InvoiceSheet } from "./invoice-sheet";
import type { InvoiceActions } from "./invoice-menu";
import { intlLocale } from "@/lib/chat/format";

function Kpi({
  label,
  value,
  currency,
  loading,
  tone,
  children,
}: {
  label: string;
  /** kept for callers; the Nexus OS strip shows no icon */
  icon?: LucideIcon;
  value: string;
  currency: string;
  loading: boolean;
  tone?: "danger";
  children: ReactNode;
}) {
  return (
    // one cell of the summary strip (cells are split by 1px lines, see the wrapper)
    <div className="flex min-w-0 flex-col p-4">
      <span className="truncate text-[12px] text-text-secondary">{label}</span>
      {loading ? (
        <Skeleton className="mt-1.5 h-6 w-3/4" />
      ) : (
        <p className={cn("mt-1 truncate text-[20px] leading-7 font-semibold tracking-[-0.01em] tabular-nums", tone === "danger" ? "text-danger" : "text-text-primary")}>
          {value} {currency && <span className="text-[12px] font-normal text-text-secondary">{currency}</span>}
        </p>
      )}
      <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-text-secondary [&_svg]:hidden">{children}</p>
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
 * Design G1, "Invoices": four totals in one strip, then the list with status tabs.
 * Spending lives on its own page (/expenses); every dialog that changes an invoice is owned here.
 */
export function FinanceContent() {
  const t = useTranslations("pages.finance");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const money = useMoney(locale);
  const summary = useGetInvoiceSummaryQuery({ months: 1, currency: BASE_CURRENCY });
  const monthName = new Intl.DateTimeFormat(intlLocale(locale), { month: "long" }).format(new Date());

  const [invoiceDialog, setInvoiceDialog] = useState<{ open: boolean; invoice: Invoice | null }>({ open: false, invoice: null });
  useOpenOnNew(() => setInvoiceDialog({ open: true, invoice: null }));
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [payFor, setPayFor] = useState<string | null>(null);
  const [shipFor, setShipFor] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);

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
  const drafts = s?.countByStatus.Draft ?? 0;
  const paidCount = s?.countByStatus.Paid ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title={tNav("invoicing")}
        actions={
          <PermissionGuard module="invoices" action="create">
            <Button type="button" onClick={() => setInvoiceDialog({ open: true, invoice: null })}>
              <Plus className="size-4" />
              {t("newInvoice")}
            </Button>
          </PermissionGuard>
        }
      />

      <div className="grid grid-cols-2 overflow-hidden rounded-[10px] border border-border-subtle bg-surface xl:grid-cols-4 [&>*:nth-child(2)]:border-l [&>*:nth-child(4)]:border-l [&>*:nth-child(n+3)]:max-xl:border-t xl:[&>*:nth-child(3)]:border-l [&>*]:border-border-subtle">
        <Kpi label={t("kpi.paidMonth", { month: monthName })} loading={summary.isLoading} value={money(s?.paidThisMonth ?? 0)} currency={cur}>
          {t("kpi.invoices", { count: paidCount })}
        </Kpi>
        <Kpi label={t("kpi.sent")} loading={summary.isLoading} value={money(s?.outstandingAmount ?? 0)} currency={cur}>
          {t("kpi.invoices", { count: s?.outstandingCount ?? 0 })}
        </Kpi>
        <Kpi label={t("kpi.overdue")} tone={(s?.overdueAmount ?? 0) > 0 ? "danger" : undefined} loading={summary.isLoading} value={money(s?.overdueAmount ?? 0)} currency={cur}>
          <span className={cn((s?.overdueCount ?? 0) > 0 && "text-danger")}>{t("kpi.invoices", { count: s?.overdueCount ?? 0 })}</span>
        </Kpi>
        <Kpi label={t("kpi.drafts")} loading={summary.isLoading} value={String(drafts)} currency="">
          {t("kpi.draftsNote")}
        </Kpi>
      </div>

      <InvoicesPanel summary={s} actions={actions} />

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
    </div>
  );
}
