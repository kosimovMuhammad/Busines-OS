"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { useCreateTaskMutation } from "@/lib/api/tasks.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { useAppSelector } from "@/store/hooks";
import { parseQuickAdd } from "@/lib/tasks/utils";

const chip = "rounded-md bg-surface-elevated px-2 py-0.5 text-xs text-text-primary";

// Single-line creator: "Call Farzon tomorrow 11:00" -> title + parsed due date, assigned to the current user.
export function TaskQuickAdd() {
  const t = useTranslations("pages.tasks.quick");
  const tPriority = useTranslations("enums.taskPriority");
  const locale = useLocale();
  const canMutate = useCanMutate("tasks", "create");
  const userId = useAppSelector((s) => s.auth.user?.id);
  const [createTask, { isLoading }] = useCreateTaskMutation();
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);

  const parsed = useMemo(() => parseQuickAdd(value), [value]);
  const dueFmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const submit = async () => {
    if (!parsed.title || isLoading) return;
    try {
      await createTask({
        title: parsed.title,
        priority: parsed.priority ?? "Medium",
        assignedTo: userId,
        dueDate: parsed.dueDate?.toISOString(),
      }).unwrap();
      setValue("");
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  if (!canMutate) return null;

  return (
    <div className="rounded-md border border-dashed border-border-strong/60 px-3 py-2 focus-within:border-accent-primary/60">
      <div className="flex items-center gap-3">
        <Plus className="size-4 shrink-0 text-text-tertiary" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void submit();
            }
          }}
          placeholder={t("placeholder")}
          className="min-w-0 flex-1 bg-transparent text-[13px] text-text-primary outline-none placeholder:text-text-tertiary"
        />
        {(focused || value) && <span className="text-xs text-text-tertiary">{t("enter")}</span>}
      </div>
      {parsed.title && (
        <div className="mt-2 flex flex-wrap gap-2 pl-7">
          {parsed.dueDate && <span className={chip}>{dueFmt.format(parsed.dueDate)}</span>}
          <span className={chip}>{t("assigneeMe")}</span>
          <span className={chip}>{t("priorityChip", { value: tPriority(parsed.priority ?? "Medium") })}</span>
        </div>
      )}
    </div>
  );
}
