"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Pencil, Plus, Printer, Send, Trash2 } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { InvoiceShipping } from "./invoice-shipping";
import { Link, useRouter } from "@/i18n/navigation";
import { useGetInvoiceQuery } from "@/lib/api/invoices.api";
import { Skeleton } from "@/components/ui/skeleton";
import { Button, buttonVariants } from "@/components/ui/button";
import { SalesDocument } from "@/components/sales/sales-document";
import { useRemindInvoiceMutation } from "@/lib/api/analytics.api";
import { InvoiceStatusBadge } from "./invoice-status-badge";
import { InvoiceStatusSelect } from "./invoice-status-select";
import { InvoiceFormSheet } from "./invoice-form-sheet";
import { DeleteInvoiceDialog } from "./delete-invoice-dialog";
import { AddPaymentSheet } from "./add-payment-sheet";
import { PermissionGuard } from "@/components/guards/permission-guard";
import type { Invoice, LineItem } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

export function InvoiceDetailContent({ id }: { id: string }) {
  const t = useTranslations("pages.invoices");
  const tMethod = useTranslations("enums.paymentMethod");
  const router = useRouter();
  const locale = useLocale();
  const { data: invoice, isLoading } = useGetInvoiceQuery(id);

  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [remind, { isLoading: reminding }] = useRemindInvoiceMutation();
  const [now] = useState(() => Date.now());

  const dateFormatter = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
  });

  if (isLoading || !invoice) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const contactName = [invoice.contact?.firstName, invoice.contact?.lastName].filter(Boolean).join(" ");
  const totalPaid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, invoice.amount - totalPaid);
  const due = invoice.dueDate && !Number.isNaN(new Date(invoice.dueDate).getTime()) ? new Date(invoice.dueDate) : null;
  const rows: LineItem[] =
    invoice.items && invoice.items.length > 0
      ? invoice.items
      : [
          {
            id: "amount",
            productId: null,
            name: invoice.deal?.title || invoice.notes || invoice.invoiceNumber,
            sku: null,
            quantity: 1,
            unit: null,
            unitPrice: invoice.amount,
            discountPercent: 0,
            taxPercent: 0,
            net: invoice.amount,
            tax: 0,
            total: invoice.amount,
          },
        ];
  const totals = invoice.totals ?? { gross: invoice.amount, discount: 0, net: invoice.amount, tax: 0, total: invoice.amount };
  const canRemind = invoice.status !== "Paid" && invoice.status !== "Cancelled" && invoice.status !== "Draft";

  const doRemind = async () => {
    try {
      const r = await remind(invoice.id).unwrap();
      toast.success(t("reminded", { channel: r.channel === "email" ? "E-mail" : "WhatsApp" }));
    } catch (e) {
      if ((e as { status?: unknown })?.status === 422) toast.error(t("remindNoChannel"));
    }
  };

  return (
    <div className="space-y-4">
      {/* design G28c: number, status, client · deal; actions on the right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-[22px] leading-7 font-semibold text-text-primary">{invoice.invoiceNumber}</h1>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <p className="mt-0.5 truncate text-[13px] text-text-secondary">
            {invoice.contact ? (
              <Link href={`/contacts/${invoice.contact.id}`} className="hover:underline">
                {contactName}
              </Link>
            ) : (
              contactName || "—"
            )}
            {invoice.deal && (
              <>
                {" · "}
                <Link href={`/deals/${invoice.deal.id}`} className="hover:underline">
                  {invoice.deal.title}
                </Link>
              </>
            )}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <Link href={`/invoices/${invoice.id}/print`} className={buttonVariants({ variant: "outline" })}>
            <Printer className="size-3.5" />
            PDF
          </Link>
          {canRemind && (
            <Button variant="outline" onClick={doRemind} disabled={reminding}>
              <Send className="size-3.5" />
              {t("remind")}
            </Button>
          )}
          <InvoiceStatusSelect invoiceId={invoice.id} status={invoice.status} />
          <PermissionGuard module="invoices" action="update">
            <Button onClick={() => setPaymentOpen(true)}>
              <Plus className="size-3.5" />
              {t("addPayment")}
            </Button>
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary"
              aria-label={t("edit")}
            >
              <Pencil className="size-4" />
            </button>
          </PermissionGuard>
          {invoice.status === "Draft" && (
            <PermissionGuard module="invoices" action="delete">
              <button
                type="button"
                onClick={() => setDeletingInvoice(invoice)}
                className="flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-danger-bg hover:text-danger"
                aria-label={t("delete")}
              >
                <Trash2 className="size-4" />
              </button>
            </PermissionGuard>
          )}
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        {/* the document itself, always on a white sheet (as printed) */}
        <div className="min-w-0 rounded-[10px] border border-border-subtle bg-fill/60 p-4 sm:p-6">
          <SalesDocument
            embedded
            kind="invoice"
            number={invoice.invoiceNumber}
            date={invoice.issueDate}
            dueDate={invoice.dueDate}
            title={invoice.deal?.title}
            client={invoice.contact ?? null}
            rows={rows}
            totals={totals}
            currency={invoice.currency}
            notes={invoice.notes}
            backHref={`/invoices/${invoice.id}`}
          />
        </div>

        <aside className="space-y-4">
          <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-[12px] text-text-secondary">{t("toPay")}</span>
              <span className="text-[20px] font-semibold text-text-primary tabular-nums">{formatCurrency(balance, invoice.currency, locale)}</span>
            </div>
            <div className="mt-1 flex justify-between gap-3 text-[11px] text-text-tertiary">
              <span>{t("paidSoFar", { amount: formatCurrency(totalPaid, invoice.currency, locale) })}</span>
              {due && <span className={cn(due.getTime() < now && balance > 0 && "text-danger")}>{t("dueShort", { date: dateFormatter.format(due) })}</span>}
            </div>
          </section>

          <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
            <h3 className="text-[13px] font-semibold text-text-primary">{t("payments")}</h3>
            {invoice.payments.length === 0 ? (
              <p className="mt-2 text-[12px] text-text-tertiary">{t("noPayments")}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {invoice.payments.map((payment) => (
                  <li key={payment.id} className="flex items-start justify-between gap-3 text-[12px]">
                    <span className="min-w-0">
                      <span className="block text-text-primary">{tMethod(payment.method)}</span>
                      <span className="block text-text-tertiary">
                        {payment.paidAt && !Number.isNaN(new Date(payment.paidAt).getTime()) ? dateTimeFormatter.format(new Date(payment.paidAt)) : "—"}
                        {payment.notes ? ` · ${payment.notes}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold text-text-primary tabular-nums">{formatCurrency(payment.amount, invoice.currency, locale)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <InvoiceShipping invoice={invoice} />
        </aside>
      </div>

      <InvoiceFormSheet open={editOpen} onOpenChange={setEditOpen} invoice={invoice} />
      <AddPaymentSheet open={paymentOpen} onOpenChange={setPaymentOpen} invoiceId={invoice.id} />
      <DeleteInvoiceDialog
        invoice={deletingInvoice}
        onOpenChange={(open) => !open && setDeletingInvoice(null)}
        onDeleted={() => router.push("/invoices")}
      />
    </div>
  );
}
