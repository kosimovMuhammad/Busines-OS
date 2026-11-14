"use client";

import { useTranslations } from "next-intl";
import { AI_TOOL_ICONS, type AiTool } from "./ai-tools";

export function AiToolFrame({ tool, children }: { tool: AiTool; children: React.ReactNode }) {
  const t = useTranslations("pages.ai.hub.tools");
  const Icon = AI_TOOL_ICONS[tool];

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <div className="bg-accent-gradient flex size-10 shrink-0 items-center justify-center rounded-xl text-white">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-text-primary">{t(`${tool}.title`)}</h2>
          <p className="text-sm text-text-secondary">{t(`${tool}.description`)}</p>
        </div>
      </div>
      {children}
    </div>
  );
}
