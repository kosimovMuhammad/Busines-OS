"use client";

import { useTranslations } from "next-intl";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Pipeline } from "@/types/api";

// Hidden when the company has a single pipeline - there is nothing to switch.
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
  if (pipelines.length < 2) return null;

  return (
    <Select value={value} onValueChange={(v) => v && onChange(v)}>
      <SelectTrigger className="h-9 w-48" aria-label={t("pipeline")}>
        <SelectValue>
          {(id: string) => pipelines.find((p) => p.id === id)?.name ?? t("pipeline")}
        </SelectValue>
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
