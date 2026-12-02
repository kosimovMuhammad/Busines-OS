"use client";

import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useLocale, useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { cn, formatCurrency } from "@/lib/utils";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { DealCard } from "./deal-card";
import type { Deal, PipelineStage } from "@/types/api";

/** One stage of the board: a coloured top edge, the count and total, and its deals. */
export function DealColumn({
  stage,
  deals,
  clientById,
  ownerNameById,
  currency,
  onCardClick,
  onQuickAdd,
}: {
  stage: PipelineStage;
  deals: Deal[];
  clientById: Map<string, string>;
  ownerNameById: Map<string, string>;
  currency: string;
  onCardClick: (deal: Deal) => void;
  onQuickAdd: (stageId: string) => void;
}) {
  const t = useTranslations("pages.deals");
  const locale = useLocale();
  const canCreate = useCanMutate("deals", "create");
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });
  const total = deals.reduce((s, d) => s + d.value, 0);

  return (
    <section
      aria-label={stage.name}
      className="flex w-[264px] shrink-0 flex-col self-stretch"
    >
      <header className="mb-2 flex items-center gap-2 border-b-2 border-border-subtle px-0.5 pb-2" style={{ borderBottomColor: "var(--border-strong)" }}>
        <span aria-hidden className="size-2 shrink-0 rounded-[2px]" style={{ backgroundColor: stage.color }} />
        <span className="truncate text-[13px] font-semibold text-text-primary">{stage.name}</span>
        <span className="text-[12px] text-text-secondary tabular-nums">{deals.length}</span>
        <span className="ml-auto text-[12px] text-text-secondary tabular-nums">{formatCurrency(total, currency, locale)}</span>
        {canCreate && (
          <button
            type="button"
            onClick={() => onQuickAdd(stage.id)}
            aria-label={t("createDeal")}
            className="flex size-6 items-center justify-center rounded-md text-text-tertiary"
          >
            <Plus className="size-3.5" />
          </button>
        )}
      </header>

      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div
          ref={setNodeRef}
          className={cn(
            // At most five cards tall; the rest scrolls inside the column.
            "deal-column-list flex min-h-16 flex-1 flex-col gap-2 overflow-y-auto rounded-[10px] pb-2 transition-colors",
            isOver && "bg-selected/60"
          )}
        >
          {deals.map((deal) => (
            <DealCard
              key={deal.id}
              deal={deal}
              clientName={clientById.get(deal.contactId) ?? null}
              ownerName={deal.ownerId ? (ownerNameById.get(deal.ownerId) ?? null) : null}
              onClick={() => onCardClick(deal)}
            />
          ))}
          {canCreate && (
            <button
              type="button"
              onClick={() => onQuickAdd(stage.id)}
              className="flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-[13px] text-text-secondary hover:bg-fill hover:text-text-primary"
            >
              <Plus className="size-3.5" />
              {t("newItem")}
            </button>
          )}
        </div>
      </SortableContext>
    </section>
  );
}
