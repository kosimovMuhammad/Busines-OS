"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useGetUsersQuery } from "@/lib/api/users.api";
import {
  useArchiveTaskMutation,
  useBulkDeleteTasksMutation,
  useBulkUpdateTasksMutation,
  useRestoreTaskMutation,
  useUpdateTaskStatusMutation,
} from "@/lib/api/tasks.api";
import { PRIORITIES, STATUSES } from "@/lib/tasks/utils";
import { DuePicker, OptionMenu } from "./task-menus";
import { PriorityLabel } from "./task-ui";
import type { Task } from "@/types/api";
import type { TaskPriority, TaskStatus } from "@/types/enums";

const btn =
  "inline-flex h-8 items-center rounded-md px-2.5 text-[13px] text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary disabled:opacity-50";

export function TasksBulkBar({
  selectedTasks,
  onClear,
}: {
  selectedTasks: Task[];
  onClear: () => void;
}) {
  const t = useTranslations("pages.tasks.bulk");
  const tStatus = useTranslations("enums.taskStatus");
  const tc = useTranslations("pages.tasks.create");
  const { data: users } = useGetUsersQuery();
  const [bulkUpdate, { isLoading: updating }] = useBulkUpdateTasksMutation();
  const [bulkDelete, { isLoading: deleting }] = useBulkDeleteTasksMutation();
  const [updateStatus] = useUpdateTaskStatusMutation();
  const [archive] = useArchiveTaskMutation();
  const [restore] = useRestoreTaskMutation();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const ids = selectedTasks.map((x) => x.id);
  const allArchived = selectedTasks.every((x) => x.isArchived || x.status === "Archived");

  const report = (failed?: number) => {
    if (failed) toast.error(t("failed", { count: failed }));
  };

  const patch = async (body: { priority?: TaskPriority; assignedTo?: string; dueDate?: string }) => {
    try {
      const res = await bulkUpdate({ ids, patch: body }).unwrap();
      report(res.failureCount);
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const setStatus = async (status: TaskStatus) => {
    // The bulk-update patch has no status field - fall back to per-task status updates.
    const results = await Promise.allSettled(ids.map((id) => updateStatus({ id, status }).unwrap()));
    report(results.filter((r) => r.status === "rejected").length);
  };

  const archiveAll = async () => {
    const run = allArchived ? restore : archive;
    const results = await Promise.allSettled(ids.map((id) => run(id).unwrap()));
    report(results.filter((r) => r.status === "rejected").length);
    onClear();
  };

  const remove = async () => {
    try {
      const res = await bulkDelete(ids).unwrap();
      report(res.failureCount);
      setConfirmOpen(false);
      onClear();
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <>
      <div className="fixed bottom-6 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-1 rounded-xl border border-border-subtle bg-popover px-3 py-2 shadow-lg">
        <span className="px-2 text-[13px] font-medium text-text-primary">
          {t("selected", { count: selectedTasks.length })}
        </span>

        <OptionMenu
          className={btn}
          side="top"
          disabled={updating}
          trigger={t("status")}
          options={STATUSES.map((s) => ({ value: s, label: tStatus(s) }))}
          onSelect={(v) => void setStatus(v as TaskStatus)}
        />
        <OptionMenu
          className={btn}
          side="top"
          disabled={updating}
          trigger={t("assignee")}
          options={[
            ...(users ?? []).map((u) => ({ value: u.id, label: u.name })),
          ]}
          onSelect={(v) => void patch({ assignedTo: v })}
        />
        <OptionMenu
          className={btn}
          side="top"
          disabled={updating}
          trigger={t("priority")}
          options={PRIORITIES.map((p) => ({ value: p, label: <PriorityLabel priority={p} /> }))}
          onSelect={(v) => void patch({ priority: v as TaskPriority })}
        />
        <DuePicker
          className={btn}
          value={null}
          onChange={(d) => d && void patch({ dueDate: d.toISOString() })}
          trigger={t("due")}
        />
        <button type="button" className={btn} onClick={() => void archiveAll()}>
          {allArchived ? t("restore") : t("archive")}
        </button>
        <button
          type="button"
          className={`${btn} text-danger hover:text-danger`}
          onClick={() => setConfirmOpen(true)}
        >
          {t("delete")}
        </button>
        <button type="button" className={btn} onClick={onClear}>
          {t("clear")}
        </button>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("deleteTitle")}</DialogTitle>
            <DialogDescription>{t("deleteDescription", { count: ids.length })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" />}>{tc("cancel")}</DialogClose>
            <Button variant="destructive" onClick={() => void remove()} disabled={deleting}>
              {deleting && <Loader2 className="size-4 animate-spin" />}
              {t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
