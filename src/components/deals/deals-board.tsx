"use client";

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
import { Bot } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { StageRobotsSheet } from "./robots/stage-robots-sheet";
import { DealColumn } from "./deal-column";
import { DealsFilters } from "./deals-filters";
import { DealFormSheet } from "./deal-form-sheet";
import { DeleteDealDialog } from "./delete-deal-dialog";
import { DealCard } from "./deal-card";
import { LostReasonDialog } from "./lost-reason-dialog";
import { PipelineSwitcher } from "./pipeline-switcher";
import { NextStepCounters, countNextSteps, type StepFilter } from "./next-step";
import type { Deal } from "@/types/api";

const PIPELINE_STORAGE_KEY = "deals.pipelineId";

function readStoredPipeline(): string {
  try {
    return window.localStorage.getItem(PIPELINE_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function storePipeline(id: string) {
  try {
    window.localStorage.setItem(PIPELINE_STORAGE_KEY, id);
  } catch {
    // private mode / blocked storage: the switcher still works for this visit
  }
}

export function DealsBoard() {
  const { data: pipelines, isLoading: pipelinesLoading } = useGetPipelinesQuery();
  // The pipeline list is not loaded during SSR, so the board renders its skeleton on
  // both server and client first and this initial value cannot cause a hydration mismatch.
  const [selectedPipelineId, setSelectedPipelineId] = useState(() =>
    typeof window === "undefined" ? "" : readStoredPipeline()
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

  const [search, setSearch] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [stepFilter, setStepFilter] = useState<StepFilter | "">("");
  const [activeDealId, setActiveDealId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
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
          (contactNameById.get(d.contactId) ?? "").toLowerCase().includes(q)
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
  }, [deals, stages, localOrder, ownerId, stepFilter, search, contactNameById]);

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
    storePipeline(id);
    setSearch("");
  };

  const activeDeal = activeDealId ? deals?.find((d) => d.id === activeDealId) : null;
  const pendingStage = pendingLost ? stages.find((s) => s.id === pendingLost.stageId) : undefined;

  return (
    <div className="flex h-[calc(100vh-12rem)] flex-col space-y-4">
      <DealsFilters
        search={search}
        onSearchChange={setSearch}
        ownerId={ownerId}
        onOwnerIdChange={setOwnerId}
        onCreate={() => {
          setEditingDeal(null);
          setCreateStageId(undefined);
          setSheetOpen(true);
        }}
        leading={
          pipelines && pipeline ? (
            <>
              <PipelineSwitcher
                pipelines={pipelines}
                value={pipeline.id}
                onChange={selectPipeline}
              />
              {canSeeRobots && (
                <Button type="button" variant="outline" size="sm" className="h-9" onClick={() => setRobotsOpen(true)}>
                  <Bot className="size-3.5" />
                  {tRobots("open")}
                </Button>
              )}
            </>
          ) : null
        }
      />

      {!isLoading && <NextStepCounters counts={stepCounts} value={stepFilter} onChange={setStepFilter} />}

      {isLoading ? (
        <div className="flex gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-96 w-72 shrink-0" />
          ))}
        </div>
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
          <div className="no-scrollbar flex flex-1 gap-3 overflow-x-auto pb-2">
            {stages.map((stage) => (
              <DealColumn
                key={stage.id}
                stage={stage}
                deals={dealsByStage.get(stage.id) ?? []}
                contactNameById={contactNameById}
                ownerNameById={ownerNameById}
                activeDealId={activeDealId}
                onCardClick={(deal) => {
                  setEditingDeal(deal);
                  setCreateStageId(undefined);
                  setSheetOpen(true);
                }}
                onQuickAdd={(stageId) => {
                  setEditingDeal(null);
                  setCreateStageId(stageId);
                  setSheetOpen(true);
                }}
              />
            ))}
          </div>

          <DragOverlay dropAnimation={{ duration: 150, easing: "ease" }}>
            {activeDeal ? (
              <DealCard
                deal={activeDeal}
                contactName={contactNameById.get(activeDeal.contactId) ?? null}
                ownerName={activeDeal.ownerId ? (ownerNameById.get(activeDeal.ownerId) ?? null) : null}
                onClick={() => {}}
                overlay
              />
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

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
              }
            : undefined
        }
      />

      {pipeline && (
        <StageRobotsSheet open={robotsOpen} onOpenChange={setRobotsOpen} pipeline={pipeline} stages={stages} />
      )}

      <DeleteDealDialog
        deal={deletingDeal}
        onOpenChange={(open) => !open && setDeletingDeal(null)}
      />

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
