"use client";

import { useLocale, useTranslations } from "next-intl";
import { useGetUsersQuery } from "@/lib/api/users.api";
import type { ActivityLine } from "@/lib/tasks/activity";
import type { TaskPriority, TaskStatus } from "@/types/enums";
import { intlLocale } from "@/lib/chat/format";

/** One readable sentence per task change line ("changed status: To do → Done"). Shared by the task sheet and the deal feed. */
export function useTaskActivityText() {
  const tActivity = useTranslations("pages.tasks.detail.log");
  const tStatus = useTranslations("enums.taskStatus");
  const tPriority = useTranslations("enums.taskPriority");
  const locale = useLocale();
  const { data: users } = useGetUsersQuery();
  const dateTime = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium", timeStyle: "short" });

  return (line: ActivityLine): string => {
    switch (line.kind) {
      case "created":
        return tActivity("created", { title: line.title });
      case "status":
        return line.from
          ? tActivity("status", { from: tStatus(line.from as TaskStatus), to: tStatus(line.to as TaskStatus) })
          : tActivity("statusTo", { to: tStatus(line.to as TaskStatus) });
      case "priority":
        return line.from
          ? tActivity("priority", { from: tPriority(line.from as TaskPriority), to: tPriority(line.to as TaskPriority) })
          : tActivity("priorityTo", { to: tPriority(line.to as TaskPriority) });
      case "title":
        return tActivity("title");
      case "description":
        return tActivity("description");
      case "due":
        return line.to ? tActivity("due", { value: dateTime.format(new Date(line.to)) }) : tActivity("dueCleared");
      case "assignee": {
        const name = users?.find((u) => u.id === line.userId)?.name;
        return name ? tActivity("assignee", { name }) : tActivity("unassigned");
      }
      case "deal":
        return tActivity("deal");
      case "contact":
        return tActivity("contact");
      case "archived":
        return line.archived ? tActivity("archived") : tActivity("restored");
      case "text":
        return line.text;
    }
  };
}
