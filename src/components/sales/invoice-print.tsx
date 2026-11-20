"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useGetInvoiceQuery } from "@/lib/api/invoices.api";
import { useGetContactQuery } from "@/lib/api/contacts.api";
import { SalesDocument } from "./sales-document";
import type { LineItem } from "@/types/api";

/** Printable invoice. An older invoice without rows prints as a single row for its amount. */
export function InvoicePrint({ id }: { id: string }) {
  const { data: invoice } = useGetInvoiceQuery(id);
  // the invoice only carries the client name; the sheet also shows their phone and e-mail
  const { data: contact } = useGetContactQuery(invoice?.contactId ?? "", { skip: !invoice?.contactId });
  if (!invoice) return <Skeleton className="mx-auto h-[70vh] w-full max-w-[210mm]" />;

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

  return (
    <SalesDocument
      kind="invoice"
      number={invoice.invoiceNumber}
      date={invoice.issueDate}
      dueDate={invoice.dueDate}
      title={invoice.deal?.title}
      client={contact ?? invoice.contact ?? null}
      rows={rows}
      totals={totals}
      currency={invoice.currency}
      notes={invoice.notes}
      backHref={`/invoices/${invoice.id}`}
    />
  );
}
