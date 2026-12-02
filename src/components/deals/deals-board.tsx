"use client";

import { useOpenOnNew } from "@/lib/hooks/useOpenOnNew";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragMoveEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useDragAutoScroll } from "@/hooks/use-drag-auto-scroll";
import { useGetDealsQuery, useMoveDealMutation } from "@/lib/api/deals.api";
import { useGetPipelinesQuery } from "@/lib/api/pipelines.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { Skeleton } from "@/components/ui/skeleton";
import { useCan, useCanMutate } from "@/lib/hooks/usePermissions";
import { Bot, Columns3, Download, Plus, Sheet as TableIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn, formatCurrency } from "@/lib/utils";
import { useAppSelector } from "@/store/hooks";
import { useGetCompanySettingsQuery } from "@/lib/api/company.api";
import { StageRobotsSheet } from "./robots/stage-robots-sheet";
import { DealColumn } from "./deal-column";
import { DealsTable } from "./deals-table";
import { DealQuickSheet } from "./deal-quick-sheet";
import { Initials, clientOf, dealKpis } from "./deal-visuals";
import { DealFormSheet } from "./deal-form-sheet";
import { PageHeader, SearchInput } from "@/components/layout/page-header";
import { DeleteDealDialog } from "./delete-deal-dialog";
import { DealCard } from "./deal-card";
import { LostReasonDialog } from "./lost-reason-dialog";
import { PipelineSwitcher } from "./pipeline-switcher";
import { NextStepCounters, countNextSteps, type StepFilter } from "./next-step";
import type { Deal } from "@/types/api";

const PIPELINE_STORAGE_KEY = "deals.pipelineId";
const VIEW_STORAGE_KEY = "deals.view";
type View = "kanban" | "table";

function readStored(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // private mode / blocked storage: the choice still works for this visit
  }
}

/** One of the four headline cards: icon, change against last month, the number and an 8-week sparkline. */


export function DealsBoard() {
  const { data: pipelines, isLoading: pipelinesLoading } = useGetPipelinesQuery();
  // The pipeline list is not loaded during SSR, so the board renders its skeleton on
  // both server and client first and this initial value cannot cause a hydration mismatch.
  const [selectedPipelineId, setSelectedPipelineId] = useState(() =>
    typeof window === "undefined" ? "" : readStored(PIPELINE_STORAGE_KEY)
  );

  const pipeline = useMemo(
    () =>
      pipelines?.find((p) => p.id === selectedPipelineId) ??
      pipelines?.find((p) => p.isDefault) ??
      pipelines?.[0],
    [pipelines, selectedPipelineId]
  );
  const stages = useMemo(
    () => [...(pipeline?.stages ?? [])].sort((a, b) => a.order - b.order),
    [pipeline]
  );

  const { data: deals, isLoading: dealsLoading } = useGetDealsQuery(
    pipeline ? { pipelineId: pipeline.id } : undefined,
    { skip: !pipeline }
  );
  const isLoading = pipelinesLoading || dealsLoading || !pipeline;

  const canSeeRobots = useCan("automation", "read");
  const tRobots = useTranslations("pages.deals.robots");
  const [robotsOpen, setRobotsOpen] = useState(false);
  const { data: contactsPage } = useGetContactsQuery({ limit: 200 });
  const { data: users } = useGetUsersQuery();
  const [moveDeal, { isLoading: isMoving }] = useMoveDealMutation();
  const canMutate = useCanMutate("deals", "update");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const t = useTranslations("pages.deals.board");
  const tNav = useTranslations("nav");
  const locale = useLocale();
  const accessToken = useAppSelector((st) => st.auth.accessToken);
  const { data: settings } = useGetCompanySettingsQuery();
  const canCreate = useCanMutate("deals", "create");
  const [view, setView] = useState<View>(() => (typeof window !== "undefined" && readStored(VIEW_STORAGE_KEY) === "table" ? "table" : "kanban"));
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [openDealId, setOpenDealId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [stepFilter, setStepFilter] = useState<StepFilter | "">("");
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  useOpenOnNew(() => setSheetOpen(true));
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [createStageId, setCreateStageId] = useState<string | undefined>();
  const [deletingDeal, setDeletingDeal] = useState<Deal | null>(null);
  // A deal dropped on a Lost stage waits here until the user gives a reason.
  const [pendingLost, setPendingLost] = useState<{ deal: Deal; stageId: string } | null>(null);

  // Local order state - mirrors server data, allows optimistic reordering
  const [localOrder, setLocalOrder] = useState<Map<string, string[]>>(new Map());
  const syncedKeyRef = useRef<unknown>(undefined);

  const buildOrder = useCallback((): Map<string, string[]> => {
    const map = new Map<string, string[]>();
    for (const stage of stages) map.set(stage.id, []);
    for (const d of deals ?? []) if (d.stageId) map.get(d.stageId)?.push(d.id);
    return map;
  }, [stages, deals]);

  // Sync local order when server data (or the pipeline) changes, but not during a drag
  useEffect(() => {
    if (!deals || !pipeline || activeDealId || pendingLost) return;
    if (syncedKeyRef.current === deals && localOrder.size === stages.length) return;
    syncedKeyRef.current = deals;
    setLocalOrder(buildOrder());
  }, [deals, pipeline, stages, activeDealId, pendingLost, buildOrder, localOrder.size]);

  const resetLocalOrder = useCallback(() => {
    syncedKeyRef.current = undefined;
    setLocalOrder(buildOrder());
  }, [buildOrder]);

  const contactNameById = useMemo(() => {
    const map = new Map<string, string>();
    contactsPage?.data.forEach((c) =>
      map.set(c.id, [c.firstName, c.lastName].filter(Boolean).join(" "))
    );
    return map;
  }, [contactsPage]);

  const clientById = useMemo(() => {
    const map = new Map<string, string>();
    contactsPage?.data.forEach((c) => {
      const client = clientOf(c);
      if (client) map.set(c.id, client.name);
    });
    return map;
  }, [contactsPage]);

  const ownerNameById = useMemo(() => {
    const map = new Map<string, string>();
    users?.forEach((u) => map.set(u.id, u.name));
    return map;
  }, [users]);

  // Build per-stage ordered deal lists using localOrder
  const dealsByStage = useMemo(() => {
    const byId = new Map<string, Deal>((deals ?? []).map((d) => [d.id, d]));

    const passesFilter = (d: Deal) => {
      if (ownerId && d.ownerId !== ownerId) return false;
      if (stepFilter && d.nextStepState !== stepFilter) return false;
      const q = search.trim().toLowerCase();
      if (q) {
        return (
          d.title.toLowerCase().includes(q) ||
          (contactNameById.get(d.contactId) ?? "").toLowerCase().includes(q) ||
          (clientById.get(d.contactId) ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    };

    const map = new Map<string, Deal[]>();
    for (const stage of stages) {
      const ids = localOrder.get(stage.id) ?? [];
      map.set(
        stage.id,
        ids.map((id) => byId.get(id)).filter((d): d is Deal => !!d && passesFilter(d))
      );
    }
    return map;
  }, [deals, stages, localOrder, ownerId, stepFilter, search, contactNameById, clientById]);

  // counted over the owner filter only, so a chip keeps its number while it is the active filter
  const stepCounts = useMemo(
    () => countNextSteps((deals ?? []).filter((d) => !ownerId || d.ownerId === ownerId)),
    [deals, ownerId]
  );

  const autoScroll = useDragAutoScroll();

  const stageIds = useMemo(() => new Set(stages.map((s) => s.id)), [stages]);

  const getDealStageId = (id: string): string | null => {
    for (const [stageId, ids] of localOrder) {
      if (ids.includes(id)) return stageId;
    }
    return null;
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDealId(event.active.id as string);
  };

  const handleDragMove = (event: DragMoveEvent) => {
    autoScroll.onDragMove({
      activatorEvent: event.activatorEvent,
      delta: event.delta,
    });
  };

  // Live reorder as user drags over cards/columns
  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = active.id as string;
    const overId = over.id as string;

    const activeStage = getDealStageId(activeId);
    // over could be a column (stage id) or a card (deal id)
    const overStage = stageIds.has(overId) ? overId : getDealStageId(overId);

    if (!activeStage || !overStage) return;

    setLocalOrder((prev) => {
      const next = new Map(prev);
      const sourceIds = [...(next.get(activeStage) ?? [])];
      const destIds =
        activeStage === overStage ? sourceIds : [...(next.get(overStage) ?? [])];

      const activeIdx = sourceIds.indexOf(activeId);
      if (activeIdx === -1) return prev;

      if (activeStage === overStage) {
        const overIdx = destIds.indexOf(overId);
        if (overIdx === -1) return prev;
        next.set(activeStage, arrayMove(sourceIds, activeIdx, overIdx));
      } else {
        sourceIds.splice(activeIdx, 1);
        const overIdx = destIds.indexOf(overId);
        const insertAt = overIdx === -1 ? destIds.length : overIdx;
        destIds.splice(insertAt, 0, activeId);
        next.set(activeStage, sourceIds);
        next.set(overStage, destIds);
      }

      return next;
    });
  };

  const submitMove = async (deal: Deal, stageId: string, lostReason?: string) => {
    try {
      await moveDeal({ id: deal.id, stageId, lostReason, rowVersion: deal.rowVersion }).unwrap();
    } catch {
      // errorToastMiddleware already surfaces this via a toast; put the card back
      resetLocalOrder();
    }
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const activeId = event.active.id as string;

    autoScroll.onDragEnd();
    setActiveDealId(null);

    if (!canMutate) {
      resetLocalOrder();
      return;
    }

    const deal = deals?.find((d) => d.id === activeId);
    if (!deal) return;

    // Final stage comes from local order (already updated in onDragOver)
    const finalStageId = getDealStageId(activeId);
    if (!finalStageId || deal.stageId === finalStageId) return;

    const target = stages.find((s) => s.id === finalStageId);
    if (target?.type === "Lost") {
      setPendingLost({ deal, stageId: finalStageId });
      return;
    }
    void submitMove(deal, finalStageId);
  };

  const handleDragCancel = () => {
    setActiveDealId(null);
    autoScroll.onDragCancel();
    resetLocalOrder();
  };

  const confirmLost = async (reason: string) => {
    if (!pendingLost) return;
    const { deal, stageId } = pendingLost;
    try {
      await moveDeal({ id: deal.id, stageId, lostReason: reason, rowVersion: deal.rowVersion }).unwrap();
      setPendingLost(null);
    } catch {
      setPendingLost(null);
      resetLocalOrder();
    }
  };

  const cancelLost = () => {
    setPendingLost(null);
    resetLocalOrder();
  };

  const selectPipeline = (id: string) => {
    setSelectedPipelineId(id);
    store(PIPELINE_STORAGE_KEY, id);
    setSearch("");
    setSelected(new Set());
  };
  const switchView = (v: View) => {
    setView(v);
    store(VIEW_STORAGE_KEY, v);
  };

  const activeDeal = activeDealId ? deals?.find((d) => d.id === activeDealId) : null;
  const openDeal = openDealId ? (deals?.find((d) => d.id === openDealId) ?? null) : null;
  const pendingStage = pendingLost ? stages.find((s) => s.id === pendingLost.stageId) : undefined;
  const currency = settings?.currency || "TJS";
  // Headline numbers in whole units: the cards are narrow and dirams add nothing there.
  const money = (v: number) => formatCurrency(Math.round(v), currency, locale);
  const kpis = useMemo(() => dealKpis(deals ?? [], stages), [deals, stages]);
  const visible = useMemo(() => stages.flatMap((st) => dealsByStage.get(st.id) ?? []), [stages, dealsByStage]);
  // Owners with deals in this pipeline, most deals first: the avatar filter.
  const owners = useMemo(() => {
    const count = new Map<string, number>();
    for (const d of deals ?? []) if (d.ownerId) count.set(d.ownerId, (count.get(d.ownerId) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => ({ id, name: ownerNameById.get(id) ?? "?" })).slice(0, 8);
  }, [deals, ownerNameById]);
  const contactOf = (id: string) => contactsPage?.data.find((c) => c.id === id);

  const openCreate = (stageId?: string) => {
    setEditingDeal(null);
    setCreateStageId(stageId);
    setSheetOpen(true);
  };

  const exportCsv = async () => {
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/deals/export`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `deals-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error(t("exportFailed"));
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col gap-6">
      <PageHeader
        title={pipeline?.name ?? tNav("deals")}
        beside={
          <>
            {pipelines && pipeline ? <PipelineSwitcher compact pipelines={pipelines} value={pipeline.id} onChange={selectPipeline} /> : null}
            {/* design D3: the totals as one quiet line next to the pipeline name */}
            {!isLoading && (
              <p className="text-[13px] text-text-secondary tabular-nums">
                {t("summaryLine", { count: kpis.openCount, open: money(kpis.open.value), weighted: money(kpis.weighted.value) })}
              </p>
            )}
          </>
        }
        actions={
          <>
          <div className="flex h-8 items-center rounded-md bg-fill p-0.5" role="radiogroup" aria-label={t("view")}>
            {(
              [
                ["kanban", Columns3],
                ["table", TableIcon],
              ] as const
            ).map(([v, Icon]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => switchView(v)}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-[5px] px-2.5 text-[13px] font-medium transition-colors", view === v ? "bg-surface text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary")}
              >
                <Icon className="size-3.5" />
                {t(`views.${v}`)}
              </button>
            ))}
          </div>
          {canSeeRobots && pipeline && (
            <Button type="button" variant="ghost" size="icon" title={tRobots("open")} aria-label={tRobots("open")} onClick={() => setRobotsOpen(true)}>
              <Bot className="size-4" />
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon" title={t("export")} aria-label={t("export")} onClick={exportCsv}>
            <Download className="size-4" />
          </Button>
          {canCreate && (
            <Button type="button" onClick={() => openCreate()}>
              <Plus className="size-4" />
              {t("newDeal")}
            </Button>
          )}
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder={t("search")} />
        {owners.length > 0 && (
          <div className="flex items-center -space-x-2" role="group" aria-label={t("owners")}>
            {owners.map((o) => (
              <button
                key={o.id}
                type="button"
                title={o.name}
                aria-label={o.name}
                aria-pressed={ownerId === o.id}
                onClick={() => setOwnerId(ownerId === o.id ? "" : o.id)}
                className={cn("rounded-full ring-2 transition-transform hover:z-10 hover:-translate-y-0.5", ownerId === o.id ? "z-10 ring-accent-primary" : "ring-background")}
              >
                <Initials name={o.name} className="size-7 text-[10px]" />
              </button>
            ))}
          </div>
        )}
        {!isLoading && <NextStepCounters counts={stepCounts} value={stepFilter} onChange={setStepFilter} />}
      </div>

      {isLoading ? (
        <div className="flex gap-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-96 w-[264px] shrink-0 rounded-[10px]" />
          ))}
        </div>
      ) : view === "table" ? (
        <>
          {selected.size > 0 && (
            <p className="-mb-3 text-sm text-text-secondary">
              {t("selected", { count: selected.size })} ·{" "}
              <button type="button" onClick={() => setSelected(new Set())} className="text-accent-text hover:underline">
                {t("clearSelection")}
              </button>
            </p>
          )}
          <DealsTable deals={visible} clientById={clientById} ownerNameById={ownerNameById} selected={selected} onSelectedChange={setSelected} onOpen={(d) => setOpenDealId(d.id)} />
        </>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragMove={handleDragMove}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
          onDragCancel={handleDragCancel}
        >
          <div className="no-scrollbar flex min-h-[28rem] flex-1 gap-3 overflow-x-auto pb-2">
            {stages.map((stage) => (
              <DealColumn
                key={stage.id}
                stage={stage}
                deals={dealsByStage.get(stage.id) ?? []}
                clientById={clientById}
                ownerNameById={ownerNameById}
                currency={currency}
                onCardClick={(deal) => setOpenDealId(deal.id)}
                onQuickAdd={(stageId) => openCreate(stageId)}
              />
            ))}
          </div>

          <DragOverlay dropAnimation={{ duration: 150, easing: "ease" }}>
            {activeDeal ? (
              <DealCard
                deal={activeDeal}
                clientName={clientById.get(activeDeal.contactId) ?? null}
                ownerName={activeDeal.ownerId ? (ownerNameById.get(activeDeal.ownerId) ?? null) : null}
                onClick={() => {}}
                overlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      <DealQuickSheet
        deal={openDeal}
        stages={stages}
        clientName={openDeal ? (clientById.get(openDeal.contactId) ?? null) : null}
        contactName={openDeal ? (clientOf(contactOf(openDeal.contactId))?.person ?? null) : null}
        ownerName={openDeal?.ownerId ? (ownerNameById.get(openDeal.ownerId) ?? null) : null}
        onClose={() => setOpenDealId(null)}
        onEdit={(d) => {
          setEditingDeal(d);
          setCreateStageId(undefined);
          setSheetOpen(true);
        }}
        onDelete={(d) => {
          setOpenDealId(null);
          setDeletingDeal(d);
        }}
        onLost={(d, stageId) => setPendingLost({ deal: d, stageId })}
      />

      <DealFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        deal={editingDeal}
        showOpenLink
        defaultPipelineId={pipeline?.id}
        defaultStageId={createStageId}
        contacts={contactsPage?.data ?? []}
        onDelete={
          editingDeal
            ? () => {
                setDeletingDeal(editingDeal);
                setSheetOpen(false);
                setOpenDealId(null);
              }
            : undefined
        }
      />

      {pipeline && <StageRobotsSheet open={robotsOpen} onOpenChange={setRobotsOpen} pipeline={pipeline} stages={stages} />}

      <DeleteDealDialog deal={deletingDeal} onOpenChange={(open) => !open && setDeletingDeal(null)} />

      <LostReasonDialog
        open={!!pendingLost}
        dealTitle={pendingLost?.deal.title ?? ""}
        stageName={pendingStage?.name ?? ""}
        isSubmitting={isMoving}
        onConfirm={confirmLost}
        onCancel={cancelLost}
      />
    </div>
  );
}
