"use client";

import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Pipeline } from "@/types/api";

const pill =
  "inline-flex h-8 items-center rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-medium text-text-primary";

/** The pipeline next to the page title: a pill that opens the list (just a label when there is only one). */
export function PipelineSwitcher({
  pipelines,
  value,
  onChange,
  compact = false,
}: {
  pipelines: Pipeline[];
  value: string;
  onChange: (pipelineId: string) => void;
  /** Design D16: only the chevron, next to the pipeline name used as the page title. */
  compact?: boolean;
}) {
  const t = useTranslations("pages.deals");
  const current = pipelines.find((p) => p.id === value);
  if (pipelines.length < 2) return compact ? null : current ? <span className={pill}>{current.name}</span> : null;

  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger
        className={compact ? "size-7 justify-center gap-0 border-0 bg-transparent px-0 shadow-none hover:bg-fill" : `${pill} w-auto min-w-48 gap-2`}
        aria-label={t("pipeline")}
      >
        <SelectValue className={compact ? "sr-only" : undefined}>{(id: string) => pipelines.find((p) => p.id === id)?.name ?? t("pipeline")}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {pipelines.map((p) => (
          <SelectItem key={p.id} value={p.id}>
            {p.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
