"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { FileText, Loader2, Package, Plus, Printer, Receipt, Search, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PermissionGuard } from "@/components/guards/permission-guard";
import {
  useCreateInvoiceFromDealMutation,
  useGetDealProductsQuery,
  useReplaceDealProductsMutation,
} from "@/lib/api/dealProducts.api";
import { useGetProductsQuery } from "@/lib/api/products.api";
import { lineTotals, rowTotals } from "@/lib/sales/line-math";
import { cn, formatCurrency } from "@/lib/utils";
import type { Deal, LineItem, Product } from "@/types/api";

type Draft = {
  key: string;
  productId: string | null;
  name: string;
  sku: string | null;
  unit: string | null;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
  taxPercent: string;
};

const num = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) ? n : 0;
};

let seq = 0;
const newKey = () => `r${++seq}`;

const fromRow = (r: LineItem): Draft => ({
  key: r.id,
  productId: r.productId,
  name: r.name,
  sku: r.sku,
  unit: r.unit,
  quantity: String(r.quantity),
  unitPrice: String(r.unitPrice),
  discountPercent: String(r.discountPercent),
  taxPercent: String(r.taxPercent),
});

const cell =
  "h-9 w-full rounded-lg border border-border-subtle bg-background px-2.5 text-sm text-text-primary tabular-nums outline-none focus:border-accent-primary/60 disabled:opacity-60";

/** Goods and services of a deal: pick from the catalogue or type a service, the total becomes the deal value. */
export function DealProductsTab({ deal, canMutate }: { deal: Deal; canMutate: boolean }) {
  const t = useTranslations("pages.deals.detail.products");
  const { data, isLoading, isError, refetch } = useGetDealProductsQuery(deal.id);

  if (isError && !data) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-[10px] border border-border-subtle bg-surface p-8 text-center">
        <p className="text-sm text-text-secondary">{t("loadError")}</p>
        <Button type="button" variant="outline" size="sm" onClick={() => refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="space-y-2 rounded-[10px] border border-border-subtle bg-surface p-5">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  // remount the editor whenever the saved rows change, so the draft always starts from the server state
  const version = data.rows.map((r) => `${r.id}:${r.quantity}:${r.unitPrice}:${r.discountPercent}:${r.taxPercent}`).join("|");
  return (
    <Editor key={version} deal={deal} rows={data.rows} currency={data.currency || deal.currency} canMutate={canMutate} />
  );
}

function Editor({
  deal,
  rows,
  currency,
  canMutate,
}: {
  deal: Deal;
  rows: LineItem[];
  currency: string;
  canMutate: boolean;
}) {
  const t = useTranslations("pages.deals.detail.products");
  const tUnit = useTranslations("enums.productUnit");
  const locale = useLocale();
  const router = useRouter();
  const [drafts, setDrafts] = useState<Draft[]>(() => rows.map(fromRow));
  const [dirty, setDirty] = useState(false);
  const [save, { isLoading: saving }] = useReplaceDealProductsMutation();
  const [createInvoice, { isLoading: invoicing }] = useCreateInvoiceFromDealMutation();
  const money = (v: number) => formatCurrency(v, currency, locale);

  const parsed = drafts.map((d) => ({
    quantity: num(d.quantity),
    unitPrice: num(d.unitPrice),
    discountPercent: Math.min(100, Math.max(0, num(d.discountPercent))),
    taxPercent: Math.min(100, Math.max(0, num(d.taxPercent))),
  }));
  const totals = lineTotals(parsed);
  const invalid = drafts.some((d, i) => (!d.productId && !d.name.trim()) || parsed[i].quantity <= 0 || parsed[i].unitPrice < 0);

  const update = (key: string, patch: Partial<Draft>) => {
    setDrafts((list) => list.map((d) => (d.key === key ? { ...d, ...patch } : d)));
    setDirty(true);
  };
  const remove = (key: string) => {
    setDrafts((list) => list.filter((d) => d.key !== key));
    setDirty(true);
  };
  const addProduct = (p: Product) => {
    setDrafts((list) => [
      ...list,
      {
        key: newKey(),
        productId: p.id,
        name: p.name,
        sku: p.sku,
        unit: p.unit,
        quantity: "1",
        unitPrice: String(Number(p.price)),
        discountPercent: "0",
        taxPercent: "0",
      },
    ]);
    setDirty(true);
  };
  const addService = () => {
    setDrafts((list) => [
      ...list,
      { key: newKey(), productId: null, name: "", sku: null, unit: null, quantity: "1", unitPrice: "0", discountPercent: "0", taxPercent: "0" },
    ]);
    setDirty(true);
  };

  const onSave = async () => {
    try {
      await save({
        dealId: deal.id,
        rows: drafts.map((d, i) => ({
          productId: d.productId,
          name: d.name.trim() || null,
          quantity: parsed[i].quantity,
          unitPrice: parsed[i].unitPrice,
          discountPercent: parsed[i].discountPercent,
          taxPercent: parsed[i].taxPercent,
          unit: d.unit,
        })),
      }).unwrap();
      toast.success(t("saved"));
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const onInvoice = async () => {
    try {
      const invoice = await createInvoice({ dealId: deal.id, body: {} }).unwrap();
      toast.success(t("invoiceCreated", { number: invoice.invoiceNumber }));
      router.push(`/invoices/${invoice.id}`);
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const hasSaved = rows.length > 0;
  const canInvoice = !dirty && (hasSaved || deal.value > 0);

  return (
    <div className="rounded-[10px] border border-border-subtle bg-surface p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {canMutate && (
          <>
            <ProductPicker onPick={addProduct} label={t("addProduct")} searchLabel={t("search")} emptyLabel={t("noProducts")} />
            <Button type="button" variant="outline" size="sm" onClick={addService}>
              <Plus className="size-3.5" />
              {t("addService")}
            </Button>
          </>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {hasSaved && !dirty && (
            <Link href={`/deals/${deal.id}/quote`} className={buttonVariants({ variant: "outline", size: "sm" })}>
              <Printer className="size-3.5" />
              {t("quote")}
            </Link>
          )}
          <PermissionGuard module="invoices" action="create">
            <Button type="button" variant="outline" size="sm" disabled={!canInvoice || invoicing} onClick={onInvoice} title={dirty ? t("saveFirst") : undefined}>
              {invoicing ? <Loader2 className="size-3.5 animate-spin" /> : <Receipt className="size-3.5" />}
              {t("createInvoice")}
            </Button>
          </PermissionGuard>
        </div>
      </div>

      {drafts.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-border-subtle py-10 text-center">
          <Package className="size-6 text-text-tertiary" />
          <p className="text-sm text-text-secondary">{t("empty")}</p>
        </div>
      ) : (
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-xs text-text-tertiary">
                <th className="w-8 pb-2 font-normal">#</th>
                <th className="pb-2 font-normal">{t("columns.item")}</th>
                <th className="w-24 pb-2 font-normal">{t("columns.quantity")}</th>
                <th className="w-32 pb-2 font-normal">{t("columns.price")}</th>
                <th className="w-20 pb-2 font-normal">{t("columns.discount")}</th>
                <th className="w-20 pb-2 font-normal">{t("columns.tax")}</th>
                <th className="w-32 pb-2 text-right font-normal">{t("columns.total")}</th>
                {canMutate && <th className="w-10 pb-2" />}
              </tr>
            </thead>
            <tbody>
              {drafts.map((d, i) => {
                const row = rowTotals(parsed[i]);
                return (
                  <tr key={d.key} className="border-t border-border-subtle align-middle">
                    <td className="py-2 text-text-tertiary tabular-nums">{i + 1}</td>
                    <td className="py-2 pr-3">
                      {d.productId ? (
                        <div className="min-w-0">
                          <p className="truncate font-medium text-text-primary">{d.name}</p>
                          <p className="truncate text-xs text-text-tertiary">
                            {[d.sku, d.unit ? (tUnit.has(d.unit) ? tUnit(d.unit) : d.unit) : null].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                      ) : (
                        <input
                          value={d.name}
                          onChange={(e) => update(d.key, { name: e.target.value })}
                          placeholder={t("servicePlaceholder")}
                          aria-label={t("columns.item")}
                          disabled={!canMutate}
                          className={cn(cell, !d.name.trim() && "border-danger/50")}
                        />
                      )}
                    </td>
                    <td className="py-2 pr-2">
                      <input inputMode="decimal" value={d.quantity} onChange={(e) => update(d.key, { quantity: e.target.value })} aria-label={t("columns.quantity")} disabled={!canMutate} className={cn(cell, parsed[i].quantity <= 0 && "border-danger/50")} />
                    </td>
                    <td className="py-2 pr-2">
                      <input inputMode="decimal" value={d.unitPrice} onChange={(e) => update(d.key, { unitPrice: e.target.value })} aria-label={t("columns.price")} disabled={!canMutate} className={cell} />
                    </td>
                    <td className="py-2 pr-2">
                      <input inputMode="decimal" value={d.discountPercent} onChange={(e) => update(d.key, { discountPercent: e.target.value })} aria-label={t("columns.discount")} disabled={!canMutate} className={cell} />
                    </td>
                    <td className="py-2 pr-2">
                      <input inputMode="decimal" value={d.taxPercent} onChange={(e) => update(d.key, { taxPercent: e.target.value })} aria-label={t("columns.tax")} disabled={!canMutate} className={cell} />
                    </td>
                    <td className="py-2 text-right font-medium text-text-primary tabular-nums">{money(row.total)}</td>
                    {canMutate && (
                      <td className="py-2 text-right">
                        <button type="button" onClick={() => remove(d.key)} aria-label={t("remove")} className="rounded-md p-1.5 text-text-tertiary hover:bg-danger-bg hover:text-danger">
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {drafts.length > 0 && (
        <div className="mt-4 flex flex-col items-end gap-1 border-t border-border-subtle pt-4 text-sm">
          <TotalLine label={t("totals.gross")} value={money(totals.gross)} />
          {totals.discount > 0 && <TotalLine label={t("totals.discount")} value={`− ${money(totals.discount)}`} />}
          {totals.tax > 0 && <TotalLine label={t("totals.tax")} value={money(totals.tax)} />}
          <div className="mt-1 flex items-baseline gap-6">
            <span className="text-text-secondary">{t("totals.total")}</span>
            <span className="text-xl font-semibold text-text-primary tabular-nums">{money(totals.total)}</span>
          </div>
        </div>
      )}

      {canMutate && dirty && (
        <div className="mt-4 flex items-center justify-end gap-3">
          <span className="text-xs text-text-tertiary">{t("unsaved")}</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => { setDrafts(rows.map(fromRow)); setDirty(false); }}>
            {t("cancel")}
          </Button>
          <Button type="button" size="sm" onClick={onSave} disabled={saving || invalid}>
            {saving ? <Loader2 className="size-3.5 animate-spin" /> : <FileText className="size-3.5" />}
            {t("save")}
          </Button>
        </div>
      )}
    </div>
  );
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex gap-6 text-text-secondary">
      <span>{label}</span>
      <span className="min-w-28 text-right text-text-primary tabular-nums">{value}</span>
    </div>
  );
}

function ProductPicker({
  onPick,
  label,
  searchLabel,
  emptyLabel,
}: {
  onPick: (p: Product) => void;
  label: string;
  searchLabel: string;
  emptyLabel: string;
}) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const { data, isFetching } = useGetProductsQuery({ search: search.trim() || undefined, isActive: true, limit: 8 }, { skip: !open });
  const products = useMemo(() => data?.data ?? [], [data]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button type="button" size="sm" />}>
        <Plus className="size-3.5" />
        {label}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        <label className="flex items-center gap-2 rounded-lg border border-border-subtle bg-background px-2.5">
          <Search className="size-4 text-text-tertiary" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={searchLabel}
            aria-label={searchLabel}
            className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-text-tertiary"
          />
          {isFetching && <Loader2 className="size-3.5 animate-spin text-text-tertiary" />}
        </label>
        <ul className="max-h-72 overflow-y-auto">
          {products.length === 0 && !isFetching && <li className="px-2 py-3 text-center text-xs text-text-tertiary">{emptyLabel}</li>}
          {products.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  onPick(p);
                  setOpen(false);
                  setSearch("");
                }}
                className="flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left hover:bg-surface-elevated"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm text-text-primary">{p.name}</span>
                  {p.sku && <span className="block truncate text-xs text-text-tertiary">{p.sku}</span>}
                </span>
                <span className="shrink-0 text-xs text-text-secondary tabular-nums">
                  {formatCurrency(Number(p.price), p.currency, locale)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
