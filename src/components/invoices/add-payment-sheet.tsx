"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Field, inputClass, isoDay, triggerClass, useMoney } from "@/components/finance/finance-ui";
import { useAddPaymentMutation, useGetInvoiceQuery } from "@/lib/api/invoices.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { InvoiceDetail } from "@/types/api";
import type { PaymentMethod } from "@/types/enums";

const METHODS: PaymentMethod[] = ["Cash", "BankTransfer", "Card", "Other"];

/**
 * "Accept payment": a centred dialog with the invoice number and what is still owed; the amount starts at that
 * rest, the date at today. (Kept under its old name: the invoice page and the Finance page both open it.)
 */
export function AddPaymentSheet({
  open,
  onOpenChange,
  invoiceId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  invoiceId: string;
}) {
  const t = useTranslations("pages.invoices.paymentSheet");
  const locale = useLocale();
  const money = useMoney(locale);
  const { data, isFetching } = useGetInvoiceQuery(invoiceId, { skip: !open });
  const invoice = data && data.id === invoiceId && !isFetching ? data : undefined;
  const left = invoice ? Math.max(invoice.amount - invoice.payments.reduce((s, p) => s + p.amount, 0), 0) : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-scrollbar max-h-[92vh] gap-0 overflow-y-auto rounded-3xl bg-background p-0 sm:max-w-2xl">
        <DialogHeader className="px-7 pt-7">
          <DialogTitle className="text-xl font-semibold text-text-primary">{t("title")}</DialogTitle>
          <DialogDescription>
            {invoice ? t("subtitle", { number: invoice.invoiceNumber, left: `${money(left)} ${invoice.currency}` }) : " "}
          </DialogDescription>
        </DialogHeader>
        {open && invoice ? (
          <PaymentForm key={invoice.id} invoice={invoice} left={left} onDone={() => onOpenChange(false)} />
        ) : (
          <div className="space-y-3 p-7">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function PaymentForm({ invoice, left, onDone }: { invoice: InvoiceDetail; left: number; onDone: () => void }) {
  const t = useTranslations("pages.invoices.paymentSheet");
  const tMethod = useTranslations("enums.paymentMethod");
  const locale = useLocale();
  const money = useMoney(locale);
  const [addPayment, { isLoading }] = useAddPaymentMutation();
  const canMutate = useCanMutate("invoices", "update");

  const [amount, setAmount] = useState(left > 0 ? String(left) : "");
  const [paidAt, setPaidAt] = useState(isoDay(new Date()));
  const [method, setMethod] = useState<PaymentMethod>("BankTransfer");
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);

  const value = Number(amount);
  const amountError = !(value > 0) ? t("amountRequired") : value > left + 0.005 ? t("tooMuch", { left: `${money(left)} ${invoice.currency}` }) : undefined;
  const dateError = !paidAt ? t("dateRequired") : undefined;

  const submit = async () => {
    setTried(true);
    if (amountError || dateError) return;
    try {
      await addPayment({
        invoiceId: invoice.id,
        body: {
          amount: value,
          method,
          // noon local time, so the day does not shift in UTC
          paidAt: paidAt === isoDay(new Date()) ? new Date().toISOString() : new Date(`${paidAt}T12:00:00`).toISOString(),
          notes: notes.trim() || undefined,
        },
      }).unwrap();
      onDone();
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <>
      <form
        className="flex flex-col gap-4 px-7 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("amountIn", { currency: invoice.currency })} htmlFor="payment-amount" error={tried ? amountError : undefined}>
            <input
              id="payment-amount"
              autoFocus
              type="number"
              min="0"
              step="0.01"
              className={cn(inputClass, "tabular-nums", tried && amountError && "border-danger")}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
          <Field label={t("date")} htmlFor="payment-date" error={tried ? dateError : undefined}>
            <input
              id="payment-date"
              type="date"
              max={isoDay(new Date())}
              className={inputClass}
              value={paidAt}
              onChange={(e) => setPaidAt(e.target.value)}
            />
          </Field>
        </div>

        <Field label={t("method")}>
          <Select value={method} onValueChange={(v) => v && setMethod(v as PaymentMethod)}>
            <SelectTrigger className={triggerClass} aria-label={t("method")}>
              <SelectValue>{(v: string) => tMethod(v as PaymentMethod)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {tMethod(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>

        <Field label={t("notes")} htmlFor="payment-notes">
          <textarea
            id="payment-notes"
            rows={3}
            className={cn(inputClass, "h-auto resize-y py-3")}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>
        <button type="submit" hidden />
      </form>

      <div className="flex items-center justify-end gap-2 px-7 pt-6 pb-7">
        <Button type="button" variant="outline" className="h-11 rounded-full px-5" onClick={onDone}>
          {t("cancel")}
        </Button>
        <Button type="button" className="h-11 rounded-full px-6" onClick={submit} disabled={isLoading || !canMutate}>
          {isLoading && <Loader2 className="size-4 animate-spin" />}
          {t("save")}
        </Button>
      </div>
    </>
  );
}
