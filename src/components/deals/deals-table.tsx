"use client";

import { useLocale, useTranslations } from "next-intl";
import { cn, formatCurrency } from "@/lib/utils";
import { Initials, ProbabilityBar, StagePill, dealCode, isOverdue } from "./deal-visuals";
import type { Deal } from "@/types/api";

/** The same deals as a table: one row each, click to open. Selection feeds the export. */
export function DealsTable({
  deals,
  clientById,
  ownerNameById,
  selected,
  onSelectedChange,
  onOpen,
}: {
  deals: Deal[];
  clientById: Map<string, string>;
  ownerNameById: Map<string, string>;
  selected: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
  onOpen: (deal: Deal) => void;
}) {
  const t = useTranslations("pages.deals.board");
  const locale = useLocale();
  const date = (iso: string | null) => (iso ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(new Date(iso)) : "—");
  const allOn = deals.length > 0 && deals.every((d) => selected.has(d.id));
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectedChange(next);
  };
  const box = "size-5 cursor-pointer appearance-none rounded-full border-2 border-accent-primary/50 checked:border-accent-primary checked:bg-accent-primary checked:shadow-[inset_0_0_0_3px_var(--surface)]";

  return (
    <div className="no-scrollbar flex-1 overflow-auto rounded-2xl bg-surface shadow-[0_1px_2px_rgba(60,30,20,0.06),0_4px_14px_rgba(60,30,20,0.05)]">
      <table className="w-full min-w-[1080px] text-sm">
        <thead className="sticky top-0 z-10 bg-surface-elevated">
          <tr className="text-left text-xs tracking-wide text-text-secondary uppercase">
            <th className="w-14 px-5 py-4">
              <input type="checkbox" aria-label={t("selectAll")} checked={allOn} onChange={() => onSelectedChange(allOn ? new Set() : new Set(deals.map((d) => d.id)))} className={box} />
            </th>
            <th className="px-3 py-4 font-medium">{t("columns.deal")}</th>
            <th className="px-3 py-4 font-medium">{t("columns.client")}</th>
            <th className="px-3 py-4 font-medium">{t("columns.stage")}</th>
            <th className="px-3 py-4 font-medium">{t("columns.amount")}</th>
            <th className="px-3 py-4 font-medium">{t("columns.probability")}</th>
            <th className="px-3 py-4 font-medium">{t("columns.owner")}</th>
            <th className="px-3 py-4 font-medium">{t("columns.closeDate")}</th>
          </tr>
        </thead>
        <tbody>
          {deals.map((d) => {
            const client = clientById.get(d.contactId);
            const owner = d.ownerId ? ownerNameById.get(d.ownerId) : undefined;
            return (
              <tr key={d.id} onClick={() => onOpen(d)} className="cursor-pointer border-t border-border-subtle transition-colors hover:bg-surface-elevated/40">
                <td className="px-5 py-4" onClick={(e) => e.stopPropagation()}>
                  <input type="checkbox" aria-label={t("select", { name: d.title })} checked={selected.has(d.id)} onChange={() => toggle(d.id)} className={box} />
                </td>
                <td className="px-3 py-4">
                  <p className="font-medium text-text-primary">{d.title}</p>
                  <p className="text-xs text-text-tertiary">{dealCode(d.id)}</p>
                </td>
                <td className="px-3 py-4">
                  {client ? (
                    <span className="flex items-center gap-2.5 text-text-primary">
                      <Initials name={client} tone="soft" className="size-8 text-[10px]" />
                      <span className="truncate">{client}</span>
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-3 py-4">
                  <StagePill name={d.stageName ?? d.stage} color={d.stageColor} />
                </td>
                <td className="px-3 py-4 font-semibold text-text-primary tabular-nums">{formatCurrency(d.value, d.currency, locale)}</td>
                <td className="w-48 px-3 py-4">
                  <ProbabilityBar value={d.probability} />
                </td>
                <td className="px-3 py-4">
                  {owner ? (
                    <span className="flex items-center gap-2.5 text-text-primary">
                      <Initials name={owner} className="size-8 text-[10px]" />
                      {owner}
                    </span>
                  ) : (
                    <span className="text-text-tertiary">{t("unassigned")}</span>
                  )}
                </td>
                <td className={cn("px-3 py-4 tabular-nums", isOverdue(d) ? "text-danger" : "text-text-primary")}>{date(d.expectedCloseDate)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
