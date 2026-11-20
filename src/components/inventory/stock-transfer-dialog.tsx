"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useGetProductsQuery } from "@/lib/api/products.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useGetInventoryQuery, useTransferStockMutation } from "@/lib/api/inventory.api";

const NONE = "__none__";
const inputClass =
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

/** Moves stock from one warehouse to another; shows what the source has so nobody sends more than exists. */
export function StockTransferDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("pages.inventory.transfer");
  const { data: productsData } = useGetProductsQuery();
  const products = productsData?.data ?? [];
  const { data: branches } = useGetBranchesQuery();
  const [transfer, { isLoading }] = useTransferStockMutation();

  const [productId, setProductId] = useState("");
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setProductId("");
      setFromId("");
      setToId("");
      setQuantity("1");
      setNote("");
    }
  }

  const { data: sourceStock } = useGetInventoryQuery(
    { productId, branchId: fromId || undefined, limit: 50 },
    { skip: !open || !productId }
  );
  const available = sourceStock?.data.find((r) => (r.branchId ?? "") === fromId)?.quantity ?? 0;
  const qty = Number(quantity);
  const sameWarehouse = fromId === toId;
  const canSubmit = !!productId && Number.isInteger(qty) && qty > 0 && qty <= available && !sameWarehouse;

  const branchName = (id: string) => (id ? (branches?.find((b) => b.id === id)?.name ?? "") : t("companyStock"));

  const submit = async () => {
    if (!canSubmit) return;
    try {
      await transfer({ productId, fromBranchId: fromId || null, toBranchId: toId || null, quantity: qty, note: note.trim() || undefined }).unwrap();
      toast.success(t("done", { qty, from: branchName(fromId), to: branchName(toId) }));
      onOpenChange(false);
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const warehouseSelect = (value: string, onChange: (v: string) => void, label: string) => (
    <div className="min-w-0 flex-1 space-y-1.5">
      <label className="text-xs font-medium text-text-tertiary uppercase">{label}</label>
      <Select value={value || NONE} onValueChange={(v) => onChange(v === NONE || !v ? "" : v)}>
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue>{(v: string) => branchName(v === NONE ? "" : v)}</SelectValue>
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
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-text-tertiary uppercase">{t("product")}</label>
            <Select value={productId || NONE} onValueChange={(v) => setProductId(v === NONE || !v ? "" : v)}>
              <SelectTrigger className="w-full" aria-label={t("product")}>
                <SelectValue>{(v: string) => products.find((p) => p.id === v)?.name ?? t("selectProduct")}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {products.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-end gap-2">
            {warehouseSelect(fromId, setFromId, t("from"))}
            <ArrowRight className="mb-2.5 size-4 shrink-0 text-text-tertiary" />
            {warehouseSelect(toId, setToId, t("to"))}
          </div>
          {/* only once a warehouse was picked: both start on the main stock */}
          {sameWarehouse && (fromId || toId) && <p className="text-xs text-danger">{t("sameWarehouse")}</p>}

          <div className="space-y-1.5">
            <label htmlFor="transfer-qty" className="text-xs font-medium text-text-tertiary uppercase">
              {t("quantity")}
            </label>
            <input id="transfer-qty" type="number" min={1} step={1} className={inputClass} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
            {productId && (
              <p className={qty > available ? "text-xs text-danger" : "text-xs text-text-tertiary"}>{t("available", { count: available })}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="transfer-note" className="text-xs font-medium text-text-tertiary uppercase">
              {t("note")}
            </label>
            <input id="transfer-note" className={inputClass} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} />
          </div>
        </div>

        <DialogFooter>
          <Button type="button" onClick={submit} disabled={isLoading || !canSubmit}>
            {isLoading && <Loader2 className="size-4 animate-spin" />}
            {t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
