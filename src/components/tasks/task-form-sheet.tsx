"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Contact, Handshake, Loader2, User } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useGetDealsQuery } from "@/lib/api/deals.api";
import {
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useUpdateTaskStatusMutation,
} from "@/lib/api/tasks.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { PRIORITIES, STATUSES } from "@/lib/tasks/utils";
import { cn } from "@/lib/utils";
import { DuePicker, OptionMenu, type MenuOption } from "./task-menus";
import { PriorityLabel, StatusIcon } from "./task-ui";
import type { Task } from "@/types/api";
import type { TaskPriority, TaskStatus } from "@/types/enums";
import { intlLocale } from "@/lib/chat/format";

const NONE = "__none__";

const chip =
  "inline-flex h-8 max-w-48 items-center gap-1.5 rounded-lg border border-border-subtle bg-surface px-2.5 text-[13px] text-text-primary transition-colors hover:bg-surface-elevated disabled:opacity-60";

export function TaskFormSheet({
  open,
  onOpenChange,
  task,
  defaultContactId,
  defaultDealId,
  defaultDueDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: Task | null;
  defaultContactId?: string;
  defaultDealId?: string;
  defaultDueDate?: Date | null;
}) {
  const t = useTranslations("pages.tasks.create");
  const tStatus = useTranslations("enums.taskStatus");
  const locale = useLocale();
  const isEdit = !!task;

  const { data: users } = useGetUsersQuery();
  const { data: contactsPage } = useGetContactsQuery({ limit: 200 });
  const { data: deals } = useGetDealsQuery();
  const [createTask, { isLoading: isCreating }] = useCreateTaskMutation();
  const [updateTask, { isLoading: isUpdating }] = useUpdateTaskMutation();
  const [updateStatus] = useUpdateTaskStatusMutation();
  const canMutate = useCanMutate("tasks", isEdit ? "update" : "create");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<TaskStatus>("Todo");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [assignedTo, setAssignedTo] = useState("");
  const [due, setDue] = useState<Date | null>(null);
  const [dealId, setDealId] = useState("");
  const [contactId, setContactId] = useState("");
  const [another, setAnother] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- re-seed the draft each time the dialog opens */
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setStatus(task?.status ?? "Todo");
    setPriority(task?.priority ?? "Medium");
    setAssignedTo(task?.assignedTo ?? "");
    setDue(task?.dueDate ? new Date(task.dueDate) : (defaultDueDate ?? null));
    setDealId(task?.dealId ?? defaultDealId ?? "");
    setContactId(task?.contactId ?? defaultContactId ?? "");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, task, defaultContactId, defaultDealId, defaultDueDate]);

  const submitting = isCreating || isUpdating;
  const canSubmit = canMutate && !!title.trim() && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    const body = {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      assignedTo: assignedTo || undefined,
      dueDate: due ? due.toISOString() : undefined,
      dealId: dealId || undefined,
      contactId: contactId || undefined,
    };
    try {
      if (isEdit && task) {
        await updateTask({ id: task.id, body }).unwrap();
        if (status !== task.status) await updateStatus({ id: task.id, status }).unwrap();
      } else {
        await createTask({ ...body, status }).unwrap();
      }
      if (!isEdit && another) {
        setTitle("");
        setDescription("");
        titleRef.current?.focus();
      } else {
        onOpenChange(false);
      }
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const dueFmt = new Intl.DateTimeFormat(intlLocale(locale), {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const userOptions: MenuOption[] = [
    { value: NONE, label: t("none") },
    ...(users ?? []).map((u) => ({ value: u.id, label: u.name })),
  ];
  const dealOptions: MenuOption[] = [
    { value: NONE, label: t("none") },
    ...(deals ?? []).map((d) => ({ value: d.id, label: d.title })),
  ];
  const contactOptions: MenuOption[] = [
    { value: NONE, label: t("none") },
    ...(contactsPage?.data ?? []).map((c) => ({
      value: c.id,
      label: [c.firstName, c.lastName].filter(Boolean).join(" "),
    })),
  ];

  const assigneeName = users?.find((u) => u.id === assignedTo)?.name;
  const dealName = deals?.find((d) => d.id === dealId)?.title;
  const contactName = (() => {
    const c = contactsPage?.data.find((x) => x.id === contactId);
    return c ? [c.firstName, c.lastName].filter(Boolean).join(" ") : undefined;
  })();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 p-0 sm:max-w-xl"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            void submit();
          }
        }}
      >
        <DialogTitle className="sr-only">{isEdit ? t("save") : t("submit")}</DialogTitle>
        <div className="space-y-2 px-5 pt-5">
          <input
            ref={titleRef}
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("titlePlaceholder")}
            className="w-full bg-transparent text-lg font-medium text-text-primary outline-none placeholder:text-text-tertiary"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t("descriptionPlaceholder")}
            rows={2}
            className="w-full resize-none bg-transparent text-sm text-text-secondary outline-none placeholder:text-text-tertiary"
          />
        </div>

        <div className="flex flex-wrap gap-2 px-5 py-4">
          <OptionMenu
            className={chip}
            trigger={
              <>
                <StatusIcon status={status} className="size-3.5" />
                {tStatus(status)}
              </>
            }
            options={STATUSES.map((s) => ({
              value: s,
              label: (
                <span className="flex items-center gap-2">
                  <StatusIcon status={s} className="size-3.5" />
                  {tStatus(s)}
                </span>
              ),
            }))}
            onSelect={(v) => setStatus(v as TaskStatus)}
          />
          <OptionMenu
            className={chip}
            trigger={<PriorityLabel priority={priority} />}
            options={PRIORITIES.map((p) => ({
              value: p,
              label: <PriorityLabel priority={p} />,
            }))}
            onSelect={(v) => setPriority(v as TaskPriority)}
          />
          <OptionMenu
            className={chip}
            trigger={
              <>
                <User className="size-3.5 text-text-tertiary" />
                <span className="truncate">{assigneeName ?? t("assignee")}</span>
              </>
            }
            options={userOptions}
            onSelect={(v) => setAssignedTo(v === NONE ? "" : v)}
          />
          <DuePicker
            value={due}
            onChange={setDue}
            className={cn(chip, due && "border-accent-primary/60")}
            trigger={
              <>
                <CalendarDays className="size-3.5 text-text-tertiary" />
                {due ? dueFmt.format(due) : t("noDue")}
              </>
            }
          />
          <OptionMenu
            className={chip}
            trigger={
              <>
                <Handshake className="size-3.5 text-text-tertiary" />
                <span className="truncate">{dealName ?? t("deal")}</span>
              </>
            }
            options={dealOptions}
            onSelect={(v) => setDealId(v === NONE ? "" : v)}
          />
          <OptionMenu
            className={chip}
            trigger={
              <>
                <Contact className="size-3.5 text-text-tertiary" />
                <span className="truncate">{contactName ?? t("contact")}</span>
              </>
            }
            options={contactOptions}
            onSelect={(v) => setContactId(v === NONE ? "" : v)}
          />
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-5 py-3">
          {isEdit ? (
            <span />
          ) : (
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-text-secondary">
              <Checkbox checked={another} onCheckedChange={(c) => setAnother(c === true)} />
              {t("createAnother")}
            </label>
          )}
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-text-tertiary sm:inline">{t("hint")}</span>
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="button" size="sm" disabled={!canSubmit} onClick={() => void submit()}>
              {submitting && <Loader2 className="size-3.5 animate-spin" />}
              {isEdit ? t("save") : t("submit")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
