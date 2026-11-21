"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ExternalLink, Pencil, Trash2, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn, formatCurrency } from "@/lib/utils";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { useMoveDealMutation } from "@/lib/api/deals.api";
import { useGetDealProductsQuery } from "@/lib/api/dealProducts.api";
import { useGetTasksQuery, useUpdateTaskStatusMutation } from "@/lib/api/tasks.api";
import { ActivityTab } from "./detail/deal-detail-tabs";
import { dealCode } from "./deal-visuals";
import type { Deal, PipelineStage } from "@/types/api";

type Tab = "products" | "tasks" | "history";

function Tile({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(60,30,20,0.05)]">
      <p className="text-xs text-text-tertiary">{label}</p>
      <p className="mt-1 truncate text-sm font-medium text-text-primary">{children}</p>
    </div>
  );
}

/** Stages as a numbered track: done ones ticked, the current one ringed. Clicking one moves the deal there. */
function StageStepper({ deal, stages, onMove, disabled }: { deal: Deal; stages: PipelineStage[]; onMove: (s: PipelineStage) => void; disabled: boolean }) {
  const track = stages.filter((s) => s.type !== "Lost");
  const current = track.findIndex((s) => s.id === deal.stageId);
  return (
    <ol className="flex items-start">
      {track.map((s, i) => {
        const done = current >= 0 && i < current;
        const now = i === current;
        return (
          <li key={s.id} className="relative flex flex-1 flex-col items-center gap-1.5">
            {i > 0 && <span className={cn("absolute top-4 right-1/2 h-0.5 w-full", i <= current ? "bg-accent-primary" : "bg-border-subtle")} aria-hidden />}
            <button
              type="button"
              disabled={disabled || now}
              onClick={() => onMove(s)}
              aria-current={now ? "step" : undefined}
              aria-label={s.name}
              className={cn(
                "relative z-10 flex size-8 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors",
                done && "border-accent-primary bg-accent-primary text-white",
                now && "border-accent-primary bg-surface text-accent-primary",
                !done && !now && "border-border-subtle bg-surface text-text-tertiary hover:border-accent-primary/50"
              )}
            >
              {done ? <Check className="size-4" /> : i + 1}
            </button>
            <span className={cn("text-center text-[11px] leading-tight", now ? "font-semibold text-accent-text" : "text-text-tertiary")}>{s.name}</span>
          </li>
        );
      })}
    </ol>
  );
}

function ProductsPanel({ deal }: { deal: Deal }) {
  const t = useTranslations("pages.deals.board.quick");
  const locale = useLocale();
  const { data, isLoading } = useGetDealProductsQuery(deal.id);
  if (isLoading) return <Skeleton className="h-32 w-full rounded-2xl" />;
  if (!data || data.rows.length === 0) return <p className="rounded-2xl bg-surface px-4 py-6 text-center text-sm text-text-secondary">{t("noProducts")}</p>;
  const money = (v: number) => formatCurrency(v, data.currency, locale);
  return (
    <div className="rounded-2xl bg-surface p-4 shadow-[0_1px_2px_rgba(60,30,20,0.05)]">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-text-secondary">
            <th className="pb-2 font-semibold">{t("item")}</th>
            <th className="pb-2 font-semibold">{t("qty")}</th>
            <th className="pb-2 text-right font-semibold">{t("sum")}</th>
          </tr>
        </thead>
        <tbody>
          {data.rows.map((r) => (
            <tr key={r.id} className="border-t border-border-subtle">
              <td className="py-2.5 text-text-primary">{r.name}</td>
              <td className="py-2.5 text-text-primary tabular-nums">{new Intl.NumberFormat(locale).format(r.quantity)}</td>
              <td className="py-2.5 text-right text-text-primary tabular-nums">{money(r.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-2 space-y-1.5 border-t border-border-subtle pt-3 text-sm">
        <div className="flex justify-between text-text-secondary">
          <dt>{t("gross")}</dt>
          <dd className="tabular-nums">{money(data.totals.gross)}</dd>
        </div>
        {data.totals.discount > 0 && (
          <div className="flex justify-between text-text-secondary">
            <dt>{t("discount")}</dt>
            <dd className="tabular-nums">−{money(data.totals.discount)}</dd>
          </div>
        )}
        {data.totals.tax > 0 && (
          <div className="flex justify-between text-text-secondary">
            <dt>{t("tax")}</dt>
            <dd className="tabular-nums">{money(data.totals.tax)}</dd>
          </div>
        )}
        <div className="flex justify-between pt-1 text-base font-semibold">
          <dt className="text-text-primary">{t("total")}</dt>
          <dd className="text-accent-text tabular-nums">{money(data.totals.total)}</dd>
        </div>
      </dl>
    </div>
  );
}

function TasksPanel({ deal }: { deal: Deal }) {
  const t = useTranslations("pages.deals.board.quick");
  const canUpdate = useCanMutate("tasks", "update");
  const { data, isLoading } = useGetTasksQuery({ dealId: deal.id });
  const [setStatus] = useUpdateTaskStatusMutation();
  if (isLoading) return <Skeleton className="h-24 w-full rounded-2xl" />;
  const tasks = (data ?? []).filter((x) => x.status !== "Archived");
  if (tasks.length === 0) return <p className="rounded-2xl bg-surface px-4 py-6 text-center text-sm text-text-secondary">{t("noTasks")}</p>;
  return (
    <ul className="space-y-1 rounded-2xl bg-surface p-3 shadow-[0_1px_2px_rgba(60,30,20,0.05)]">
      {tasks.map((task) => {
        const done = task.status === "Completed";
        return (
          <li key={task.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={done}
              disabled={!canUpdate}
              onClick={() => setStatus({ id: task.id, status: done ? "Todo" : "Completed" })}
              className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm", canUpdate && "hover:bg-surface-elevated/50")}
            >
              <span
                aria-hidden
                className={cn(
                  "flex size-[18px] shrink-0 items-center justify-center rounded-full border-2",
                  done ? "border-accent-primary bg-accent-primary text-white" : "border-accent-primary/60"
                )}
              >
                {done && <Check className="size-3" strokeWidth={3} />}
              </span>
              <span className={cn(done ? "text-text-tertiary line-through" : "text-text-primary")}>{task.title}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The deal at a glance, opened from a card or a row: where it is in the pipeline (click a stage to move it),
 * who and how much, and its goods, tasks and history. Editing and the full page are one click away.
 */
export function DealQuickSheet({
  deal,
  stages,
  clientName,
  contactName,
  ownerName,
  onClose,
  onEdit,
  onDelete,
  onLost,
}: {
  deal: Deal | null;
  stages: PipelineStage[];
  clientName: string | null;
  contactName: string | null;
  ownerName: string | null;
  onClose: () => void;
  onEdit: (deal: Deal) => void;
  onDelete: (deal: Deal) => void;
  onLost: (deal: Deal, stageId: string) => void;
}) {
  const t = useTranslations("pages.deals.board.quick");
  const locale = useLocale();
  const canUpdate = useCanMutate("deals", "update");
  const canDelete = useCanMutate("deals", "delete");
  const [moveDeal, { isLoading: moving }] = useMoveDealMutation();
  const [tab, setTab] = useState<Tab>("products");
  const lostStage = stages.find((s) => s.type === "Lost");

  const move = async (s: PipelineStage) => {
    if (!deal) return;
    try {
      await moveDeal({ id: deal.id, stageId: s.id, rowVersion: deal.rowVersion }).unwrap();
    } catch {
      // errorToastMiddleware shows the reason
    }
  };

  return (
    <Sheet open={!!deal} onOpenChange={(o) => !o && onClose()}>
      <SheetContent showCloseButton={false} className="no-scrollbar flex flex-col gap-0 overflow-y-auto bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
        {deal && (
          <div className="space-y-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm text-text-tertiary">
                  {dealCode(deal.id)}
                  {clientName && ` · ${clientName}`}
                </p>
                <SheetTitle className="mt-1 font-display text-3xl leading-tight font-semibold text-text-primary">{deal.title}</SheetTitle>
                <p className="mt-1 text-2xl font-semibold text-accent-text tabular-nums">{formatCurrency(deal.value, deal.currency, locale)}</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t("close")}
                className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#c8a165]/60 text-text-secondary hover:bg-surface"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="h-px bg-gradient-to-r from-transparent via-[#c8a165]/70 to-transparent" aria-hidden />

            {deal.stageType === "Lost" ? (
              <p className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">
                {t("lostBadge", { stage: deal.stageName ?? "" })}
                {deal.lostReason && ` · ${deal.lostReason}`}
              </p>
            ) : (
              <StageStepper deal={deal} stages={stages} onMove={move} disabled={!canUpdate || moving} />
            )}

            <div className="grid grid-cols-2 gap-3">
              <Tile label={t("client")}>{clientName ?? "—"}</Tile>
              <Tile label={t("contact")}>{contactName ?? "—"}</Tile>
              <Tile label={t("owner")}>{ownerName ?? t("unassigned")}</Tile>
              <Tile label={t("closeDate")}>
                {deal.expectedCloseDate ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(deal.expectedCloseDate)) : "—"}
              </Tile>
              <Tile label={t("probability")}>{deal.probability ?? 0}%</Tile>
              <Tile label={t("stage")}>{deal.stageName ?? deal.stage}</Tile>
            </div>

            <div className="grid grid-cols-3 rounded-2xl bg-surface-elevated/70 p-1" role="tablist">
              {(["products", "tasks", "history"] as Tab[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={tab === k}
                  onClick={() => setTab(k)}
                  className={cn("rounded-xl py-2 text-sm transition-colors", tab === k ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary")}
                >
                  {t(`tabs.${k}`)}
                </button>
              ))}
            </div>
            {tab === "products" && <ProductsPanel deal={deal} />}
            {tab === "tasks" && <TasksPanel deal={deal} />}
            {tab === "history" && <ActivityTab deal={deal} canMutate={canUpdate} />}

            <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-4">
              {canUpdate && (
                <Button type="button" size="sm" onClick={() => onEdit(deal)}>
                  <Pencil className="size-3.5" />
                  {t("edit")}
                </Button>
              )}
              <Link href={`/deals/${deal.id}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-sm text-text-primary hover:bg-surface">
                <ExternalLink className="size-3.5" />
                {t("openPage")}
              </Link>
              {canUpdate && lostStage && deal.stageType === "Open" && (
                <Button type="button" variant="ghost" size="sm" onClick={() => onLost(deal, lostStage.id)}>
                  {t("markLost")}
                </Button>
              )}
              {canDelete && (
                <Button type="button" variant="ghost" size="sm" className="ml-auto text-danger" onClick={() => onDelete(deal)} aria-label={t("delete")}>
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
