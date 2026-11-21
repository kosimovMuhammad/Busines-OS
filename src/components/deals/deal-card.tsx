"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { NextStepLine } from "./next-step";
import { Initials, ProbabilityBar, isOverdue } from "./deal-visuals";
import type { Deal } from "@/types/api";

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
    ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(deal.expectedCloseDate))
    : null;

  return (
    <div
      ref={overlay ? undefined : setNodeRef}
      style={style}
      {...(overlay ? {} : listeners)}
      {...(overlay ? {} : attributes)}
      onClick={overlay ? undefined : onClick}
      className={cn(
        "flex h-[var(--deal-card-h)] shrink-0 flex-col gap-3 rounded-2xl bg-surface p-4 shadow-[0_1px_2px_rgba(60,30,20,0.06),0_4px_14px_rgba(60,30,20,0.05)]",
        canMutate && !overlay ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
        isDragging && "opacity-0",
        overlay && "rotate-1 scale-105 shadow-2xl"
      )}
    >
      {/* Every row always takes its place (title on two lines, client, next step) so all cards are the same height. */}
      <p className="line-clamp-2 h-[2.6rem] text-[15px] leading-[1.3rem] font-medium text-text-primary" title={deal.title}>
        {deal.title}
      </p>

      <p className="flex h-5 min-w-0 items-center gap-2 text-xs text-text-secondary">
        {clientName ? (
          <>
            <Initials name={clientName} className="size-5 text-[8px]" />
            <span className="truncate">{clientName}</span>
          </>
        ) : (
          <span className="text-text-tertiary">—</span>
        )}
      </p>

      <p className="text-lg font-semibold text-text-primary tabular-nums">{formatCurrency(deal.value, deal.currency, locale)}</p>

      <ProbabilityBar value={deal.probability} />

      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
        <span className={cn("inline-flex items-center gap-1.5 text-xs", late ? "text-danger" : "text-text-secondary")}>
          <CalendarDays className="size-3.5" />
          {date ?? t("noDate")}
        </span>
        <span title={ownerName ?? t("unassigned")}>
          <Initials name={ownerName ?? "?"} className="size-6 text-[9px]" />
        </span>
      </div>

      <div className="h-4">
        <NextStepLine deal={deal} />
      </div>
    </div>
  );
}
