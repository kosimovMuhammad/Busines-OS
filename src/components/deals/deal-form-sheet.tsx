"use client";

import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetFooter,
} from "@/components/ui/sheet";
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
  "w-full rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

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

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{isEdit ? t("editTitle") : t("createTitle")}</SheetTitle>
          {isEdit && showOpenLink && deal && (
            <Link
              href={`/deals/${deal.id}`}
              className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
            >
              <ExternalLink className="size-3.5" />
              {t("openDeal")}
            </Link>
          )}
        </SheetHeader>

        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex flex-1 flex-col gap-4 overflow-y-auto px-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="deal-title" className="text-xs font-medium text-text-tertiary uppercase">
              {t("title")}
            </label>
            <input id="deal-title" className={inputClass} {...register("title")} />
            {errors.title && (
              <p className="text-xs text-danger">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deal-contact" className="text-xs font-medium text-text-tertiary uppercase">
              {t("contact")}
            </label>
            <Select
              value={contactId || null}
              onValueChange={(value) =>
                setValue("contactId", value || "")
              }
            >
              <SelectTrigger id="deal-contact" className="w-full">
                <SelectValue>
                  {(value: string) => {
                    const contact = contacts.find((c) => c.id === value);
                    return contact
                      ? [contact.firstName, contact.lastName].filter(Boolean).join(" ")
                      : t("selectContact");
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {contacts.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {[c.firstName, c.lastName].filter(Boolean).join(" ")}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.contactId && (
              <p className="text-xs text-danger">{errors.contactId.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="deal-value" className="text-xs font-medium text-text-tertiary uppercase">
                {t("value")}
              </label>
              <input
                id="deal-value"
                className={inputClass}
                type="number"
                min="0"
                step="0.01"
                {...register("value")}
              />
              {errors.value && <p className="text-xs text-danger">{errors.value.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="deal-currency" className="text-xs font-medium text-text-tertiary uppercase">
                {t("currency")}
              </label>
              <input id="deal-currency" className={inputClass} {...register("currency")} />
            </div>
          </div>

          {(pipelines?.length ?? 0) > 1 && (
            <div className="space-y-1.5">
              <label htmlFor="deal-pipeline" className="text-xs font-medium text-text-tertiary uppercase">
                {t("pipeline")}
              </label>
              <Select
                value={pipelineId || null}
                onValueChange={(value) => {
                  if (!value) return;
                  setValue("pipelineId", value);
                  const first = pipelines?.find((p) => p.id === value)?.stages.slice().sort((x, y) => x.order - y.order)[0];
                  setValue("stage", first?.id ?? "");
                }}
              >
                <SelectTrigger id="deal-pipeline" className="w-full">
                  <SelectValue>
                    {(value: string) => pipelines?.find((p) => p.id === value)?.name ?? t("pipeline")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {pipelines?.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="deal-stage" className="text-xs font-medium text-text-tertiary uppercase">
              {t("stage")}
            </label>
            <Select
              value={stage || null}
              onValueChange={(value) => value && setValue("stage", value)}
            >
              <SelectTrigger id="deal-stage" className="w-full">
                <SelectValue>
                  {(value: string) => pipelineStages.find((st) => st.id === value)?.name ?? t("stage")}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {pipelineStages.map((st) => (
                  <SelectItem key={st.id} value={st.id}>
                    {st.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {movesToLost && (
            <div className="space-y-1.5">
              <label htmlFor="deal-lost-reason" className="text-xs font-medium text-text-tertiary uppercase">
                {t("lostReason")}
              </label>
              <textarea
                id="deal-lost-reason"
                rows={2}
                maxLength={500}
                className={inputClass}
                {...register("lostReason")}
              />
              {errors.lostReason && (
                <p className="text-xs text-danger">{errors.lostReason.message}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="deal-probability" className="text-xs font-medium text-text-tertiary uppercase">
                {t("probability")}
              </label>
              <input
                id="deal-probability"
                className={inputClass}
                type="number"
                min="0"
                max="100"
                {...register("probability")}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="deal-closeDate" className="text-xs font-medium text-text-tertiary uppercase">
                {t("closeDate")}
              </label>
              <input
                id="deal-closeDate"
                className={inputClass}
                type="date"
                {...register("expectedCloseDate")}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="deal-owner" className="text-xs font-medium text-text-tertiary uppercase">
              {t("owner")}
            </label>
            <Select
              value={ownerId || UNASSIGNED}
              onValueChange={(value) =>
                setValue("ownerId", value === UNASSIGNED || !value ? "" : value)
              }
            >
              <SelectTrigger id="deal-owner" className="w-full">
                <SelectValue>
                  {(value: string) =>
                    !value || value === UNASSIGNED
                      ? t("unassigned")
                      : (users?.find((u) => u.id === value)?.name ?? t("unassigned"))
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={UNASSIGNED}>{t("unassigned")}</SelectItem>
                {users?.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </form>

        <SheetFooter className={cn(isEdit && "flex-row justify-between")}>
          {isEdit && onDelete && canDelete && (
            <Button type="button" variant="destructive" onClick={onDelete} disabled={!canMutate}>
              <Trash2 className="size-4" />
              {t("delete")}
            </Button>
          )}
          <Button
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isSubmitting || !canMutate}
          >
            {isSubmitting && <Loader2 className="size-4 animate-spin" />}
            {isEdit ? t("save") : t("create")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
