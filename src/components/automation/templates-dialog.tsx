"use client";

import { useTranslations } from "next-intl";
import { Plus, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useRouter } from "@/i18n/navigation";
import { TEMPLATES } from "./automation-model";
import { WorkflowChips } from "./automation-ui";

/** Ready-made scenarios; "Use template" opens the editor pre-filled (?template=key), nothing is saved yet. */
export function TemplatesDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("pages.automation.templates");
  const ti = useTranslations("pages.automation.templates.items");
  const router = useRouter();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] gap-0 overflow-hidden rounded-2xl border border-border-subtle bg-surface p-0 sm:max-w-5xl">
        <div className="px-8 pt-8 pb-6">
          <DialogTitle className="text-2xl font-bold text-text-primary">{t("title")}</DialogTitle>
          <DialogDescription className="mt-3 text-[15px] text-text-secondary">{t("subtitle")}</DialogDescription>
        </div>
        <ul className="grid max-h-[70vh] grid-cols-1 gap-5 overflow-y-auto px-8 pb-8 md:grid-cols-2">
          {TEMPLATES.map((tpl) => {
            const s = tpl.build((k) => String(ti.raw(k)));
            return (
              <li key={tpl.key} className="flex flex-col rounded-2xl border border-border-subtle bg-background/40 p-6">
                <div className="flex items-start justify-between">
                  <Sparkles className="size-6 text-text-primary" />
                  <span className="text-sm text-warning">{t(`categories.${tpl.category}`)}</span>
                </div>
                <p className="mt-5 text-lg font-semibold text-text-primary">{s.name}</p>
                <p className="mt-2 flex-1 text-[15px] text-text-secondary">{s.description}</p>
                <WorkflowChips
                  className="mt-5"
                  triggerType={s.trigger.type}
                  entityType={s.trigger.entityType}
                  conditionCount={s.conditions.length}
                  actionTypes={s.actions.map((a) => a.type)}
                />
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    router.push(`/automation/new?template=${tpl.key}`);
                  }}
                  className="mt-6 flex h-12 items-center justify-center gap-2 rounded-xl border border-border-subtle text-[15px] font-semibold text-text-primary transition-colors hover:bg-surface-elevated"
                >
                  <Plus className="size-4" />
                  {t("use")}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
