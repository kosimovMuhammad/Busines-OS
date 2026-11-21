"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useCreateInvoiceMutation, useGetInvoiceQuery, useUpdateInvoiceMutation } from "@/lib/api/invoices.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { isRecordModified } from "@/lib/errorMessages";
import { lineTotals } from "@/lib/sales/line-math";
import { cn } from "@/lib/utils";
import type { Contact, Invoice, InvoiceDetail } from "@/types/api";
import { CURRENCIES, Field, inputClass, isoDay, triggerClass, useMoney } from "./finance-ui";

type Row = { key: string; productId: string | null; name: string; quantity: string; unitPrice: string; discountPercent: string; taxPercent: string };

let seq = 0;
const newRow = (over: Partial<Row> = {}): Row => ({
  key: `n${++seq}`,
  productId: null,
  name: "",
  quantity: "1",
  unitPrice: "0",
  discountPercent: "0",
  taxPercent: "0",
  ...over,
});
const num = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};
export const contactLabel = (c: Pick<Contact, "firstName" | "lastName"> & { companyName?: string | null }) =>
  c.companyName?.trim() || [c.firstName, c.lastName].filter(Boolean).join(" ");

const cell =
  "h-10 w-full min-w-0 rounded-xl border border-border-subtle bg-surface px-3 text-sm text-text-primary tabular-nums placeholder:text-text-tertiary focus:border-[#c8a165] focus:ring-2 focus:ring-[#c8a165]/30 focus:outline-none";

/**
 * New invoice / edit invoice: the client (searched and picked from a list), the due date and currency, the goods
 * and services rows with discount and tax, and the totals - the same maths as the API.
 */
export function InvoiceDialog({
  open,
  onOpenChange,
  invoice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = a new invoice */
  invoice: Invoice | null;
}) {
  const { data: detail, isFetching } = useGetInvoiceQuery(invoice?.id ?? "", { skip: !open || !invoice });
  const t = useTranslations("pages.finance.invoiceForm");
  const ready = !invoice || (detail && detail.id === invoice.id && !isFetching);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-scrollbar max-h-[92vh] gap-0 overflow-y-auto rounded-3xl bg-background p-0 sm:max-w-3xl">
        <DialogHeader className="px-7 pt-7">
          <DialogTitle className="text-xl font-semibold text-text-primary">{invoice ? t("editTitle") : t("createTitle")}</DialogTitle>
          <DialogDescription>{t("subtitle")}</DialogDescription>
        </DialogHeader>
        {open && ready ? (
          <InvoiceForm key={invoice?.id ?? "new"} invoice={detail ?? null} onDone={() => onOpenChange(false)} />
        ) : (
          <div className="space-y-3 p-7">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function InvoiceForm({ invoice, onDone }: { invoice: InvoiceDetail | null; onDone: () => void }) {
  const t = useTranslations("pages.finance.invoiceForm");
  const locale = useLocale();
  const money = useMoney(locale);
  const canMutate = useCanMutate("invoices", invoice ? "update" : "create");
  const [createInvoice, { isLoading: creating }] = useCreateInvoiceMutation();
  const [updateInvoice, { isLoading: updating }] = useUpdateInvoiceMutation();
  const busy = creating || updating;

  const [contactId, setContactId] = useState(invoice?.contactId ?? "");
  const [picked, setPicked] = useState<string>(invoice?.contact ? contactLabel(invoice.contact) : "");
  const [query, setQuery] = useState("");
  const search = useDebounce(query, 250);
  const { data: contacts, isFetching: searching } = useGetContactsQuery({ search: search.trim() || undefined, limit: 50 });

  const inAWeek = new Date();
  inAWeek.setDate(inAWeek.getDate() + 7);
  const [dueDate, setDueDate] = useState(invoice?.dueDate?.slice(0, 10) ?? isoDay(inAWeek));
  const [currency, setCurrency] = useState(invoice?.currency ?? "TJS");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [rows, setRows] = useState<Row[]>(() =>
    invoice?.items?.length
      ? invoice.items.map((r) =>
          newRow({
            productId: r.productId,
            name: r.name,
            quantity: String(r.quantity),
            unitPrice: String(r.unitPrice),
            discountPercent: String(r.discountPercent),
            taxPercent: String(r.taxPercent),
          })
        )
      : // an older invoice with only an amount becomes one row of that amount
        [newRow(invoice ? { name: t("defaultItem"), unitPrice: String(invoice.amount) } : {})]
  );
  const [tried, setTried] = useState(false);

  const numbers = rows.map((r) => ({
    quantity: num(r.quantity),
    unitPrice: num(r.unitPrice),
    discountPercent: num(r.discountPercent),
    taxPercent: num(r.taxPercent),
  }));
  const totals = lineTotals(numbers);
  const goodRows = rows.filter((r) => r.name.trim() && num(r.quantity) > 0);
  const errors = { contact: !contactId, dueDate: !dueDate, rows: goodRows.length === 0 };
  const valid = !errors.contact && !errors.dueDate && !errors.rows;

  const update = (key: string, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const submit = async () => {
    setTried(true);
    if (!valid) return;
    const items = goodRows.map((r) => ({
      productId: r.productId,
      name: r.name.trim(),
      quantity: num(r.quantity),
      unitPrice: num(r.unitPrice),
      discountPercent: num(r.discountPercent),
      taxPercent: num(r.taxPercent),
    }));
    const body = {
      contactId,
      amount: lineTotals(items).total,
      currency,
      dueDate: new Date(`${dueDate}T12:00:00`).toISOString(),
      notes: notes.trim() || undefined,
      items,
    };
    try {
      if (invoice) await updateInvoice({ id: invoice.id, body: { ...body, rowVersion: invoice.rowVersion } }).unwrap();
      else await createInvoice(body).unwrap();
      onDone();
    } catch (error) {
      if (isRecordModified(error)) onDone();
    }
  };

  const list = contacts?.data ?? [];

  return (
    <>
      <form
        className="flex flex-col gap-5 px-7 pt-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label={t("client")} htmlFor="invoice-client" required error={tried && errors.contact ? t("pickClient") : undefined}>
          <input
            id="invoice-client"
            autoFocus={!invoice}
            className={cn(inputClass, contactId && !query && "placeholder:text-text-primary")}
            placeholder={picked || t("clientSearch")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            role="combobox"
            aria-expanded
            aria-controls="invoice-client-list"
            autoComplete="off"
          />
          <ul
            id="invoice-client-list"
            role="listbox"
            aria-label={t("client")}
            className="max-h-40 overflow-y-auto rounded-xl border border-border-subtle bg-surface p-1"
          >
            {list.length === 0 ? (
              <li className="px-3 py-2.5 text-sm text-text-tertiary">{searching ? "…" : t("noClients")}</li>
            ) : (
              list.map((c) => {
                const label = contactLabel(c);
                const selected = c.id === contactId;
                return (
                  <li key={c.id} role="option" aria-selected={selected}>
                    <button
                      type="button"
                      onClick={() => {
                        setContactId(c.id);
                        setPicked(label);
                        setQuery("");
                      }}
                      className={cn(
                        "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm",
                        selected ? "bg-accent-primary/10 text-accent-text" : "text-text-primary hover:bg-surface-elevated"
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {selected && <Check className="size-4 shrink-0" />}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("dueDate")} htmlFor="invoice-due" required error={tried && errors.dueDate ? t("required") : undefined}>
            <input id="invoice-due" type="date" className={inputClass} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
          <Field label={t("currency")}>
            <Select value={currency} onValueChange={(v) => v && setCurrency(v)}>
              <SelectTrigger className={triggerClass} aria-label={t("currency")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from(new Set([...CURRENCIES, currency])).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text-primary">{t("items")}</h3>
            <button
              type="button"
              onClick={() => setRows((rs) => [...rs, newRow()])}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm text-text-primary hover:bg-surface-elevated"
            >
              <Plus className="size-4" />
              {t("addItem")}
            </button>
          </div>
          <div className="hidden grid-cols-[minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_2rem] gap-2 text-xs text-text-secondary sm:grid">
            <span>{t("name")}</span>
            <span>{t("qty")}</span>
            <span>{t("price")}</span>
            <span>{t("discount")}</span>
            <span>{t("tax")}</span>
          </div>
          {rows.map((r) => (
            <div
              key={r.key}
              className="grid grid-cols-2 gap-2 border-b border-border-subtle pb-2 last:border-0 sm:grid-cols-[minmax(0,2.2fr)_repeat(4,minmax(0,1fr))_2rem] sm:border-0 sm:pb-0"
            >
              <input
                className={cn(cell, "col-span-2 sm:col-span-1")}
                aria-label={t("name")}
                placeholder={t("namePlaceholder")}
                value={r.name}
                onChange={(e) => update(r.key, { name: e.target.value, productId: null })}
              />
              <input className={cell} aria-label={t("qty")} inputMode="decimal" value={r.quantity} onChange={(e) => update(r.key, { quantity: e.target.value })} />
              <input className={cell} aria-label={t("price")} inputMode="decimal" value={r.unitPrice} onChange={(e) => update(r.key, { unitPrice: e.target.value })} />
              <input
                className={cell}
                aria-label={t("discount")}
                inputMode="decimal"
                value={r.discountPercent}
                onChange={(e) => update(r.key, { discountPercent: e.target.value })}
              />
              <input className={cell} aria-label={t("tax")} inputMode="decimal" value={r.taxPercent} onChange={(e) => update(r.key, { taxPercent: e.target.value })} />
              <button
                type="button"
                aria-label={t("removeItem")}
                disabled={rows.length === 1}
                onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                className="flex size-10 items-center justify-center rounded-lg text-text-tertiary hover:text-danger disabled:opacity-40"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          {tried && errors.rows && <p className="text-xs text-danger">{t("needItem")}</p>}
        </div>

        <dl className="space-y-2 rounded-2xl bg-surface-elevated/70 p-5 text-sm">
          {(
            [
              ["gross", totals.gross],
              ["discountTotal", totals.discount],
              ["net", totals.net],
              ["taxTotal", totals.tax],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 text-text-secondary">
              <dt>{t(k)}</dt>
              <dd className="tabular-nums">
                {money(v)} {currency}
              </dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-border-subtle pt-3 text-base font-semibold text-text-primary">
            <dt>{t("total")}</dt>
            <dd className="tabular-nums">
              {money(totals.total)} {currency}
            </dd>
          </div>
        </dl>

        <Field label={t("notes")} htmlFor="invoice-notes">
          <textarea
            id="invoice-notes"
            rows={3}
            className={cn(inputClass, "h-auto resize-y py-3")}
            placeholder={t("notesPlaceholder")}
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
        <Button type="button" className="h-11 rounded-full px-6" onClick={submit} disabled={busy || !canMutate}>
          {busy && <Loader2 className="size-4 animate-spin" />}
          {invoice ? t("save") : t("create")}
        </Button>
      </div>
    </>
  );
}
