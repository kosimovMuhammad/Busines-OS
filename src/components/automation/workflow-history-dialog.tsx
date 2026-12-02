"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CircleCheck, CircleSlash, CircleX, Clock, TriangleAlert } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetWorkflowExecutionsQuery } from "@/lib/api/workflows.api";
import { cn } from "@/lib/utils";
import type { WorkflowExecutionStatus } from "@/types/api";
import { formatWhen } from "./automation-ui";

type Tab = "all" | "Success" | "Failed" | "PartialFailure";

const STATUS_ICON: Record<WorkflowExecutionStatus, { icon: typeof Clock; className: string }> = {
  Success: { icon: CircleCheck, className: "text-ai-teal" },
  Failed: { icon: CircleX, className: "text-danger" },
  PartialFailure: { icon: TriangleAlert, className: "text-warning" },
  Skipped: { icon: CircleSlash, className: "text-text-tertiary" },
};

/** Runs of one workflow in the last 7 days, filterable by outcome. */
export function WorkflowHistoryDialog({
  workflow,
  onOpenChange,
}: {
  workflow: { id: string; name: string } | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("pages.automation.history");
  const locale = useLocale();
  const [tab, setTab] = useState<Tab>("all");
  const { data, isFetching } = useGetWorkflowExecutionsQuery(
    { id: workflow?.id ?? "", limit: 50, days: 7, status: tab === "all" ? undefined : tab },
    { skip: !workflow }
  );
  const runs = data?.data ?? [];

  return (
    <Dialog
      open={!!workflow}
      onOpenChange={(open) => {
        if (!open) setTab("all");
        onOpenChange(open);
      }}
    >
      <DialogContent className="max-h-[85vh] gap-0 overflow-hidden rounded-[10px] border border-border-subtle bg-surface p-0 sm:max-w-4xl">
        <div className="px-8 pt-8">
          <DialogTitle className="text-2xl font-bold text-text-primary">{t("title")}</DialogTitle>
          <DialogDescription className="mt-3 text-[13px] text-text-secondary">
            {t("subtitle", { name: workflow?.name ?? "" })}
          </DialogDescription>
          <div role="tablist" className="mt-6 flex flex-wrap gap-2">
            {(["all", "Success", "Failed", "PartialFailure"] as Tab[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn(
                  "rounded-xl px-4 py-2 text-[13px] transition-colors",
                  tab === k ? "bg-accent-primary/20 font-medium text-accent-text" : "text-text-primary hover:bg-surface-elevated"
                )}
              >
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[55vh] min-h-[18rem] overflow-y-auto px-8 py-6">
          {isFetching && runs.length === 0 ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : runs.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
              <Clock className="size-7 text-accent-primary" />
              <p className="text-xl font-bold text-text-primary">{t("emptyTitle")}</p>
              <p className="text-[13px] text-text-secondary">{t("emptyText")}</p>
            </div>
          ) : (
            <ul className="divide-y divide-border-subtle">
              {runs.map((run) => {
                const s = STATUS_ICON[run.status];
                return (
                  <li key={run.id} className="flex items-start gap-3 py-3.5">
                    <s.icon className={cn("mt-0.5 size-5 shrink-0", s.className)} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-3 text-[13px] font-medium text-text-primary">
                        {t(`status.${run.status}`)}
                        <span className="text-xs font-normal text-text-tertiary">
                          {t(`source.${run.triggeredBy}`)}
                          {run.entityType
                            ? ` · ${t.has(`entity.${run.entityType}`) ? t(`entity.${run.entityType}`) : run.entityType}`
                            : ""}
                        </span>
                      </p>
                      {run.error && <p className="mt-1 text-sm text-danger">{run.error}</p>}
                    </div>
                    <span className="shrink-0 text-xs text-text-secondary">{formatWhen(run.startedAt, locale)}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
