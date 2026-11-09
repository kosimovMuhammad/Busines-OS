"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Loader2, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import {
  useCreatePipelineMutation,
  useCreatePipelineStageMutation,
  useDeletePipelineMutation,
  useDeletePipelineStageMutation,
  useGetPipelinesQuery,
  useReorderPipelineStagesMutation,
  useUpdatePipelineMutation,
  useUpdatePipelineStageMutation,
} from "@/lib/api/pipelines.api";
import { cn } from "@/lib/utils";
import { Workflow } from "lucide-react";
import type { Pipeline, PipelineStage, PipelineStageType } from "@/types/api";

const TYPES: PipelineStageType[] = ["Open", "Won", "Lost"];

const inputClass =
  "h-9 w-full rounded-lg border border-border-subtle bg-background px-3 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

type DeleteTarget =
  | { kind: "pipeline"; pipeline: Pipeline }
  | { kind: "stage"; pipeline: Pipeline; stage: PipelineStage };

export function PipelinesContent() {
  const t = useTranslations("pages.settingsPipelines");
  const { data: pipelines, isLoading } = useGetPipelinesQuery();
  const [selectedId, setSelectedId] = useState("");
  const [newName, setNewName] = useState("");
  const [newStageName, setNewStageName] = useState("");
  const [deleting, setDeleting] = useState<DeleteTarget | null>(null);

  const [createPipeline, { isLoading: isCreatingPipeline }] = useCreatePipelineMutation();
  const [updatePipeline] = useUpdatePipelineMutation();
  const [createStage, { isLoading: isCreatingStage }] = useCreatePipelineStageMutation();
  const [updateStage] = useUpdatePipelineStageMutation();
  const [reorder] = useReorderPipelineStagesMutation();

  const pipeline = useMemo(
    () => pipelines?.find((p) => p.id === selectedId) ?? pipelines?.find((p) => p.isDefault) ?? pipelines?.[0],
    [pipelines, selectedId]
  );
  const stages = useMemo(
    () => [...(pipeline?.stages ?? [])].sort((a, b) => a.order - b.order),
    [pipeline]
  );

  const handleCreatePipeline = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const created = await createPipeline({ name }).unwrap();
      setNewName("");
      setSelectedId(created.id);
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const handleCreateStage = async () => {
    const name = newStageName.trim();
    if (!name || !pipeline) return;
    // New stages go before the closing Won/Lost stages, so insert after the last open one.
    const lastOpen = stages.reduce((acc, s, i) => (s.type === "Open" ? i : acc), -1);
    try {
      await createStage({
        pipelineId: pipeline.id,
        body: { name, type: "Open", defaultProbability: 50, order: lastOpen + 1 },
      }).unwrap();
      setNewStageName("");
    } catch {
      // toast
    }
  };

  const move = async (index: number, delta: -1 | 1) => {
    if (!pipeline) return;
    const ids = stages.map((s) => s.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    try {
      await reorder({ pipelineId: pipeline.id, stageIds: ids }).unwrap();
    } catch {
      // toast
    }
  };

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (!pipelines?.length || !pipeline) {
    return <EmptyState icon={Workflow} title={t("empty")} />;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-3">
        <ul className="space-y-1">
          {pipelines.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={cn(
                  "flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                  p.id === pipeline.id
                    ? "bg-surface-elevated text-text-primary"
                    : "text-text-secondary hover:bg-surface-elevated/60"
                )}
              >
                <span className="truncate">{p.name}</span>
                {p.isDefault && <Star className="size-3.5 shrink-0 text-warning" aria-label={t("default")} />}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void handleCreatePipeline()}
            placeholder={t("newPipelinePlaceholder")}
            maxLength={100}
            className={inputClass}
          />
          <Button
            type="button"
            size="icon"
            onClick={handleCreatePipeline}
            disabled={!newName.trim() || isCreatingPipeline}
            aria-label={t("addPipeline")}
          >
            {isCreatingPipeline ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          </Button>
        </div>
      </aside>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <PipelineNameField
            key={pipeline.id + pipeline.name}
            value={pipeline.name}
            onCommit={(name) => updatePipeline({ id: pipeline.id, body: { name } })}
          />
          {pipeline.isDefault ? (
            <Badge variant="secondary">{t("default")}</Badge>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => updatePipeline({ id: pipeline.id, body: { isDefault: true } })}
            >
              {t("makeDefault")}
            </Button>
          )}
          {!pipeline.isDefault && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="text-danger"
              onClick={() => setDeleting({ kind: "pipeline", pipeline })}
            >
              <Trash2 className="size-3.5" />
              {t("deletePipeline")}
            </Button>
          )}
        </div>

        <p className="text-sm text-text-secondary">{t("stagesHint")}</p>

        <ul className="space-y-2">
          {stages.map((stage, index) => (
            <StageRow
              // Remount when the server value changes so the inputs pick it up.
              key={`${stage.id}|${stage.name}|${stage.defaultProbability}|${stage.type}`}
              stage={stage}
              isFirst={index === 0}
              isLast={index === stages.length - 1}
              onMoveUp={() => move(index, -1)}
              onMoveDown={() => move(index, 1)}
              onChange={(body) => updateStage({ pipelineId: pipeline.id, stageId: stage.id, body })}
              onDelete={() => setDeleting({ kind: "stage", pipeline, stage })}
            />
          ))}
        </ul>

        <div className="flex gap-2">
          <input
            value={newStageName}
            onChange={(e) => setNewStageName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void handleCreateStage()}
            placeholder={t("newStagePlaceholder")}
            maxLength={100}
            className={cn(inputClass, "max-w-xs")}
          />
          <Button type="button" onClick={handleCreateStage} disabled={!newStageName.trim() || isCreatingStage}>
            {isCreatingStage ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
            {t("addStage")}
          </Button>
        </div>
      </section>

      <DeleteDialog
        key={deleting ? `${deleting.kind}:${deleting.kind === "stage" ? deleting.stage.id : deleting.pipeline.id}` : "none"}
        target={deleting}
        pipelines={pipelines}
        onClose={() => setDeleting(null)}
        onDeleted={(deletedPipelineId) => {
          if (deletedPipelineId === selectedId) setSelectedId("");
        }}
      />
    </div>
  );
}

// Commits on blur / Enter so every keystroke is not a request.
function PipelineNameField({ value, onCommit }: { value: string; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useState(value);
  const commit = () => {
    const name = draft.trim();
    if (name && name !== value) onCommit(name);
    else setDraft(value);
  };
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      maxLength={100}
      aria-label="Pipeline name"
      className={cn(inputClass, "max-w-xs text-base font-medium")}
    />
  );
}

function StageRow({
  stage,
  isFirst,
  isLast,
  onMoveUp,
  onMoveDown,
  onChange,
  onDelete,
}: {
  stage: PipelineStage;
  isFirst: boolean;
  isLast: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onChange: (body: {
    name?: string;
    type?: PipelineStageType;
    defaultProbability?: number;
    color?: string;
  }) => void;
  onDelete: () => void;
}) {
  const t = useTranslations("pages.settingsPipelines");
  const [name, setName] = useState(stage.name);
  const [probability, setProbability] = useState(String(stage.defaultProbability));

  const closed = stage.type !== "Open";

  return (
    <li className="flex flex-wrap items-center gap-2 rounded-xl border border-border-subtle bg-surface p-2.5">
      <div className="flex flex-col">
        <button
          type="button"
          onClick={onMoveUp}
          disabled={isFirst}
          aria-label={t("moveUp")}
          className="text-text-tertiary hover:text-text-primary disabled:opacity-30"
        >
          <ArrowUp className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onMoveDown}
          disabled={isLast}
          aria-label={t("moveDown")}
          className="text-text-tertiary hover:text-text-primary disabled:opacity-30"
        >
          <ArrowDown className="size-3.5" />
        </button>
      </div>

      <input
        type="color"
        value={stage.color}
        onChange={(e) => onChange({ color: e.target.value })}
        aria-label={t("color")}
        className="size-8 shrink-0 cursor-pointer rounded-md border border-border-subtle bg-transparent p-0.5"
      />

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          const next = name.trim();
          if (next && next !== stage.name) onChange({ name: next });
          else setName(stage.name);
        }}
        onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        maxLength={100}
        aria-label={t("stageName")}
        className={cn(inputClass, "min-w-40 flex-1")}
      />

      <Select value={stage.type} onValueChange={(v) => v && onChange({ type: v as PipelineStageType })}>
        <SelectTrigger className="h-9 w-32" aria-label={t("type")}>
          <SelectValue>{(v: string) => t(`types.${v as PipelineStageType}`)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {TYPES.map((type) => (
            <SelectItem key={type} value={type}>
              {t(`types.${type}`)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <label className="flex items-center gap-1.5 text-xs text-text-tertiary">
        {t("probability")}
        <input
          type="number"
          min={0}
          max={100}
          value={closed ? (stage.type === "Won" ? "100" : "0") : probability}
          disabled={closed}
          onChange={(e) => setProbability(e.target.value)}
          onBlur={() => {
            const n = Math.min(100, Math.max(0, Number(probability) || 0));
            if (n !== stage.defaultProbability) onChange({ defaultProbability: n });
            setProbability(String(n));
          }}
          className={cn(inputClass, "w-20")}
        />
        %
      </label>

      <span className="text-xs text-text-tertiary">{t("dealCount", { count: stage.dealCount })}</span>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onDelete}
        aria-label={t("deleteStage")}
        className="ml-auto text-danger"
      >
        <Trash2 className="size-4" />
      </Button>
    </li>
  );
}

function DeleteDialog({
  target,
  pipelines,
  onClose,
  onDeleted,
}: {
  target: DeleteTarget | null;
  pipelines: Pipeline[];
  onClose: () => void;
  onDeleted: (pipelineId: string) => void;
}) {
  const t = useTranslations("pages.settingsPipelines.deleteDialog");
  const [moveTo, setMoveTo] = useState("");
  const [deletePipeline, { isLoading: deletingPipeline }] = useDeletePipelineMutation();
  const [deleteStage, { isLoading: deletingStage }] = useDeletePipelineStageMutation();

  // Deals sitting in what is being deleted must go somewhere: another stage of
  // the same pipeline (stage delete) or any stage of another pipeline (pipeline delete).
  const dealCount =
    target?.kind === "stage"
      ? target.stage.dealCount
      : (target?.pipeline.stages.reduce((n, s) => n + s.dealCount, 0) ?? 0);

  const options: PipelineStage[] = !target
    ? []
    : target.kind === "stage"
      ? target.pipeline.stages.filter((s) => s.id !== target.stage.id)
      : pipelines.filter((p) => p.id !== target.pipeline.id).flatMap((p) => p.stages);

  const optionLabel = (s: PipelineStage) => {
    const owner = pipelines.find((p) => p.id === s.pipelineId);
    return target?.kind === "pipeline" && owner ? `${owner.name} / ${s.name}` : s.name;
  };

  const needsTarget = dealCount > 0;
  const busy = deletingPipeline || deletingStage;

  const confirm = async () => {
    if (!target) return;
    try {
      if (target.kind === "stage") {
        await deleteStage({
          pipelineId: target.pipeline.id,
          stageId: target.stage.id,
          moveDealsToStageId: needsTarget ? moveTo : undefined,
        }).unwrap();
      } else {
        await deletePipeline({
          id: target.pipeline.id,
          moveDealsToStageId: needsTarget ? moveTo : undefined,
        }).unwrap();
        onDeleted(target.pipeline.id);
      }
      onClose();
    } catch {
      // errorToastMiddleware already surfaces this via a toast (e.g. "needs at least one Won stage")
    }
  };

  const name = target?.kind === "stage" ? target.stage.name : (target?.pipeline.name ?? "");

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{target?.kind === "stage" ? t("stageTitle") : t("pipelineTitle")}</DialogTitle>
          <DialogDescription>{t("description", { name })}</DialogDescription>
        </DialogHeader>

        {needsTarget && (
          <div className="space-y-1.5">
            <p className="text-sm text-text-secondary">{t("moveDeals", { count: dealCount })}</p>
            <Select value={moveTo || null} onValueChange={(v) => v && setMoveTo(v)}>
              <SelectTrigger className="w-full" aria-label={t("moveTarget")}>
                <SelectValue>
                  {(v: string) => {
                    const s = options.find((o) => o.id === v);
                    return s ? optionLabel(s) : t("moveTarget");
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {options.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {optionLabel(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={busy}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={confirm}
            disabled={busy || (needsTarget && !moveTo)}
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {t("confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
