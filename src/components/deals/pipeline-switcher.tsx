"use client";

import { useTranslations } from "next-intl";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Pipeline } from "@/types/api";

const pill =
  "inline-flex h-11 items-center rounded-full border border-border-subtle bg-surface px-5 text-sm text-text-primary shadow-[0_1px_2px_rgba(60,30,20,0.05)]";

/** The pipeline next to the page title: a pill that opens the list (just a label when there is only one). */
export function PipelineSwitcher({
  pipelines,
  value,
  onChange,
}: {
  pipelines: Pipeline[];
  value: string;
  onChange: (pipelineId: string) => void;
}) {
  const t = useTranslations("pages.deals");
  const current = pipelines.find((p) => p.id === value);
  if (pipelines.length < 2) return current ? <span className={pill}>{current.name}</span> : null;

  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger className={`${pill} w-auto min-w-48 gap-2`} aria-label={t("pipeline")}>
        <SelectValue>{(id: string) => pipelines.find((p) => p.id === id)?.name ?? t("pipeline")}</SelectValue>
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
