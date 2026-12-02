"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Check, Pencil } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { useGetDealQuery, useMoveDealMutation } from "@/lib/api/deals.api";
import { useGetPipelinesQuery } from "@/lib/api/pipelines.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { cn, formatCurrency } from "@/lib/utils";
import { Gem } from "lucide-react";
import { DealFormSheet } from "../deal-form-sheet";
import { LostReasonDialog } from "../lost-reason-dialog";
import {
  ActivityTab,
  ConversationsTab,
  FilesTab,
  InvoicesTab,
  MeetingsTab,
  TasksTab,
} from "./deal-detail-tabs";
import { DealProductsTab } from "./deal-products-tab";
import { DealNextStep } from "./deal-next-step";
import type { Deal } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

const DEAL_TABS = ["activity", "products", "conversations", "tasks", "invoices", "files", "meetings"];

export function DealDetailContent({ id }: { id: string }) {
  const t = useTranslations("pages.deals.detail");
  const locale = useLocale();
  const canMutate = useCanMutate("deals", "update");
  // ?tab=products brings you back to the tab you left (e.g. from the printable quote)
  const tabParam = useSearchParams()?.get("tab");
  const initialTab = tabParam && DEAL_TABS.includes(tabParam) ? tabParam : "activity";

  const { data: deal, isLoading, isError } = useGetDealQuery(id);
  const { data: pipelines } = useGetPipelinesQuery();
  const { data: users } = useGetUsersQuery();
  const { data: contactsPage } = useGetContactsQuery({ limit: 200 });
  const [moveDeal, { isLoading: isMoving }] = useMoveDealMutation();

  const [editOpen, setEditOpen] = useState(false);
  const [pendingLost, setPendingLost] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (isError || !deal) {
    return (
      <EmptyState
        icon={Gem}
        title={t("notFound")}
        action={
          <Link href="/deals" className="text-sm text-primary underline">
            {t("backToDeals")}
          </Link>
        }
      />
    );
  }

  const pipeline = pipelines?.find((p) => p.id === deal.pipelineId);
  const stages = [...(pipeline?.stages ?? [])].sort((a, b) => a.order - b.order);
  const owner = users?.find((u) => u.id === deal.ownerId)?.name;
  const contacts = contactsPage?.data ?? [];
  const contact = contacts.find((c) => c.id === deal.contactId);
  const contactName =
    (deal as Deal & { contactName?: string }).contactName ||
    (contact ? [contact.firstName, contact.lastName].filter(Boolean).join(" ") : "");
  const pendingStage = stages.find((s) => s.id === pendingLost);

  const changeStage = async (stageId: string, lostReason?: string) => {
    try {
      await moveDeal({ id: deal.id, stageId, lostReason, rowVersion: deal.rowVersion }).unwrap();
      setPendingLost(null);
    } catch {
      // errorToastMiddleware already surfaces this via a toast
      setPendingLost(null);
    }
  };

  const onStageSelect = (stageId: string) => {
    if (stageId === deal.stageId) return;
    const target = stages.find((s) => s.id === stageId);
    if (target?.type === "Lost") setPendingLost(stageId);
    else void changeStage(stageId);
  };

  const closeDate = deal.expectedCloseDate
    ? new Intl.DateTimeFormat(intlLocale(locale), { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(deal.expectedCloseDate))
    : t("none");
  const status = deal.stageType === "Won" ? "won" : deal.stageType === "Lost" ? "lost" : "open";
  const currentIdx = stages.findIndex((s) => s.id === deal.stageId);
  const openStages = stages.filter((s) => s.type !== "Won" && s.type !== "Lost");
  const wonStage = stages.find((s) => s.type === "Won");
  const lostStage = stages.find((s) => s.type === "Lost");
  const weighted = deal.probability != null ? (deal.value * deal.probability) / 100 : null;

  return (
    <div className="space-y-4">
      {/* Header: context line, title + status, actions */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[12px] text-text-tertiary">
            {contactName && (
              <Link href={`/contacts/${deal.contactId}`} className="hover:text-text-primary hover:underline">
                {contactName}
              </Link>
            )}
            {pipeline && (contactName ? " · " : "") + `${t("pipeline")} «${pipeline.name}»`}
          </p>
          <div className="mt-0.5 flex items-center gap-2">
            <h1 className="truncate text-[22px] leading-7 font-semibold text-text-primary">{deal.title}</h1>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                status === "won" ? "bg-success-bg text-success" : status === "lost" ? "bg-danger-bg text-danger" : "bg-info-bg text-info"
              )}
            >
              <span className="size-1.5 rounded-full bg-current" />
              {t(`status.${status}`)}
            </span>
          </div>
        </div>
        {canMutate && (
          <div className="flex shrink-0 items-center gap-1.5">
            <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="size-3.5" />
              {t("edit")}
            </Button>
          </div>
        )}
      </div>

      {/* Stage progress: one segment per open stage, won / lost on the right */}
      {openStages.length > 0 && (
        <div className="flex items-end gap-4">
          <div className="grid min-w-0 flex-1 gap-1" style={{ gridTemplateColumns: `repeat(${openStages.length}, minmax(0, 1fr))` }}>
            {openStages.map((s) => {
              const idx = stages.findIndex((x) => x.id === s.id);
              const reached = status === "won" || (currentIdx >= 0 && idx <= currentIdx);
              const current = s.id === deal.stageId;
              return (
                <button
                  key={s.id}
                  type="button"
                  disabled={!canMutate || isMoving || current}
                  onClick={() => onStageSelect(s.id)}
                  className="group min-w-0 text-left disabled:cursor-default"
                  title={s.name}
                >
                  <span
                    className={cn(
                      "block h-1 rounded-full transition-colors",
                      reached ? "bg-accent-primary" : "bg-fill-2 group-enabled:group-hover:bg-acc-200"
                    )}
                  />
                  <span className={cn("mt-1.5 block truncate text-[11px]", current ? "font-semibold text-text-primary" : "text-text-tertiary")}>
                    {s.name}
                  </span>
                </button>
              );
            })}
          </div>
          {canMutate && status === "open" && (
            <div className="flex shrink-0 gap-1.5">
              {wonStage && (
                <Button type="button" variant="outline" size="sm" disabled={isMoving} onClick={() => onStageSelect(wonStage.id)}>
                  <Check className="size-3.5 text-success" />
                  {t("markWon")}
                </Button>
              )}
              {lostStage && (
                <Button type="button" variant="outline" size="sm" className="text-danger" disabled={isMoving} onClick={() => onStageSelect(lostStage.id)}>
                  {t("markLost")}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      {deal.stageType === "Lost" && deal.lostReason && (
        <p className="rounded-md border border-danger/30 bg-danger-bg px-3 py-2 text-[13px] text-danger">
          {t("lostReason", { reason: deal.lostReason })}
        </p>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4">
          <dl className="grid grid-cols-2 rounded-[10px] border border-border-subtle bg-surface md:grid-cols-4 md:divide-x md:divide-border-subtle">
            <Fact label={t("value")}>{formatCurrency(deal.value, deal.currency, locale)}</Fact>
            <Fact label={t("probability")}>{deal.probability != null ? `${deal.probability} %` : t("none")}</Fact>
            <Fact label={t("closeDate")}>{closeDate}</Fact>
            <Fact label={t("weighted")}>{weighted != null ? formatCurrency(weighted, deal.currency, locale) : t("none")}</Fact>
          </dl>

          <Tabs defaultValue={initialTab}>
            <TabsList variant="line" className="w-full justify-start gap-4 border-b border-border-subtle">
              <TabsTrigger value="activity">{t("tabs.activity")}</TabsTrigger>
              <TabsTrigger value="products">{t("tabs.products")}</TabsTrigger>
              <TabsTrigger value="conversations">{t("tabs.conversations")}</TabsTrigger>
              <TabsTrigger value="tasks">{t("tabs.tasks")}</TabsTrigger>
              <TabsTrigger value="invoices">{t("tabs.invoices")}</TabsTrigger>
              <TabsTrigger value="files">{t("tabs.files")}</TabsTrigger>
              <TabsTrigger value="meetings">{t("tabs.meetings")}</TabsTrigger>
            </TabsList>
            <TabsContent value="activity">
              <ActivityTab deal={deal} canMutate={canMutate} />
            </TabsContent>
            <TabsContent value="products">
              <DealProductsTab deal={deal} canMutate={canMutate} />
            </TabsContent>
            <TabsContent value="conversations">
              <ConversationsTab deal={deal} />
            </TabsContent>
            <TabsContent value="tasks">
              <TasksTab deal={deal} canMutate={canMutate} />
            </TabsContent>
            <TabsContent value="invoices">
              <InvoicesTab deal={deal} canMutate={canMutate} />
            </TabsContent>
            <TabsContent value="files">
              <FilesTab deal={deal} />
            </TabsContent>
            <TabsContent value="meetings">
              <MeetingsTab deal={deal} />
            </TabsContent>
          </Tabs>
        </div>

        <aside className="space-y-4">
          <DealNextStep deal={deal} canMutate={canMutate} />
          <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
            <h3 className="mb-2 text-[13px] font-semibold text-text-primary">{t("details")}</h3>
            <Row label={t("owner")}>{owner ?? t("unassigned")}</Row>
            <Row label={t("contact")}>
              {contactName ? (
                <Link href={`/contacts/${deal.contactId}`} className="hover:underline">
                  {contactName}
                </Link>
              ) : (
                t("none")
              )}
            </Row>
            <Row label={t("stage")}>
              {canMutate && stages.length > 0 ? (
                <Select value={deal.stageId ?? null} onValueChange={(v) => v && onStageSelect(v)} disabled={isMoving}>
                  <SelectTrigger className="h-7 w-full" aria-label={t("stage")}>
                    <SelectValue>{(v: string) => stages.find((s) => s.id === v)?.name ?? deal.stageName ?? deal.stage}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {stages.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                (deal.stageName ?? deal.stage)
              )}
            </Row>
            {pipeline && <Row label={t("pipeline")}>{pipeline.name}</Row>}
            <Row label={t("currency")}>{deal.currency}</Row>
          </section>
        </aside>
      </div>

      <DealFormSheet open={editOpen} onOpenChange={setEditOpen} deal={deal} contacts={contacts} />

      <LostReasonDialog
        open={!!pendingLost}
        dealTitle={deal.title}
        stageName={pendingStage?.name ?? ""}
        isSubmitting={isMoving}
        onConfirm={(reason) => pendingLost && void changeStage(pendingLost, reason)}
        onCancel={() => setPendingLost(null)}
      />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 px-4 py-3">
      <dt className="text-[11px] text-text-tertiary">{label}</dt>
      <dd className="mt-0.5 truncate text-[15px] font-semibold text-text-primary tabular-nums">{children}</dd>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[100px_minmax(0,1fr)] items-center gap-3 py-1.5 text-[12px]">
      <span className="text-text-tertiary">{label}</span>
      <span className="min-w-0 truncate text-text-primary">{children}</span>
    </div>
  );
}
