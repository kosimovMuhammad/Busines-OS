"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  Handshake,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  SquarePen,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import { useGetContactTimelineQuery } from "@/lib/api/contacts.api";
import { useCreateNoteMutation } from "@/lib/api/communications.api";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { intlLocale } from "@/lib/chat/format";
import type { TimelineEvent } from "@/types/api";
import { describeChanges } from "@/lib/activity/changes";

/** "Whatsapp Inbound" → ["Whatsapp", "Inbound"] */
function splitAction(action: string) {
  const [channel = "", direction = ""] = action.split(" ");
  return { channel, direction };
}

const CHANNEL_ICON: Record<string, LucideIcon> = {
  Whatsapp: MessageCircle,
  Telegram: MessageCircle,
  Instagram: MessageCircle,
  Email: Mail,
  PhoneCall: Phone,
  ManualNote: StickyNote,
};

const ENTITY_ICON: Record<string, LucideIcon> = {
  Deal: Handshake,
  Invoice: FileText,
};

/** The day heading: today, yesterday or the date. */
function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

/**
 * Design D14a: a note box on top, then everything that happened with the client grouped by day —
 * messages, calls, notes and changes — with the time on the right.
 */
export function ContactTimeline({
  contactId,
  phone,
  onMeeting,
}: {
  contactId: string;
  /** "Call" dials this number */
  phone?: string | null;
  /** "Meeting" opens the meeting dialog for this contact */
  onMeeting?: () => void;
}) {
  const t = useTranslations("pages.contacts.timeline");
  const tStage = useTranslations("enums.dealStage");
  const locale = useLocale();
  const { data, isLoading } = useGetContactTimelineQuery(contactId, { skip: !contactId });
  const [createNote, { isLoading: isSubmitting }] = useCreateNoteMutation();
  const [note, setNote] = useState("");
  const [now] = useState(() => Date.now());

  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: "2-digit", minute: "2-digit" });
  const longDay = new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" });
  const today = dayKey(new Date(now).toISOString());
  const yesterday = dayKey(new Date(now - 86_400_000).toISOString());
  const dayLabel = (iso: string) => {
    const k = dayKey(iso);
    return k === today ? t("today") : k === yesterday ? t("yesterday") : longDay.format(new Date(iso));
  };

  const items = [...(data ?? [])].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const groups: { label: string; items: TimelineEvent[] }[] = [];
  for (const item of items) {
    const label = dayLabel(item.timestamp);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }

  const describe = (item: TimelineEvent): { icon: LucideIcon; title: string; body: string | null; tone?: "in" | "out" } => {
    if (item.source === "Communication") {
      const { channel, direction } = splitAction(item.action);
      const name = t.has(`channel.${channel}`) ? t(`channel.${channel}`) : channel;
      if (channel === "ManualNote") return { icon: StickyNote, title: t("note"), body: item.description };
      return {
        icon: CHANNEL_ICON[channel] ?? MessageCircle,
        title: direction === "Outbound" ? t("outbound", { channel: name }) : t("inbound", { channel: name }),
        body: item.description,
        tone: direction === "Outbound" ? "out" : "in",
      };
    }
    const entity = t.has(`entity.${item.entityType}`) ? t(`entity.${item.entityType}`) : item.entityType;
    const action = t.has(`action.${item.action}`) ? t(`action.${item.action}`) : item.action;
    const what = describeChanges(item.description, 2, {
      field: (k) => (t.has(`field.${k}`) ? t(`field.${k}`) : k),
      stage: (st) => (tStage.has(st) ? tStage(st as never) : st),
    });
    return {
      icon: ENTITY_ICON[item.entityType] ?? SquarePen,
      title: `${entity} · ${action}`,
      body: [what, item.userName].filter(Boolean).join(" · ") || null,
    };
  };

  const handleAddNote = async () => {
    if (!note.trim()) return;
    try {
      await createNote({ contactId, content: note.trim() }).unwrap();
      setNote("");
    } catch {
      // errorToastMiddleware already surfaces this via a toast
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[10px] border border-border-subtle bg-surface p-3">
        <div className="mb-2 flex w-fit rounded-md bg-fill p-0.5" role="tablist" aria-label={t("title")}>
          <span role="tab" aria-selected className="h-6 rounded-[5px] bg-surface px-2.5 text-[12px] leading-6 font-medium text-text-primary shadow-sm">
            {t("note")}
          </span>
          {phone && (
            <a role="tab" aria-selected={false} href={`tel:${phone}`} className="h-6 rounded-[5px] px-2.5 text-[12px] leading-6 text-text-secondary hover:text-text-primary">
              {t("call")}
            </a>
          )}
          {onMeeting && (
            <button type="button" role="tab" aria-selected={false} onClick={onMeeting} className="h-6 rounded-[5px] px-2.5 text-[12px] text-text-secondary hover:text-text-primary">
              {t("meeting")}
            </button>
          )}
        </div>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void handleAddNote();
          }}
          placeholder={t("notePlaceholder")}
          aria-label={t("title")}
          className="min-h-10 w-full resize-none rounded-md border border-border-strong bg-surface px-3 py-2 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none"
        />
        {note.trim() && (
          <div className="mt-2 flex justify-end">
            <Button type="button" size="sm" onClick={handleAddNote} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
              {t("addNote")}
            </Button>
          </div>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon={MessageCircle} title={t("empty")} />
      ) : (
        groups.map((group) => (
          <section key={group.label}>
            <h4 className="mb-2 text-[12px] font-medium text-text-secondary first-letter:uppercase">{group.label}</h4>
            <ul className="space-y-1">
              {group.items.map((item, index) => {
                const d = describe(item);
                const Icon = d.icon;
                const Arrow = d.tone === "out" ? ArrowUpRight : ArrowDownLeft;
                return (
                  <li key={`${item.entityId}-${item.timestamp}-${index}`} className="flex items-start gap-3 rounded-md px-1 py-2">
                    <span className="relative flex size-7 shrink-0 items-center justify-center rounded-md bg-fill text-text-secondary">
                      <Icon className="size-3.5" />
                      {d.tone && (
                        <Arrow
                          className={cn(
                            "absolute -right-1 -bottom-1 size-3 rounded-full bg-surface",
                            d.tone === "out" ? "text-accent-text" : "text-success"
                          )}
                        />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] text-text-primary">{d.title}</p>
                      {d.body && <p className="mt-0.5 line-clamp-3 text-[12px] whitespace-pre-wrap text-text-secondary">{d.body}</p>}
                    </div>
                    <span className="shrink-0 pt-0.5 text-[12px] text-text-tertiary tabular-nums">{time.format(new Date(item.timestamp))}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
