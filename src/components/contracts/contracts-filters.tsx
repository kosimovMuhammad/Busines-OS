"use client";

import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ContractStatus } from "@/types/enums";

const STATUSES: ContractStatus[] = ["Draft", "Sent", "Signed", "Expired", "Cancelled"];

/** Design G29a: the statuses as one segmented control, "New contract" on the right. */
export function ContractsFilters({
  status,
  onStatusChange,
  onCreate,
}: {
  status: string;
  onStatusChange: (value: string) => void;
  onCreate: () => void;
}) {
  const t = useTranslations("pages.contracts");
  const tStatus = useTranslations("enums.contractStatus");
  const options: { value: string; label: string }[] = [{ value: "", label: t("all") }, ...STATUSES.map((s) => ({ value: s, label: tStatus(s) }))];

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex flex-wrap items-center gap-0.5 rounded-md bg-fill p-0.5" role="tablist" aria-label={t("allStatuses")}>
        {options.map((o) => (
          <button
            key={o.value || "all"}
            type="button"
            role="tab"
            aria-selected={status === o.value}
            onClick={() => onStatusChange(o.value)}
            className={cn(
              "inline-flex h-7 items-center rounded-[5px] px-2.5 text-[13px] transition-colors",
              status === o.value ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>

      <Button type="button" onClick={onCreate} className="ml-auto">
        <Plus className="size-4" />
        {t("createContract")}
      </Button>
    </div>
  );
}
