"use client";

import { useLocale, useTranslations } from "next-intl";
import { ArrowDownToLine, ArrowUpFromLine } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetInventoryRecordQuery } from "@/lib/api/inventory.api";
import { cn } from "@/lib/utils";
import { useStockReason } from "./stock-reasons";
import { intlLocale } from "@/lib/chat/format";

/** The last movements of one stock row: what came in, what went out and why (sale, transfer, write-off...). */
export function StockHistoryDialog({ recordId, onClose }: { recordId: string | null; onClose: () => void }) {
  const t = useTranslations("pages.inventory.history");
  const locale = useLocale();
  const reason = useStockReason();
  const { data, isLoading } = useGetInventoryRecordQuery(recordId ?? "", { skip: !recordId });
  const when = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" });

  return (
    <Dialog open={!!recordId} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {data ? t("title", { product: data.productName, branch: data.branchName ?? t("companyStock") }) : t("loading")}
          </DialogTitle>
        </DialogHeader>
        {isLoading || !data ? (
          <div className="space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <>
            <p className="text-sm text-text-secondary">{t("onHand", { count: data.quantity })}</p>
            {data.recentMovements.length === 0 ? (
              <p className="py-6 text-center text-sm text-text-tertiary">{t("empty")}</p>
            ) : (
              <ul className="max-h-96 space-y-1 overflow-y-auto">
                {data.recentMovements.map((m) => {
                  const inbound = m.direction === "In";
                  const Icon = inbound ? ArrowDownToLine : ArrowUpFromLine;
                  return (
                    <li key={m.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-elevated">
                      <Icon className={cn("size-4 shrink-0", inbound ? "text-success" : "text-danger")} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-text-primary">
                          {reason(m.reason)}
                          {m.reference && <span className="text-text-tertiary"> · {m.reference}</span>}
                        </p>
                        <p className="text-xs text-text-tertiary">
                          {when.format(new Date(m.createdAt))}
                          {m.userName ? ` · ${m.userName}` : ""}
                        </p>
                      </div>
                      <span className={cn("shrink-0 text-sm font-medium tabular-nums", inbound ? "text-success" : "text-danger")}>
                        {inbound ? "+" : "−"}
                        {m.quantity}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
