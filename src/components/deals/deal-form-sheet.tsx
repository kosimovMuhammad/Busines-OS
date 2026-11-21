"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useGetUsersQuery } from "@/lib/api/users.api";
import {
  useCreateDealMutation,
  useUpdateDealMutation,
  useMoveDealMutation,
} from "@/lib/api/deals.api";
import { useGetPipelinesQuery } from "@/lib/api/pipelines.api";
import { createDealSchema, type DealFormValues } from "@/lib/schemas/deal.schema";
import { cn } from "@/lib/utils";
import { isRecordModified } from "@/lib/errorMessages";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import type { Contact, Deal } from "@/types/api";

const UNASSIGNED = "__unassigned__";

const inputClass =
  "h-11 w-full rounded-xl border border-border-subtle bg-surface px-4 text-sm text-text-primary placeholder:text-text-tertiary focus:border-[#c8a165] focus:ring-2 focus:ring-[#c8a165]/30 focus:outline-none";
const triggerClass = "h-11 w-full rounded-xl border-border-subtle bg-surface px-4";
const labelClass = "text-sm font-medium text-text-primary";
const CURRENCIES = ["TJS", "USD", "EUR", "RUB"];

export function DealFormSheet({
  open,
  onOpenChange,
  deal,
  contacts,
  defaultPipelineId,
  defaultStageId,
  defaultContactId,
  onDelete,
  showOpenLink = false,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal: Deal | null;
  contacts: Contact[];
  defaultPipelineId?: string;
  defaultStageId?: string;
  defaultContactId?: string;
  onDelete?: () => void;
  // Board only: link from the quick-edit sheet to the full deal page.
  showOpenLink?: boolean;
}) {
  const t = useTranslations("pages.deals.form");
  const tValidation = useTranslations("validation");
  const isEdit = !!deal;

  const { data: users } = useGetUsersQuery();
  const [createDeal, { isLoading: isCreating }] = useCreateDealMutation();
  const [updateDeal, { isLoading: isUpdating }] = useUpdateDealMutation();
  const [moveDeal, { isLoading: isMoving }] = useMoveDealMutation();
  const { data: pipelines } = useGetPipelinesQuery();
  const isSubmitting = isCreating || isUpdating || isMoving;
  const canMutate = useCanMutate("deals", isEdit ? "update" : "create");
  const canDelete = useCanMutate("deals", "delete");

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    watch,
    formState: { errors },
  } = useForm<DealFormValues>({
    resolver: zodResolver(
      createDealSchema({
        required: tValidation("required"),
        invalidAmount: tValidation("invalidAmount"),
      })
    ),
    defaultValues: { title: "", contactId: "" },
  });

  // Initial pipeline + stage: the deal's own, else the requested ones, else the default pipeline's first stage.
  const initial = useMemo(() => {
    if (!pipelines?.length) return { pipelineId: "", stageId: "" };
    const stageOwner = (deal?.stageId ?? defaultStageId)
      ? pipelines.find((p) => p.stages.some((st) => st.id === (deal?.stageId ?? defaultStageId)))
      : undefined;
    const pipeline =
      stageOwner ??
      pipelines.find((p) => p.id === (deal?.pipelineId ?? defaultPipelineId)) ??
      pipelines.find((p) => p.isDefault) ??
      pipelines[0];
    const ordered = [...pipeline.stages].sort((a, b) => a.order - b.order);
    const wanted = deal?.stageId ?? defaultStageId;
    const stageId = ordered.find((st) => st.id === wanted)?.id ?? ordered[0]?.id ?? "";
    return { pipelineId: pipeline.id, stageId };
  }, [pipelines, deal, defaultPipelineId, defaultStageId]);

  useEffect(() => {
    if (!open) return;
    reset({
      title: deal?.title ?? "",
      contactId: deal?.contactId ?? defaultContactId ?? "",
      value: deal ? String(deal.value) : "",
      currency: deal?.currency ?? "TJS",
      pipelineId: initial.pipelineId,
      stage: initial.stageId,
      lostReason: "",
      probability: deal?.probability != null ? String(deal.probability) : "",
      expectedCloseDate: deal?.expectedCloseDate?.slice(0, 10) ?? "",
      ownerId: deal?.ownerId ?? "",
    });
  }, [open, deal, initial, defaultContactId, reset]);

  const contactId = watch("contactId");
  const stage = watch("stage");
  const pipelineId = watch("pipelineId");
  const ownerId = watch("ownerId");

  const selectedPipeline = pipelines?.find((p) => p.id === pipelineId);
  const pipelineStages = useMemo(
    () => [...(selectedPipeline?.stages ?? [])].sort((a, b) => a.order - b.order),
    [selectedPipeline]
  );
  const selectedStage = pipelineStages.find((st) => st.id === stage);
  const probability = watch("probability");
  const currency = watch("currency");
  // On a new deal the probability follows the chosen stage; the slider can still change it afterwards.
  useEffect(() => {
    if (!open || isEdit || !selectedStage) return;
    setValue("probability", String(selectedStage.defaultProbability ?? 0));
  }, [open, isEdit, selectedStage, setValue]);
  const movesToLost = isEdit && selectedStage?.type === "Lost" && selectedStage.id !== deal?.stageId;

  const onSubmit = async (values: DealFormValues) => {
    const newStageId = values.stage || undefined;
    const lostReason = values.lostReason?.trim();
    if (movesToLost && !lostReason) {
      setError("lostReason", { message: tValidation("required") });
      return;
    }
    // PATCH /deals/:id rejects a `stage` field - stage only changes via
    // POST /deals/:id/move (same one drag-and-drop uses).
    const body = {
      contactId: values.contactId,
      title: values.title,
      value: values.value ? Number(values.value) : 0,
      currency: values.currency || undefined,
      probability: values.probability ? Number(values.probability) : undefined,
      expectedCloseDate: values.expectedCloseDate
        ? new Date(values.expectedCloseDate).toISOString()
        : undefined,
      ownerId: values.ownerId || undefined,
    };

    try {
      if (isEdit && deal) {
        // The PATCH changes the version, so the follow-up move must carry the one it returned.
        const updated = await updateDeal({ id: deal.id, body: { ...body, rowVersion: deal.rowVersion } }).unwrap();
        if (newStageId && newStageId !== deal.stageId) {
          await moveDeal({
            id: deal.id,
            stageId: newStageId,
            lostReason: movesToLost ? lostReason : undefined,
            rowVersion: updated.rowVersion,
          }).unwrap();
        }
      } else {
        await createDeal({
          ...body,
          pipelineId: values.pipelineId || undefined,
          stageId: newStageId,
        }).unwrap();
      }
      onOpenChange(false);
    } catch (error) {
      // errorToastMiddleware already surfaces this via a toast. Edited by someone else: the sheet
      // holds a stale copy, so close it - reopening shows the refreshed record.
      if (isRecordModified(error)) onOpenChange(false);
    }
  };

  const selectField = (
    id: string,
    label: string,
    value: string | null,
    onChange: (v: string) => void,
    items: { id: string; label: string }[],
    placeholder: string
  ) => (
    <div className="space-y-1.5">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <Select value={value} onValueChange={(v) => v != null && onChange(v)}>
        <SelectTrigger id={id} className={triggerClass}>
          <SelectValue>{(v: string) => items.find((i) => i.id === v)?.label ?? placeholder}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {items.map((i) => (
            <SelectItem key={i.id} value={i.id}>
              {i.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
  const personOf = (c: Contact) => [c.firstName, c.lastName].filter(Boolean).join(" ");
  const pct = Number(probability || 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-scrollbar max-h-[92vh] gap-0 overflow-y-auto rounded-3xl bg-background p-0 sm:max-w-xl">
        <DialogHeader className="px-7 pt-7">
          <DialogTitle className="font-display text-3xl font-semibold text-text-primary">{isEdit ? t("editTitle") : t("createTitle")}</DialogTitle>
          <DialogDescription>{isEdit ? t("editSubtitle") : t("createSubtitle")}</DialogDescription>
          {isEdit && showOpenLink && deal && (
            <Link href={`/deals/${deal.id}`} className="inline-flex w-fit items-center gap-1 text-sm text-accent-text hover:underline">
              <ExternalLink className="size-3.5" />
              {t("openDeal")}
            </Link>
          )}
          <div className="mt-3 h-px bg-gradient-to-r from-transparent via-[#c8a165]/70 to-transparent" aria-hidden />
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 px-7 pt-4 pb-2">
          <div className="space-y-1.5">
            <label htmlFor="deal-title" className={labelClass}>
              {t("title")}
            </label>
            <input id="deal-title" className={inputClass} placeholder={t("titlePlaceholder")} {...register("title")} />
            {errors.title && <p className="text-xs text-danger">{errors.title.message}</p>}
          </div>

          <div className="space-y-1.5">
            {selectField(
              "deal-contact",
              t("contact"),
              contactId || null,
              (v) => setValue("contactId", v),
              contacts.map((c) => ({ id: c.id, label: c.companyName?.trim() ? `${c.companyName} · ${personOf(c)}` : personOf(c) })),
              t("selectContact")
            )}
            {errors.contactId && <p className="text-xs text-danger">{errors.contactId.message}</p>}
          </div>

          <div className="grid grid-cols-[1fr_8rem] gap-3">
            <div className="space-y-1.5">
              <label htmlFor="deal-value" className={labelClass}>
                {t("value")}
              </label>
              <input id="deal-value" className={inputClass} type="number" min="0" step="0.01" placeholder="0" {...register("value")} />
              {errors.value && <p className="text-xs text-danger">{errors.value.message}</p>}
            </div>
            {selectField(
              "deal-currency",
              t("currency"),
              currency || "TJS",
              (v) => setValue("currency", v),
              Array.from(new Set([...CURRENCIES, currency || "TJS"])).map((c) => ({ id: c, label: c })),
              "TJS"
            )}
          </div>

          {(pipelines?.length ?? 0) > 1 &&
            selectField(
              "deal-pipeline",
              t("pipeline"),
              pipelineId || null,
              (v) => {
                setValue("pipelineId", v);
                const first = pipelines?.find((p) => p.id === v)?.stages.slice().sort((x, y) => x.order - y.order)[0];
                setValue("stage", first?.id ?? "");
              },
              (pipelines ?? []).map((p) => ({ id: p.id, label: p.name })),
              t("pipeline")
            )}

          <div className="grid grid-cols-2 gap-3">
            {selectField("deal-stage", t("stage"), stage || null, (v) => setValue("stage", v), pipelineStages.map((st) => ({ id: st.id, label: st.name })), t("stage"))}
            {selectField(
              "deal-owner",
              t("owner"),
              ownerId || UNASSIGNED,
              (v) => setValue("ownerId", v === UNASSIGNED ? "" : v),
              [{ id: UNASSIGNED, label: t("unassigned") }, ...(users ?? []).map((u) => ({ id: u.id, label: u.name }))],
              t("unassigned")
            )}
          </div>

          {movesToLost && (
            <div className="space-y-1.5">
              <label htmlFor="deal-lost-reason" className={labelClass}>
                {t("lostReason")}
              </label>
              <textarea id="deal-lost-reason" rows={2} maxLength={500} className={cn(inputClass, "h-auto py-2.5")} {...register("lostReason")} />
              {errors.lostReason && <p className="text-xs text-danger">{errors.lostReason.message}</p>}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="deal-probability" className={labelClass}>
                {t("probability")}
              </label>
              <span className="text-sm font-semibold text-accent-text tabular-nums">{pct}%</span>
            </div>
            <input
              id="deal-probability"
              type="range"
              min="0"
              max="100"
              step="5"
              className="deal-range h-1.5 w-full cursor-pointer appearance-none rounded-full"
              style={{ background: `linear-gradient(to right, var(--accent-primary) ${pct}%, color-mix(in srgb, var(--accent-primary) 15%, transparent) ${pct}%)` }}
              {...register("probability")}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deal-closeDate" className={labelClass}>
              {t("closeDate")}
            </label>
            <input id="deal-closeDate" className={inputClass} type="date" {...register("expectedCloseDate")} />
          </div>
        </form>

        <div className={cn("flex items-center gap-2 px-7 pt-3 pb-7", isEdit && onDelete && canDelete ? "justify-between" : "justify-end")}>
          {isEdit && onDelete && canDelete && (
            <Button type="button" variant="ghost" className="text-danger" onClick={onDelete} disabled={!canMutate}>
              <Trash2 className="size-4" />
              {t("delete")}
            </Button>
          )}
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" className="h-11 rounded-full px-6" onClick={handleSubmit(onSubmit)} disabled={isSubmitting || !canMutate}>
              {isSubmitting && <Loader2 className="size-4 animate-spin" />}
              {isEdit ? t("save") : t("create")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
