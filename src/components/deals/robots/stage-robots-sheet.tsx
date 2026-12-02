"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Bot, Plus, TriangleAlert } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useGetStageRobotsQuery, useToggleWorkflowMutation } from "@/lib/api/workflows.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useCan } from "@/lib/hooks/usePermissions";
import { cn } from "@/lib/utils";
import type { Pipeline, PipelineStage, StageRobot, User } from "@/types/api";
import { kindOf, parseConfig, type RobotForm, type RobotKind } from "./robot-model";
import { KIND_ICONS } from "./robot-visuals";
import { RobotFormDialog } from "./robot-form-dialog";
import { intlLocale } from "@/lib/chat/format";

type T = ReturnType<typeof useTranslations>;

/** What the robot does, in the user's words: the text it uses, then when and for whom. */
export function robotSummary(kind: RobotKind, c: RobotForm, users: Pick<User, "id" | "name">[], t: T): { main: string; meta: string | null } {
  const who = (id: string | undefined) =>
    !id || id === "recordOwner" ? t("fields.dealOwner") : (users.find((u) => u.id === id)?.name ?? t("fields.pickUser"));
  const when = (daysKey: string) => {
    const raw = c[daysKey];
    if (!raw) return t("summary.noDeadline");
    const n = Number(raw);
    const time = c.dueTime || "10:00";
    return n === 0 ? t("summary.today", { time }) : t("summary.inDays", { count: n, time });
  };
  switch (kind) {
    case "task":
      return { main: `«${c.title ?? ""}»`, meta: `${when("dueInDays")} · ${who(c.assignTo)}` };
    case "notify":
      return { main: `«${c.title ?? ""}»`, meta: who(c.userId) };
    case "whatsapp":
      return { main: `«${c.message ?? ""}»`, meta: null };
    case "email":
      return { main: `«${c.subject ?? ""}»`, meta: null };
    case "owner":
      return { main: who(c.userId), meta: null };
    case "repeat":
      return { main: `«${c.title || "{{deal.title}}"}»`, meta: when("followUpInDays") };
  }
}

function RobotCard({
  robot,
  users,
  canEdit,
  onOpen,
}: {
  robot: StageRobot;
  users: User[];
  canEdit: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("pages.deals.robots");
  const locale = useLocale();
  const [toggle, { isLoading }] = useToggleWorkflowMutation();
  const action = robot.actions[0];
  const kind = kindOf(action?.type);
  const Icon = kind ? KIND_ICONS[kind] : Bot;
  const summary = kind ? robotSummary(kind, parseConfig(action?.configJson), users, t) : null;
  const failed = robot.lastRunStatus === "Failed" || robot.lastRunStatus === "PartialFailure";
  const lastRun = robot.lastRunAt
    ? new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(robot.lastRunAt))
    : null;

  const onToggle = async () => {
    try {
      const w = await toggle(robot.id).unwrap();
      toast.success(w.isActive ? t("turnedOn") : t("turnedOff"));
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <div
      className={cn(
        "group rounded-xl border border-border-subtle bg-surface p-3 transition-colors",
        canEdit && "hover:border-accent-primary/40",
        !robot.isActive && "opacity-60"
      )}
    >
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-accent-primary/10 text-accent-text">
          <Icon className="size-3.5" />
        </span>
        <button type="button" onClick={onOpen} disabled={!canEdit} className="min-w-0 flex-1 text-left disabled:cursor-default">
          <p className="text-sm font-medium text-text-primary">{kind ? t(`kinds.${kind}`) : robot.name}</p>
          {summary && (
            <>
              <p className="line-clamp-2 text-xs break-words text-text-secondary">{summary.main}</p>
              {summary.meta && <p className="mt-0.5 text-xs text-text-tertiary">{summary.meta}</p>}
            </>
          )}
        </button>
        {canEdit && (
          <Switch
            checked={robot.isActive}
            onCheckedChange={onToggle}
            disabled={isLoading}
            aria-label={robot.isActive ? t("turnOff") : t("turnOn")}
          />
        )}
      </div>
      <p className={cn("mt-2 flex items-center gap-1 text-[11px]", failed ? "text-danger" : "text-text-tertiary")}>
        {failed && <TriangleAlert className="size-3" />}
        {robot.runsLast30Days === 0
          ? t("neverRan")
          : t("runs", { count: robot.runsLast30Days, last: lastRun ?? "" }) + (failed ? ` · ${t("lastFailed")}` : "")}
      </p>
    </div>
  );
}

/**
 * Robots of a pipeline, one column per stage, like the board itself: what happens automatically when a
 * deal lands on that stage (a task for the manager, a message to the client, a repeat sale after a win).
 */
export function StageRobotsSheet({
  open,
  onOpenChange,
  pipeline,
  stages,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipeline: Pipeline;
  stages: PipelineStage[];
}) {
  const t = useTranslations("pages.deals.robots");
  const { data: robots, isLoading, isError, refetch } = useGetStageRobotsQuery(pipeline.id, { skip: !open });
  const { data: users = [] } = useGetUsersQuery(undefined, { skip: !open });
  const canCreate = useCan("automation", "create");
  const canEdit = useCan("automation", "update");
  const canDelete = useCan("automation", "delete");
  const [editing, setEditing] = useState<{ stage: PipelineStage; robot: StageRobot | null } | null>(null);
  const [formOpen, setFormOpen] = useState(false);

  const openForm = (stage: PipelineStage, robot: StageRobot | null) => {
    setEditing({ stage, robot });
    setFormOpen(true);
  };
  const total = robots?.length ?? 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="center" className="flex h-[calc(100dvh-4rem)] w-full flex-col gap-0 sm:max-w-6xl">
        <SheetHeader className="border-b border-border-subtle">
          <SheetTitle className="flex items-center gap-2">
            <Bot className="size-4 text-accent-text" />
            {t("title", { pipeline: pipeline.name })}
          </SheetTitle>
          <SheetDescription>{t("subtitle")}</SheetDescription>
        </SheetHeader>

        {isError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-sm text-text-secondary">
            {t("loadError")}
            <button type="button" onClick={() => refetch()} className="text-accent-text hover:underline">
              {t("retry")}
            </button>
          </div>
        ) : (
          <div className="flex flex-1 gap-3 overflow-x-auto p-4">
            {stages.map((stage) => {
              const own = robots?.filter((r) => r.stageId === stage.id) ?? [];
              return (
                <section key={stage.id} aria-label={stage.name} className="flex w-64 shrink-0 flex-col gap-2 rounded-[10px] bg-surface-elevated/40 p-2">
                  <header className="flex items-center gap-2 px-1.5 pt-1">
                    <span className="size-2 rounded-full" style={{ backgroundColor: stage.color }} />
                    <span className="truncate text-sm font-medium text-text-primary">{stage.name}</span>
                    <span className="ml-auto text-xs text-text-tertiary tabular-nums">{own.length || ""}</span>
                  </header>
                  {isLoading ? (
                    <Skeleton className="h-20 w-full rounded-xl" />
                  ) : (
                    own.map((r) => <RobotCard key={r.id} robot={r} users={users} canEdit={canEdit} onOpen={() => openForm(stage, r)} />)
                  )}
                  {canCreate && (
                    <button
                      type="button"
                      onClick={() => openForm(stage, null)}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-subtle py-2 text-xs text-text-secondary transition-colors hover:border-accent-primary/50 hover:text-text-primary"
                    >
                      <Plus className="size-3.5" />
                      {t("addRobot")}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        )}
        {!isLoading && !isError && total === 0 && (
          <p className="border-t border-border-subtle px-4 py-3 text-xs text-text-tertiary">{t("emptyHint")}</p>
        )}

        <RobotFormDialog
          open={formOpen}
          onOpenChange={setFormOpen}
          stage={editing?.stage ?? null}
          robot={editing?.robot ?? null}
          users={users}
          canDelete={canDelete}
        />
      </SheetContent>
    </Sheet>
  );
}
