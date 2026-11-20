"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ArrowLeft, Pencil } from "lucide-react";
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
import { formatCurrency } from "@/lib/utils";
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
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(new Date(deal.expectedCloseDate))
    : t("none");

  return (
    <div className="space-y-5">
      <Link
        href="/deals"
        className="inline-flex items-center gap-1.5 text-sm text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="size-4" />
        {t("backToDeals")}
      </Link>

      <header className="rounded-2xl border border-border-subtle bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-xl font-semibold text-text-primary">{deal.title}</h2>
            {contactName && (
              <Link
                href={`/contacts/${deal.contactId}`}
                className="text-sm text-text-secondary hover:text-text-primary hover:underline"
              >
                {contactName}
              </Link>
            )}
          </div>
          {canMutate && (
            <Button type="button" variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" />
              {t("edit")}
            </Button>
          )}
        </div>

        <dl className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-5">
          <Fact label={t("value")}>
            <span className="text-lg font-semibold">{formatCurrency(deal.value, deal.currency, locale)}</span>
          </Fact>

          <Fact label={t("stage")}>
            {canMutate && stages.length > 0 ? (
              <Select
                value={deal.stageId ?? null}
                onValueChange={(v) => v && onStageSelect(v)}
                disabled={isMoving}
              >
                <SelectTrigger className="h-8 w-full" aria-label={t("stage")}>
                  <SelectValue>
                    {(v: string) => stages.find((s) => s.id === v)?.name ?? deal.stageName ?? deal.stage}
                  </SelectValue>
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
              <span className="inline-flex items-center gap-2">
                <span
                  className="size-2.5 rounded-full"
                  style={{ background: deal.stageColor ?? undefined }}
                  aria-hidden
                />
                {deal.stageName ?? deal.stage}
              </span>
            )}
          </Fact>

          <Fact label={t("owner")}>{owner ?? t("unassigned")}</Fact>
          <Fact label={t("probability")}>{deal.probability != null ? `${deal.probability}%` : t("none")}</Fact>
          <Fact label={t("closeDate")}>{closeDate}</Fact>
        </dl>

        {deal.stageType === "Lost" && deal.lostReason && (
          <p className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
            {t("lostReason", { reason: deal.lostReason })}
          </p>
        )}
      </header>

      <DealNextStep deal={deal} canMutate={canMutate} />

      <Tabs defaultValue={initialTab}>
        <TabsList className="flex-wrap">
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

      <DealFormSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        deal={deal}
        contacts={contacts}
      />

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
    <div className="min-w-0 space-y-1">
      <dt className="text-xs font-medium text-text-tertiary uppercase">{label}</dt>
      <dd className="truncate text-sm text-text-primary">{children}</dd>
    </div>
  );
}
