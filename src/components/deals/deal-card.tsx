"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLocale, useTranslations } from "next-intl";
import { cn, formatCurrency } from "@/lib/utils";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { NextStepLine } from "./next-step";
import { Initials, isOverdue } from "./deal-visuals";
import type { Deal } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

/** A deal on the board: title, buyer, amount, probability, close date, owner and the next step. */
export function DealCard({
  deal,
  clientName,
  ownerName,
  onClick,
  overlay = false,
}: {
  deal: Deal;
  clientName: string | null;
  ownerName: string | null;
  onClick: () => void;
  overlay?: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("pages.deals.board");
  const canMutate = useCanMutate("deals", "update");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    disabled: !canMutate || overlay,
  });
  const style = overlay ? undefined : { transform: CSS.Transform.toString(transform), transition };
  const late = isOverdue(deal);
  const date = deal.expectedCloseDate
    ? new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short" }).format(new Date(deal.expectedCloseDate))
    : null;

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      style={style}
      {...(overlay ? {} : listeners)}
      {...(overlay ? {} : attributes)}
      onClick={overlay ? undefined : onClick}
      className={cn(
        "flex shrink-0 flex-col rounded-[10px] border border-border-subtle bg-surface px-3 pt-2.5 pb-2 transition-colors hover:border-border-strong",
        canMutate && !overlay ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        isDragging && "opacity-0",
        overlay && "rotate-1 shadow-lg"
      )}
    >
      {/* Nexus OS deal card: title + owner, client, amount with probability and close date, next step. */}
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-[13px] leading-[18px] font-medium text-text-primary" title={deal.title}>
          {deal.title}
        </p>
        <span title={ownerName ?? t("unassigned")} className="shrink-0">
          <Initials name={ownerName ?? "?"} className="size-5 text-[8px]" />
        </span>
      </div>

      <p className="mt-1 truncate text-[12px] text-text-secondary">{clientName ?? "—"}</p>

      <div className="mt-1.5 flex items-baseline justify-between gap-2 border-b border-border-soft pb-2">
        <span className="text-[13px] font-semibold text-text-primary tabular-nums">{formatCurrency(deal.value, deal.currency, locale)}</span>
        <span className={cn("text-[12px] tabular-nums", late ? "text-danger" : "text-text-secondary")}>
          {deal.probability} %{date ? ` · ${date}` : ""}
        </span>
      </div>

      <div className="mt-1.5 min-h-4 text-[12px]">
        <NextStepLine deal={deal} />
      </div>
    </div>
  );
}
