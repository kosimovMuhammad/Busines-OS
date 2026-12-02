"use client";

import { useLocale, useTranslations } from "next-intl";
import { Bell, CreditCard, ExternalLink, Pencil, Printer, Truck, X } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { InvoiceStatusBadge } from "@/components/invoices/invoice-status-badge";
import { useGetInvoiceQuery } from "@/lib/api/invoices.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { Invoice } from "@/types/api";
import type { InvoiceStatus } from "@/types/enums";
import { INVOICE_STATUSES, isPayable, isRemindable, type InvoiceActions } from "./invoice-menu";
import { contactLabel } from "./invoice-dialog";
import { triggerClass, useMoney } from "./finance-ui";
import { intlLocale } from "@/lib/chat/format";

/** The invoice at a glance, opened from the list: rows, totals, payments, status and the next actions. */
export function InvoiceSheet({
  invoiceId,
  onOpenChange,
  actions,
}: {
  invoiceId: string | null;
  onOpenChange: (open: boolean) => void;
  actions: InvoiceActions;
}) {
  const t = useTranslations("pages.finance.sheet");
  const tStatus = useTranslations("enums.invoiceStatus");
  const tMethod = useTranslations("enums.paymentMethod");
  const locale = useLocale();
  const money = useMoney(locale);
  const date = new Intl.DateTimeFormat(intlLocale(locale), { day: "2-digit", month: "2-digit", year: "numeric" });
  const canUpdate = useCanMutate("invoices", "update");
  const { data: inv, isLoading } = useGetInvoiceQuery(invoiceId ?? "", { skip: !invoiceId });
  const invoice = inv && inv.id === invoiceId ? inv : undefined;

  const paid = invoice?.payments.reduce((s, p) => s + p.amount, 0) ?? 0;
  const left = Math.max((invoice?.amount ?? 0) - paid, 0);
  const share = invoice && invoice.amount > 0 ? Math.min(100, (paid / invoice.amount) * 100) : 0;
  const cur = invoice?.currency ?? "";
  const asListItem = invoice as Invoice | undefined;

  return (
    <Sheet open={!!invoiceId} onOpenChange={onOpenChange}>
      <SheetContent
        showCloseButton={false}
        className="no-scrollbar flex flex-col gap-0 overflow-y-auto bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
      >
        {isLoading || !invoice || !asListItem ? (
          <div className="space-y-4 p-7">
            <SheetTitle className="sr-only">{t("loading")}</SheetTitle>
            <Skeleton className="h-10 w-1/2" />
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        ) : (
          <div className="space-y-6 p-7">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <SheetTitle className="text-2xl font-semibold text-text-primary">{invoice.invoiceNumber}</SheetTitle>
                <SheetDescription className="mt-1 truncate text-sm text-text-secondary">{contactLabel(invoice.contact)}</SheetDescription>
              </div>
              <div className="flex items-center gap-1">
                <Link
                  href={`/invoices/${invoice.id}/print`}
                  aria-label={t("print")}
                  title={t("print")}
                  className="flex size-8 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                >
                  <Printer className="size-4" />
                </Link>
                <Link
                  href={`/invoices/${invoice.id}`}
                  aria-label={t("openPage")}
                  title={t("openPage")}
                  className="flex size-8 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
                >
                  <ExternalLink className="size-4" />
                </Link>
                <button
                  type="button"
                  aria-label={t("close")}
                  onClick={() => onOpenChange(false)}
                  className="flex size-8 items-center justify-center rounded-full text-accent-text ring-1 ring-accent-primary/40 hover:bg-accent-primary/5"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <InvoiceStatusBadge status={invoice.status} />
              {canUpdate && (
                <button
                  type="button"
                  onClick={() => actions.edit(asListItem)}
                  className="inline-flex items-center gap-2 rounded-lg px-2 py-1 text-sm text-text-primary hover:bg-surface-elevated"
                >
                  <Pencil className="size-4" />
                  {t("edit")}
                </button>
              )}
            </div>

            <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
              <div>
                <dt className="text-xs text-text-secondary">{t("client")}</dt>
                <dd className="mt-1 text-text-primary">{contactLabel(invoice.contact)}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-secondary">{t("amount")}</dt>
                <dd className="mt-1 font-semibold text-text-primary tabular-nums">
                  {money(invoice.amount)} {cur}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-text-secondary">{t("issued")}</dt>
                <dd className="mt-1 text-text-primary tabular-nums">{date.format(new Date(invoice.issueDate))}</dd>
              </div>
              <div>
                <dt className="text-xs text-text-secondary">{t("due")}</dt>
                <dd className="mt-1 text-text-primary tabular-nums">{date.format(new Date(invoice.dueDate))}</dd>
              </div>
            </dl>

            {(invoice.items?.length ?? 0) > 0 && (
              <section className="space-y-3">
                <h3 className="text-sm font-semibold text-text-primary">{t("items")}</h3>
                <div className="overflow-x-auto rounded-xl">
                  <table className="w-full min-w-[420px] text-sm">
                    <thead>
                      <tr className="bg-surface-elevated/70 text-left text-xs text-text-secondary">
                        <th className="px-4 py-3 font-normal">{t("name")}</th>
                        <th className="px-4 py-3 font-normal">{t("qty")}</th>
                        <th className="px-4 py-3 font-normal">{t("price")}</th>
                        <th className="px-4 py-3 font-normal">{t("sum")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoice.items!.map((r) => (
                        <tr key={r.id} className="bg-surface-elevated/30">
                          <td className="px-4 py-3">
                            <span className="block text-text-primary">{r.name}</span>
                            {r.sku && <span className="block text-[11px] text-accent-text">{r.sku}</span>}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-text-primary tabular-nums">
                            {r.quantity} {r.unit ?? ""}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-text-primary tabular-nums">
                            {money(r.unitPrice)} {cur}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-text-primary tabular-nums">
                            {money(r.total)} {cur}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {invoice.totals && (
                  <dl className="space-y-2 rounded-[10px] bg-surface-elevated/70 p-5 text-sm">
                    {(
                      [
                        ["gross", invoice.totals.gross],
                        ["discount", invoice.totals.discount],
                        ["net", invoice.totals.net],
                        ["tax", invoice.totals.tax],
                      ] as const
                    ).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 text-text-secondary">
                        <dt>{t(k)}</dt>
                        <dd className="tabular-nums">
                          {money(v)} {cur}
                        </dd>
                      </div>
                    ))}
                    <div className="flex justify-between gap-3 border-t border-border-subtle pt-3 text-base font-semibold text-text-primary">
                      <dt>{t("total")}</dt>
                      <dd className="tabular-nums">
                        {money(invoice.totals.total)} {cur}
                      </dd>
                    </div>
                  </dl>
                )}
              </section>
            )}

            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-text-primary">{t("payments")}</h3>
              <div className="flex justify-between gap-3 text-xs text-text-secondary">
                <span>{t("paid", { value: `${money(paid)} ${cur}` })}</span>
                <span>{t("left", { value: `${money(left)} ${cur}` })}</span>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-selected"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(share)}
                aria-label={t("payments")}
              >
                <div className="h-full rounded-full bg-accent-primary" style={{ width: `${share}%` }} />
              </div>
              {invoice.payments.length === 0 ? (
                <p className="text-sm text-text-tertiary">{t("noPayments")}</p>
              ) : (
                <ul className="divide-y divide-border-subtle border-b border-border-subtle">
                  {invoice.payments.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                      <span>
                        <span className="block text-sm text-text-primary">{tMethod(p.method)}</span>
                        <span className="block text-[11px] text-text-tertiary tabular-nums">{date.format(new Date(p.paidAt))}</span>
                      </span>
                      <span className="text-sm font-semibold text-text-primary tabular-nums">
                        {money(p.amount)} {cur}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {invoice.notes && (
              <section className="space-y-2">
                <h3 className="text-sm font-semibold text-text-primary">{t("notes")}</h3>
                <p className="text-sm whitespace-pre-wrap text-text-secondary">{invoice.notes}</p>
              </section>
            )}

            <section className="space-y-3">
              <label className="text-xs text-text-secondary" htmlFor="invoice-sheet-status">
                {t("status")}
              </label>
              <Select
                value={invoice.status}
                onValueChange={(v) => v && v !== invoice.status && actions.setStatus(asListItem, v as InvoiceStatus)}
              >
                <SelectTrigger id="invoice-sheet-status" className={cn(triggerClass, "mt-1.5")} disabled={!canUpdate}>
                  <SelectValue>{(v: string) => tStatus(v as InvoiceStatus)}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {INVOICE_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {tStatus(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {canUpdate && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" className="h-10 px-3" disabled={!isPayable(invoice.status) || left <= 0} onClick={() => actions.pay(asListItem)}>
                    <CreditCard className="size-4" />
                    {t("pay")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 px-3"
                    disabled={!isRemindable(invoice.status)}
                    onClick={() => actions.remind(asListItem)}
                  >
                    <Bell className="size-4" />
                    {t("remind")}
                  </Button>
                  {(invoice.items ?? []).some((r) => r.productId) && invoice.status !== "Cancelled" && (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 px-3"
                      disabled={!!invoice.shippedAt}
                      onClick={() => actions.ship(asListItem)}
                    >
                      <Truck className="size-4" />
                      {invoice.shippedAt ? t("shipped") : t("ship")}
                    </Button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
