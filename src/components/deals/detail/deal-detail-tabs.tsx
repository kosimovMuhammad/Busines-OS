"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CalendarDays,
  CircleCheck,
  FileText,
  History,
  Loader2,
  MessagesSquare,
  Plus,
  Receipt,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { dealsApi, useGetDealStageHistoryQuery, useGetDealTimelineQuery } from "@/lib/api/deals.api";
import { useAppDispatch } from "@/store/hooks";
import { useCreateNoteMutation } from "@/lib/api/communications.api";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { useGetTasksQuery } from "@/lib/api/tasks.api";
import { useGetInvoicesQuery } from "@/lib/api/invoices.api";
import { useGetFilesQuery } from "@/lib/api/files.api";
import { useGetMeetingsQuery } from "@/lib/api/calendar.api";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { InvoiceFormSheet } from "@/components/invoices/invoice-form-sheet";
import { formatCurrency } from "@/lib/utils";
import type { Deal } from "@/types/api";
import { useDealActivityText } from "./use-deal-activity-text";
import { intlLocale } from "@/lib/chat/format";

const card = "rounded-[10px] border border-border-subtle bg-surface p-5";

function useDateFormatter(style: "short" | "long" = "short") {
  const locale = useLocale();
  return useMemo(
    () =>
      new Intl.DateTimeFormat(intlLocale(locale), {
        dateStyle: "medium",
        ...(style === "long" ? { timeStyle: "short" } : {}),
      }),
    [locale, style]
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-9 w-full" />
      <Skeleton className="h-9 w-full" />
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 text-sm">
      {children}
    </li>
  );
}

// ---- Activity: stage history + timeline + notes ----

type FeedItem = { key: string; at: string; text: string; sub?: string };

export function ActivityTab({ deal, canMutate }: { deal: Deal; canMutate: boolean }) {
  const t = useTranslations("pages.deals.detail.activity");
  const fmt = useDateFormatter("long");
  const { data: history, isLoading: historyLoading } = useGetDealStageHistoryQuery(deal.id);
  const { data: timeline, isLoading: timelineLoading } = useGetDealTimelineQuery(deal.id);
  const [createNote, { isLoading: isSaving }] = useCreateNoteMutation();
  const [note, setNote] = useState("");
  const dispatch = useAppDispatch();
  const describe = useDealActivityText(deal.currency);

  const items = useMemo<FeedItem[]>(() => {
    const fromHistory = (history ?? []).map((h) => ({
      key: `h-${h.id}`,
      at: h.changedAt,
      text: h.fromStageName
        ? t("stageMoved", { from: h.fromStageName, to: h.toStageName })
        : t("stageStarted", { to: h.toStageName }),
      sub: [h.lostReason ? t("reason", { reason: h.lostReason }) : null, h.changedByName]
        .filter(Boolean)
        .join(" · "),
    }));
    // entries that only touched bookkeeping fields (UpdatedAt, RowVersion) say nothing and are dropped
    const fromTimeline = (timeline ?? []).flatMap((e, i) => {
      const text = describe(e);
      return text ? [{ key: `t-${e.timestamp}-${i}`, at: e.timestamp, text, sub: e.userName ?? undefined }] : [];
    });
    return [...fromHistory, ...fromTimeline].sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
    );
  }, [history, timeline, t, describe]);

  const addNote = async () => {
    const content = note.trim();
    if (!content) return;
    try {
      // Notes live on the contact (there is no deal-level note); the deal timeline includes them.
      await createNote({ contactId: deal.contactId, content }).unwrap();
      setNote("");
      dispatch(dealsApi.util.invalidateTags([{ type: "Deals", id: `TIMELINE_${deal.id}` }]));
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <div className={card}>
      {canMutate && (
        <div className="mb-5 flex gap-2">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t("notePlaceholder")}
            aria-label={t("notePlaceholder")}
            className="min-h-16 flex-1 resize-none rounded-md border border-border-strong bg-surface px-3 py-2 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none"
          />
          <Button type="button" className="self-end" onClick={addNote} disabled={isSaving || !note.trim()}>
            {isSaving && <Loader2 className="size-4 animate-spin" />}
            {t("addNote")}
          </Button>
        </div>
      )}

      {historyLoading || timelineLoading ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <EmptyState icon={History} title={t("empty")} />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.key} className="flex gap-3">
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-text-tertiary" aria-hidden />
              <div className="min-w-0">
                <p className="text-sm text-text-primary first-letter:uppercase">{item.text}</p>
                <p className="text-xs text-text-tertiary">
                  {[fmt.format(new Date(item.at)), item.sub].filter(Boolean).join(" · ")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---- Conversations of the deal's contact ----

export function ConversationsTab({ deal }: { deal: Deal }) {
  const t = useTranslations("pages.deals.detail.conversations");
  const fmt = useDateFormatter("long");
  const { data, isLoading } = useGetConversationsQuery({ contactId: deal.contactId, limit: 100 });
  const items = data?.items ?? [];

  return (
    <div className={card}>
      {isLoading ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <EmptyState icon={MessagesSquare} title={t("empty")} />
      ) : (
        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id}>
              <Link
                href={`/communications?c=${c.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-background px-3.5 py-2.5 text-sm hover:bg-surface-elevated"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium text-text-primary">
                    {c.displayName} <span className="text-text-tertiary">· {c.channel}</span>
                  </span>
                  <span className="block truncate text-text-secondary">{c.lastMessagePreview ?? ""}</span>
                </span>
                {c.lastMessageAt && (
                  <span className="shrink-0 text-xs text-text-tertiary">{fmt.format(new Date(c.lastMessageAt))}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---- Tasks ----

export function TasksTab({ deal, canMutate }: { deal: Deal; canMutate: boolean }) {
  const t = useTranslations("pages.deals.detail.tasks");
  const tStatus = useTranslations("enums.taskStatus");
  const fmt = useDateFormatter();
  const { data, isLoading } = useGetTasksQuery({ dealId: deal.id });
  const [open, setOpen] = useState(false);

  return (
    <div className={card}>
      {canMutate && (
        <div className="mb-4 flex justify-end">
          <Button type="button" size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            {t("add")}
          </Button>
        </div>
      )}
      {isLoading ? (
        <ListSkeleton />
      ) : !data?.length ? (
        <EmptyState icon={CircleCheck} title={t("empty")} />
      ) : (
        <ul className="space-y-2">
          {data.map((task) => (
            <Row key={task.id}>
              <span className="min-w-0 truncate text-text-primary">{task.title}</span>
              <span className="shrink-0 text-xs text-text-tertiary">
                {tStatus(task.status)}
                {task.dueDate ? ` · ${fmt.format(new Date(task.dueDate))}` : ""}
              </span>
            </Row>
          ))}
        </ul>
      )}
      <TaskFormSheet
        open={open}
        onOpenChange={setOpen}
        task={null}
        defaultContactId={deal.contactId}
        defaultDealId={deal.id}
      />
    </div>
  );
}

// ---- Invoices ----

export function InvoicesTab({ deal, canMutate }: { deal: Deal; canMutate: boolean }) {
  const t = useTranslations("pages.deals.detail.invoices");
  const tStatus = useTranslations("enums.invoiceStatus");
  const locale = useLocale();
  const { data, isLoading } = useGetInvoicesQuery({ dealId: deal.id });
  const [open, setOpen] = useState(false);
  const invoices = data?.data ?? [];

  return (
    <div className={card}>
      {canMutate && (
        <div className="mb-4 flex justify-end">
          <Button type="button" size="sm" onClick={() => setOpen(true)}>
            <Plus className="size-4" />
            {t("add")}
          </Button>
        </div>
      )}
      {isLoading ? (
        <ListSkeleton />
      ) : invoices.length === 0 ? (
        <EmptyState icon={Receipt} title={t("empty")} />
      ) : (
        <ul className="space-y-2">
          {invoices.map((inv) => (
            <Row key={inv.id}>
              <span className="min-w-0 truncate text-text-primary">{inv.invoiceNumber}</span>
              <span className="shrink-0 text-xs text-text-secondary">
                {formatCurrency(inv.amount, inv.currency, locale)} · {tStatus(inv.status)}
              </span>
            </Row>
          ))}
        </ul>
      )}
      <InvoiceFormSheet
        open={open}
        onOpenChange={setOpen}
        invoice={null}
        defaultContactId={deal.contactId}
        defaultDealId={deal.id}
      />
    </div>
  );
}

// ---- Files ----

export function FilesTab({ deal }: { deal: Deal }) {
  const t = useTranslations("pages.deals.detail.files");
  const { data, isLoading } = useGetFilesQuery({ dealId: deal.id });

  return (
    <div className={card}>
      {isLoading ? (
        <ListSkeleton />
      ) : !data?.length ? (
        <EmptyState icon={FileText} title={t("empty")} />
      ) : (
        <ul className="space-y-2">
          {data.map((f) => (
            <Row key={f.id}>
              <a
                href={f.downloadUrl}
                target="_blank"
                rel="noreferrer"
                className="min-w-0 truncate text-primary hover:underline"
              >
                {f.filename}
              </a>
              <span className="shrink-0 text-xs text-text-tertiary">{Math.max(1, Math.round(f.sizeBytes / 1024))} KB</span>
            </Row>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---- Meetings ----

export function MeetingsTab({ deal }: { deal: Deal }) {
  const t = useTranslations("pages.deals.detail.meetings");
  const tStatus = useTranslations("enums.meetingStatus");
  const fmt = useDateFormatter("long");
  const { data, isLoading } = useGetMeetingsQuery({ dealId: deal.id });

  return (
    <div className={card}>
      {isLoading ? (
        <ListSkeleton />
      ) : !data?.length ? (
        <EmptyState icon={CalendarDays} title={t("empty")} />
      ) : (
        <ul className="space-y-2">
          {data.map((m) => (
            <Row key={m.id}>
              <span className="min-w-0 truncate text-text-primary">{m.title}</span>
              <span className="shrink-0 text-xs text-text-tertiary">
                {fmt.format(new Date(m.startAt))} · {tStatus(m.status)}
              </span>
            </Row>
          ))}
        </ul>
      )}
    </div>
  );
}
