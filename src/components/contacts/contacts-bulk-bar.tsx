"use client";

import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import {
  useArchiveContactMutation,
  useBulkUpdateContactsMutation,
  useRestoreContactMutation,
} from "@/lib/api/contacts.api";
import { OptionMenu } from "@/components/tasks/task-menus";
import type { Contact } from "@/types/api";

const btn =
  "inline-flex h-8 items-center rounded-md px-2.5 text-[13px] text-text-secondary transition-colors hover:bg-surface-elevated hover:text-text-primary disabled:opacity-50";

export function ContactsBulkBar({
  selected,
  onDelete,
  onClear,
}: {
  selected: Contact[];
  onDelete: () => void;
  onClear: () => void;
}) {
  const t = useTranslations("pages.contacts.bulk");
  const { data: users } = useGetUsersQuery();
  const { data: branches } = useGetBranchesQuery();
  const [bulkUpdate, { isLoading }] = useBulkUpdateContactsMutation();
  const [archive] = useArchiveContactMutation();
  const [restore] = useRestoreContactMutation();

  const ids = selected.map((c) => c.id);
  const allArchived = selected.every((c) => c.isArchived);

  const patch = async (body: { ownerId?: string; branchId?: string }) => {
    try {
      await bulkUpdate({ ids, patch: body }).unwrap();
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  const toggleArchive = async () => {
    const run = allArchived ? restore : archive;
    const results = await Promise.allSettled(ids.map((id) => run(id).unwrap()));
    if (results.some((r) => r.status === "rejected")) toast.error(t("failed"));
    onClear();
  };

  return (
    <div className="fixed bottom-6 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center gap-1 rounded-xl border border-border-subtle bg-popover px-3 py-2 shadow-lg">
      <span className="px-2 text-[13px] font-medium text-text-primary">
        {t("selected", { count: selected.length })}
      </span>
      <OptionMenu
        className={btn}
        side="top"
        disabled={isLoading}
        trigger={t("owner")}
        options={(users ?? []).map((u) => ({ value: u.id, label: u.name }))}
        onSelect={(v) => void patch({ ownerId: v })}
      />
      <OptionMenu
        className={btn}
        side="top"
        disabled={isLoading}
        trigger={t("branch")}
        options={(branches ?? []).map((b) => ({ value: b.id, label: b.name }))}
        onSelect={(v) => void patch({ branchId: v })}
      />
      <button type="button" className={btn} onClick={() => void toggleArchive()}>
        {allArchived ? t("restore") : t("archive")}
      </button>
      <button type="button" className={`${btn} text-danger hover:text-danger`} onClick={onDelete}>
        {t("delete")}
      </button>
      <button type="button" className={btn} onClick={onClear}>
        {t("clear")}
      </button>
    </div>
  );
}
