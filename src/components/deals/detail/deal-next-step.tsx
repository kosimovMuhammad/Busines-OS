"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertCircle, CalendarClock, Check, CircleDashed, Clock, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { useUpdateTaskStatusMutation } from "@/lib/api/tasks.api";
import { useNextStepDue } from "../next-step";
import { cn } from "@/lib/utils";
import type { Deal } from "@/types/api";

function tomorrowAt10() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return d;
}

/**
 * The deal's next step at the top of its page: what to do and when, "done" for it, and a quick way to plan
 * the following one. An open deal with nothing planned shows a warning instead.
 */
export function DealNextStep({ deal, canMutate }: { deal: Deal; canMutate: boolean }) {
  const t = useTranslations("pages.deals.nextStep");
  const due = useNextStepDue();
  const [planOpen, setPlanOpen] = useState(false);
  const [setStatus, { isLoading: completing }] = useUpdateTaskStatusMutation();
  const state = deal.nextStepState;
  if (!state || state === "closed") return null;

  const step = deal.nextStep;
  const Icon = state === "none" ? CircleDashed : state === "overdue" ? AlertCircle : state === "today" ? Clock : CalendarClock;

  const complete = async () => {
    if (!step) return;
    try {
      await setStatus({ id: step.taskId, status: "Completed" }).unwrap();
      toast.success(t("completed"));
      setPlanOpen(true); // a finished step asks for the next one right away
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <div
      className={cn(
        "rounded-[10px] border border-border-subtle bg-surface p-4"
      )}
    >
      <p className="mb-2 text-[13px] font-semibold text-text-primary">{t("label")}</p>
      <div
        className={cn(
          "flex items-start gap-2 rounded-md px-2.5 py-2",
          state === "none" && "bg-warning-bg",
          state === "overdue" && "bg-danger-bg",
          (state === "today" || state === "planned") && "bg-fill"
        )}
      >
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          state === "none" && "text-warning",
          state === "overdue" && "text-danger",
          state === "today" && "text-accent-text",
          state === "planned" && "text-text-tertiary"
        )}
      />
      <div className="min-w-0 flex-1">
        {step ? (
          <>
            <p className={cn("text-[13px] font-medium", state === "overdue" ? "text-danger" : "text-text-primary")}>{step.title}</p>
            <p className={cn("text-[11px]", state === "overdue" ? "text-danger" : "text-text-secondary")}>{due(step.dueDate)}</p>
          </>
        ) : (
          <p className="text-[12px] text-text-primary">{t("noneLong")}</p>
        )}
      </div>
      </div>
      {canMutate && (
        <div className="mt-2.5 flex gap-1.5">
          {step && (
            <Button type="button" variant="outline" size="sm" onClick={complete} disabled={completing}>
              {completing ? <Loader2 className="size-3.5 animate-spin" /> : <Check className="size-3.5" />}
              {t("done")}
            </Button>
          )}
          <Button type="button" size="sm" variant={step ? "ghost" : "default"} onClick={() => setPlanOpen(true)}>
            <Plus className="size-3.5" />
            {t("plan")}
          </Button>
        </div>
      )}
      <TaskFormSheet
        open={planOpen}
        onOpenChange={setPlanOpen}
        task={null}
        defaultContactId={deal.contactId}
        defaultDealId={deal.id}
        defaultDueDate={tomorrowAt10()}
      />
    </div>
  );
}
