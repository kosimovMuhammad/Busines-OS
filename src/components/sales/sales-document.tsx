"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Printer } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { useGetCompanySettingsQuery } from "@/lib/api/company.api";
import { formatCurrency } from "@/lib/utils";
import type { Contact, LineItem, LineTotals } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

export type SalesDocumentProps = {
  kind: "quote" | "invoice";
  number?: string;
  date: string;
  dueDate?: string | null;
  title?: string;
  client: Pick<Contact, "firstName" | "lastName" | "companyName" | "phone" | "email"> | null;
  rows: LineItem[];
  totals: LineTotals;
  currency: string;
  notes?: string | null;
  backHref: string;
  /** Shown inside a page (no back link, no print button). */
  embedded?: boolean;
};

/**
 * A commercial proposal or an invoice laid out as an A4 sheet. "Print / PDF" uses the browser's print dialog
 * ("Save as PDF"), which keeps Tajik letters exact and needs no PDF library; the print stylesheet hides the
 * app around the sheet.
 */
export function SalesDocument(p: SalesDocumentProps) {
  const t = useTranslations("pages.sales.doc");
  const tUnit = useTranslations("enums.productUnit");
  const locale = useLocale();
  const { data: company } = useGetCompanySettingsQuery();
  const money = (v: number) => formatCurrency(v, p.currency, locale);
  const date = (v: string) => new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "long" }).format(new Date(v));
  const unit = (u: string | null) => {
    if (!u) return "";
    // a free-text unit ("хизмат") has no message: show it as typed
    return tUnit.has(u) ? tUnit(u) : u;
  };
  const clientName = p.client ? [p.client.firstName, p.client.lastName].filter(Boolean).join(" ") : "—";
  const hasDiscount = p.rows.some((r) => r.discountPercent > 0);
  const hasTax = p.rows.some((r) => r.taxPercent > 0);

  return (
    <div className="space-y-4">
      {!p.embedded && (
      <div className="print-hide flex flex-wrap items-center justify-between gap-3">
        <Link href={p.backHref} className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary">
          <ArrowLeft className="size-4" />
          {t("back")}
        </Link>
        <Button type="button" size="sm" onClick={() => window.print()}>
          <Printer className="size-3.5" />
          {t("print")}
        </Button>
      </div>
      )}

      <article className="print-sheet mx-auto w-full max-w-[210mm] rounded-xl bg-white p-[14mm] text-[13px] leading-relaxed text-neutral-900 shadow-sm ring-1 ring-black/5">
        <header className="flex items-start justify-between gap-6 border-b border-neutral-200 pb-6">
          <div>
            <p className="text-lg font-semibold">{company?.name ?? ""}</p>
          </div>
          <div className="text-right">
            <h1 className="text-2xl font-semibold tracking-tight">
              {p.kind === "quote" ? t("quoteTitle") : t("invoiceTitle")}
              {p.number ? ` № ${p.number}` : ""}
            </h1>
            <p className="text-neutral-500">{date(p.date)}</p>
            {p.dueDate && <p className="text-neutral-500">{t("dueDate", { date: date(p.dueDate) })}</p>}
          </div>
        </header>

        <section className="grid grid-cols-2 gap-6 py-6">
          <div>
            <p className="text-xs tracking-wide text-neutral-500 uppercase">{t("client")}</p>
            <p className="mt-1 font-medium">{p.client?.companyName || clientName}</p>
            {p.client?.companyName && <p>{clientName}</p>}
            {p.client?.phone && <p className="text-neutral-600">{p.client.phone}</p>}
            {p.client?.email && <p className="text-neutral-600">{p.client.email}</p>}
          </div>
          {p.title && (
            <div>
              <p className="text-xs tracking-wide text-neutral-500 uppercase">{t("subject")}</p>
              <p className="mt-1 font-medium">{p.title}</p>
            </div>
          )}
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-y border-neutral-300 text-left text-xs text-neutral-500">
              <th className="w-8 py-2 font-normal">№</th>
              <th className="py-2 font-normal">{t("item")}</th>
              <th className="py-2 text-right font-normal">{t("quantity")}</th>
              <th className="py-2 text-right font-normal">{t("price")}</th>
              {hasDiscount && <th className="py-2 text-right font-normal">{t("discount")}</th>}
              {hasTax && <th className="py-2 text-right font-normal">{t("tax")}</th>}
              <th className="py-2 text-right font-normal">{t("sum")}</th>
            </tr>
          </thead>
          <tbody>
            {p.rows.map((r, i) => (
              <tr key={r.id} className="border-b border-neutral-200 align-top">
                <td className="py-2 text-neutral-500">{i + 1}</td>
                <td className="py-2 pr-3">
                  {r.name}
                  {r.sku && <span className="block text-xs text-neutral-500">{r.sku}</span>}
                </td>
                <td className="py-2 text-right whitespace-nowrap tabular-nums">
                  {r.quantity} {unit(r.unit)}
                </td>
                <td className="py-2 text-right whitespace-nowrap tabular-nums">{money(r.unitPrice)}</td>
                {hasDiscount && <td className="py-2 text-right tabular-nums">{r.discountPercent ? `${r.discountPercent}%` : "—"}</td>}
                {hasTax && <td className="py-2 text-right tabular-nums">{r.taxPercent ? `${r.taxPercent}%` : "—"}</td>}
                <td className="py-2 text-right font-medium whitespace-nowrap tabular-nums">{money(r.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 ml-auto w-full max-w-72 space-y-1">
          <Line label={t("gross")} value={money(p.totals.gross)} />
          {p.totals.discount > 0 && <Line label={t("discountTotal")} value={`− ${money(p.totals.discount)}`} />}
          {p.totals.tax > 0 && <Line label={t("taxTotal")} value={money(p.totals.tax)} />}
          <div className="flex justify-between border-t border-neutral-300 pt-2 text-base font-semibold">
            <span>{t("total")}</span>
            <span className="tabular-nums">{money(p.totals.total)}</span>
          </div>
        </div>

        {p.notes && <p className="mt-8 whitespace-pre-wrap text-neutral-700">{p.notes}</p>}
        {p.kind === "quote" && <p className="mt-8 text-neutral-500">{t("quoteValidity")}</p>}

        <footer className="mt-16 grid grid-cols-2 gap-10 text-neutral-500">
          <div className="border-t border-neutral-300 pt-2">{t("signSeller")}</div>
          <div className="border-t border-neutral-300 pt-2">{t("signClient")}</div>
        </footer>
      </article>
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-neutral-600">
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
