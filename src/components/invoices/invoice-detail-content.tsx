"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, CreditCard, Pencil, Printer, Receipt, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { InvoiceShipping } from "./invoice-shipping";
import { Link, useRouter } from "@/i18n/navigation";
import { useGetInvoiceQuery } from "@/lib/api/invoices.api";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { InvoiceStatusSelect } from "./invoice-status-select";
import { InvoiceFormSheet } from "./invoice-form-sheet";
import { DeleteInvoiceDialog } from "./delete-invoice-dialog";
import { AddPaymentSheet } from "./add-payment-sheet";
import { PermissionGuard } from "@/components/guards/permission-guard";
import type { Invoice } from "@/types/api";

export function InvoiceDetailContent({ id }: { id: string }) {
  const t = useTranslations("pages.invoices");
  const tMethod = useTranslations("enums.paymentMethod");
  const router = useRouter();
  const locale = useLocale();
  const { data: invoice, isLoading } = useGetInvoiceQuery(id);

  const [editOpen, setEditOpen] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);

  const dateFormatter = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const dateTimeFormatter = new Intl.DateTimeFormat(locale, {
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

  const contactName = [invoice.contact?.firstName, invoice.contact?.lastName]
    .filter(Boolean)
    .join(" ");
  const totalPaid = invoice.payments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-4">
      <Link
        href="/invoices"
        className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="size-4" />
        {t("backToList")}
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
        <div className="flex items-center gap-4">
          <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-surface-elevated text-text-tertiary">
            <Receipt className="size-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-text-primary">
              {invoice.invoiceNumber}
            </h1>
            {invoice.contact ? (
              <Link
                href={`/contacts/${invoice.contact.id}`}
                className="text-sm text-text-secondary hover:underline"
              >
                {contactName}
              </Link>
            ) : (
              <p className="text-sm text-text-secondary">{contactName || "—"}</p>
            )}
            {invoice.deal && (
              <p className="text-xs text-text-tertiary">{invoice.deal.title}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/invoices/${invoice.id}/print`}
            className="flex size-8 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-elevated hover:text-text-primary"
            aria-label={t("print")}
            title={t("print")}
          >
            <Printer className="size-4" />
          </Link>
          <InvoiceStatusSelect invoiceId={invoice.id} status={invoice.status} />
          <PermissionGuard module="invoices" action="update">
            <button
              type="button"
              onClick={() => setEditOpen(true)}
              className="flex size-8 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-elevated hover:text-text-primary"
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
                className="flex size-8 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-danger/10 hover:text-danger"
                aria-label={t("delete")}
              >
                <Trash2 className="size-4" />
              </button>
            </PermissionGuard>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border-subtle bg-surface p-4">
          <p className="text-xs font-medium text-text-tertiary uppercase">{t("amount")}</p>
          <p className="mt-1 text-lg font-semibold text-text-primary">
            {formatCurrency(invoice.amount, invoice.currency, locale)}
          </p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4">
          <p className="text-xs font-medium text-text-tertiary uppercase">{t("paid")}</p>
          <p className="mt-1 text-lg font-semibold text-text-primary">
            {formatCurrency(totalPaid, invoice.currency, locale)}
          </p>
        </div>
        <div className="rounded-2xl border border-border-subtle bg-surface p-4">
          <p className="text-xs font-medium text-text-tertiary uppercase">{t("dueDate")}</p>
          <p className="mt-1 text-lg font-semibold text-text-primary">
            {invoice.dueDate && !Number.isNaN(new Date(invoice.dueDate).getTime())
              ? dateFormatter.format(new Date(invoice.dueDate))
              : "—"}
          </p>
        </div>
      </div>

      {invoice.items && invoice.items.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-border-subtle bg-surface p-4">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-text-tertiary">
                <th className="pb-2 font-normal">{t("items.item")}</th>
                <th className="pb-2 text-right font-normal">{t("items.quantity")}</th>
                <th className="pb-2 text-right font-normal">{t("items.price")}</th>
                <th className="pb-2 text-right font-normal">{t("items.total")}</th>
              </tr>
            </thead>
            <tbody>
              {invoice.items.map((row) => (
                <tr key={row.id} className="border-t border-border-subtle">
                  <td className="py-2 text-text-primary">
                    {row.name}
                    {(row.discountPercent > 0 || row.taxPercent > 0) && (
                      <span className="ml-2 text-xs text-text-tertiary">
                        {[
                          row.discountPercent > 0 ? `−${row.discountPercent}%` : null,
                          row.taxPercent > 0 ? `+${row.taxPercent}%` : null,
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      </span>
                    )}
                  </td>
                  <td className="py-2 text-right tabular-nums text-text-secondary">{row.quantity}</td>
                  <td className="py-2 text-right tabular-nums text-text-secondary">
                    {formatCurrency(row.unitPrice, invoice.currency, locale)}
                  </td>
                  <td className="py-2 text-right font-medium tabular-nums text-text-primary">
                    {formatCurrency(row.total, invoice.currency, locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <InvoiceShipping invoice={invoice} />

      {invoice.notes && (
        <div className="rounded-2xl border border-border-subtle bg-surface p-4">
          <p className="text-xs font-medium text-text-tertiary uppercase">{t("notes")}</p>
          <p className="mt-1 text-sm whitespace-pre-wrap text-text-secondary">
            {invoice.notes}
          </p>
        </div>
      )}

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="text-sm font-medium text-text-primary">{t("payments")}</h4>
          <PermissionGuard module="invoices" action="update">
            <Button type="button" size="sm" variant="outline" onClick={() => setPaymentOpen(true)}>
              {t("addPayment")}
            </Button>
          </PermissionGuard>
        </div>

        {invoice.payments.length === 0 ? (
          <EmptyState icon={CreditCard} title={t("noPayments")} />
        ) : (
          <ul className="space-y-2">
            {invoice.payments.map((payment) => (
              <li
                key={payment.id}
                className="flex items-center justify-between rounded-lg border border-border-subtle bg-surface p-3 text-sm"
              >
                <div>
                  <p className="text-text-primary">
                    {formatCurrency(payment.amount, invoice.currency, locale)} · {tMethod(payment.method)}
                  </p>
                  <p className="text-xs text-text-tertiary">
                    {payment.paidAt && !Number.isNaN(new Date(payment.paidAt).getTime())
                      ? dateTimeFormatter.format(new Date(payment.paidAt))
                      : "—"}
                  </p>
                </div>
                {payment.notes && (
                  <p className="max-w-xs truncate text-xs text-text-tertiary">{payment.notes}</p>
                )}
              </li>
            ))}
          </ul>
        )}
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
