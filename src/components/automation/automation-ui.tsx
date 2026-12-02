"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  Bell,
  CalendarClock,
  Diamond,
  GitBranch,
  ListTodo,
  Mail,
  MessageCircle,
  PenLine,
  Repeat,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { WorkflowActionType, WorkflowTriggerType } from "@/types/enums";
import type { WorkflowExecutionStatus } from "@/types/api";
import { canonicalEntity } from "./automation-model";
import { intlLocale } from "@/lib/chat/format";

export const ACTION_ICONS: Record<WorkflowActionType, LucideIcon> = {
  CreateTask: ListTodo,
  AssignOwner: UserRound,
  SendNotification: Bell,
  SendEmail: Mail,
  SendWhatsAppMessage: MessageCircle,
  UpdateField: PenLine,
  CreateDeal: Repeat,
};

export function workflowIcon(triggerType: WorkflowTriggerType | null, conditionCount: number): LucideIcon {
  if (triggerType === "TimeBased") return CalendarClock;
  if (conditionCount > 0) return GitBranch;
  return Zap;
}

export function Chip({ icon: Icon, children, tone = "violet" }: { icon: LucideIcon; children: React.ReactNode; tone?: "violet" | "amber" | "teal" }) {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-[5px] border border-border-subtle bg-fill px-1.5 text-[11px] font-medium whitespace-nowrap text-text-secondary">
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          tone === "violet" ? "text-accent-primary" : tone === "amber" ? "text-warning" : "text-ai-teal"
        )}
      />
      {children}
    </span>
  );
}

/** "Сделка → 2 условия → Email + Менеджер" */
export function WorkflowChips({
  triggerType,
  entityType,
  conditionCount,
  actionTypes,
  className,
}: {
  triggerType: WorkflowTriggerType | null;
  entityType: string | null;
  conditionCount: number;
  actionTypes: WorkflowActionType[];
  className?: string;
}) {
  const t = useTranslations("pages.automation");
  const parts: React.ReactNode[] = [];

  parts.push(
    triggerType === "TimeBased" ? (
      <Chip icon={CalendarClock}>{t("chips.schedule")}</Chip>
    ) : (
      <Chip icon={Zap}>{t(`entities.${canonicalEntity(entityType)}`)}</Chip>
    )
  );
  if (conditionCount > 0) {
    parts.push(
      <Chip icon={Diamond} tone="amber">
        {t("chips.conditions", { count: conditionCount })}
      </Chip>
    );
  }
  if (actionTypes.length > 0) {
    parts.push(
      <Chip icon={ACTION_ICONS[actionTypes[0]]} tone="teal">
        {actionTypes.map((a) => t(`actionShort.${a}`)).join(" + ")}
      </Chip>
    );
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && <ArrowRight className="size-3 text-text-tertiary" />}
          {p}
        </Fragment>
      ))}
    </div>
  );
}

export function statusDotClass(status: WorkflowExecutionStatus | null | undefined) {
  if (status === "Failed") return "bg-danger";
  if (status === "PartialFailure") return "bg-warning";
  return "bg-ai-teal";
}

/** "2 минуты назад", or a short date for anything older than a day. */
export function formatWhen(iso: string, locale: string, now = Date.now()) {
  const d = new Date(iso);
  const diff = (d.getTime() - now) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: "auto" });
  if (Math.abs(diff) < 60) return rtf.format(Math.round(diff), "second");
  if (Math.abs(diff) < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (Math.abs(diff) < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(d);
}
