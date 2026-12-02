"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, PackageCheck, Truck } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useShipInvoiceMutation } from "@/lib/api/invoices.api";
import type { InvoiceDetail } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

const NONE = "__none__";

/**
 * "The goods left the warehouse": once shipped, a line with when and from where; before that, a button that
 * takes every catalogue row of the invoice out of the chosen warehouse at once.
 */
export function InvoiceShipping({ invoice }: { invoice: InvoiceDetail }) {
  const t = useTranslations("pages.invoices.shipping");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const goods = (invoice.items ?? []).filter((r) => r.productId);

  if (invoice.shippedAt) {
    return (
      <div className="flex items-center gap-3 rounded-[10px] border border-success/30 bg-success/5 px-4 py-3 text-sm">
        <PackageCheck className="size-5 shrink-0 text-success" />
        <span className="text-text-primary">
          {t("shipped", {
            date: new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" }).format(new Date(invoice.shippedAt)),
            from: invoice.shippedFromBranchName ?? t("companyStock"),
          })}
        </span>
      </div>
    );
  }
  if (goods.length === 0 || invoice.status === "Cancelled") return null;

  return (
    <PermissionGuard module="invoices" action="update">
      <div className="flex flex-wrap items-center gap-3 rounded-[10px] border border-border-subtle bg-surface px-4 py-3">
        <Truck className="size-5 shrink-0 text-text-tertiary" />
        <p className="min-w-0 flex-1 text-sm text-text-secondary">{t("notShipped", { count: goods.length })}</p>
        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          {t("ship")}
        </Button>
      </div>
      <ShipDialog invoice={invoice} open={open} onOpenChange={setOpen} />
    </PermissionGuard>
  );
}

export function ShipDialog({ invoice, open, onOpenChange }: { invoice: InvoiceDetail; open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("pages.invoices.shipping");
  const { data: branches } = useGetBranchesQuery();
  const [branchId, setBranchId] = useState("");
  const [ship, { isLoading }] = useShipInvoiceMutation();
  const goods = (invoice.items ?? []).filter((r) => r.productId);

  const submit = async () => {
    try {
      await ship({ id: invoice.id, branchId: branchId || null }).unwrap();
      toast.success(t("done"));
      onOpenChange(false);
    } catch {
      // errorToastMiddleware already surfaces this via a toast (e.g. not enough stock)
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        {invoice.shippedAt || goods.length === 0 ? (
          <p className="text-sm text-text-secondary">{invoice.shippedAt ? t("already") : t("nothing")}</p>
        ) : (
        <div className="space-y-3">
          {(branches?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-text-secondary">{t("warehouse")}</label>
              <Select value={branchId || NONE} onValueChange={(v) => setBranchId(v === NONE || !v ? "" : v)}>
                <SelectTrigger className="w-full" aria-label={t("warehouse")}>
                  <SelectValue>{(v: string) => (v === NONE || !v ? t("companyStock") : (branches?.find((b) => b.id === v)?.name ?? ""))}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("companyStock")}</SelectItem>
                  {branches?.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle text-sm">
            {goods.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 px-3 py-2">
                <span className="truncate text-text-primary">{r.name}</span>
                <span className="shrink-0 tabular-nums text-text-secondary">− {r.quantity}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-text-tertiary">{t("hint")}</p>
        </div>
        )}
        <DialogFooter>
          <Button type="button" onClick={submit} disabled={isLoading || !!invoice.shippedAt || goods.length === 0}>
            {isLoading && <Loader2 className="size-4 animate-spin" />}
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
