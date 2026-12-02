"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ArrowDownLeft, ArrowUpRight, Check, Loader2, Plus } from "lucide-react";
import {
  useCreateNoteMutation,
  useGetCommunicationsQuery,
  useGetMessageReportsQuery,
  useResolveMessageReportMutation,
} from "@/lib/api/communications.api";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { intlLocale } from "@/lib/chat/format";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChannelCode } from "@/components/communications/channel-tabs";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { CommChannel } from "@/types/enums";

const CHANNELS: CommChannel[] = ["Whatsapp", "Telegram", "Instagram", "Email", "PhoneCall", "ManualNote"];

function statusStyle(status: string) {
  const s = status.toLowerCase();
  if (s.includes("fail") || s.includes("error")) return "bg-danger-bg text-danger";
  if (s.includes("read") || s.includes("deliver") || s.includes("sent")) return "bg-success-bg text-success";
  return "bg-fill text-text-secondary";
}

/** Design C11: every channel in one timeline, manual notes, and (Owner/Admin) moderation of reports. */
export function CommJournal() {
  const t = useTranslations("pages.journal");
  const locale = intlLocale(useLocale());
  const [tab, setTab] = useState<"all" | "moderation">("all");
  const [channel, setChannel] = useState<CommChannel | "">("");
  const [direction, setDirection] = useState<"" | "INBOUND" | "OUTBOUND">("");
  const [noteOpen, setNoteOpen] = useState(false);
  const { data, isLoading } = useGetCommunicationsQuery(channel ? { channel } : undefined);
  // 403 for everyone but Owner/Admin: then the tab is simply not shown
  const { data: reports, isError: noReports } = useGetMessageReportsQuery({ resolved: false });
  const [resolve, { isLoading: resolving }] = useResolveMessageReportMutation();

  const rows = useMemo(
    () =>
      [...(data ?? [])]
        .filter((c) => !direction || c.direction === direction)
        .sort((a, b) => +new Date(b.timestamp) - +new Date(a.timestamp)),
    [data, direction]
  );
  const when = (iso: string) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const showModeration = !noReports && reports !== undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-4 border-b border-border-subtle" role="tablist">
          {(["all", "moderation"] as const)
            .filter((k) => k === "all" || showModeration)
            .map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={tab === k}
                onClick={() => setTab(k)}
                className={cn(
                  "-mb-px h-9 border-b-2 text-[13px]",
                  tab === k ? "border-accent-primary font-medium text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"
                )}
              >
                {t(`tabs.${k}`)}
                {k === "moderation" && reports && reports.length > 0 && <span className="ml-1 text-text-tertiary tabular-nums">· {reports.length}</span>}
              </button>
            ))}
        </div>
        <Button onClick={() => setNoteOpen(true)}>
          <Plus className="size-3.5" />
          {t("addNote")}
        </Button>
      </div>

      {tab === "all" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={channel || "all"} onValueChange={(v) => setChannel(v === "all" || !v ? "" : (v as CommChannel))}>
              <SelectTrigger className="h-8 w-44" aria-label={t("channel")}>
                <SelectValue>{(v: string) => (v === "all" ? t("allChannels") : t(`channels.${v}`))}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("allChannels")}</SelectItem>
                {CHANNELS.map((c) => (
                  <SelectItem key={c} value={c}>
                    {t(`channels.${c}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={direction || "all"} onValueChange={(v) => setDirection(v === "all" || !v ? "" : (v as "INBOUND" | "OUTBOUND"))}>
              <SelectTrigger className="h-8 w-44" aria-label={t("direction")}>
                <SelectValue>{(v: string) => t(`dir.${v}`)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("dir.all")}</SelectItem>
                <SelectItem value="INBOUND">{t("dir.INBOUND")}</SelectItem>
                <SelectItem value="OUTBOUND">{t("dir.OUTBOUND")}</SelectItem>
              </SelectContent>
            </Select>
            <span className="ml-auto text-[12px] text-text-tertiary tabular-nums">{t("count", { count: rows.length })}</span>
          </div>

          {isLoading ? (
            <Skeleton className="h-72 w-full rounded-[10px]" />
          ) : rows.length === 0 ? (
            <p className="rounded-[10px] border border-border-subtle bg-surface py-14 text-center text-[13px] text-text-tertiary">{t("empty")}</p>
          ) : (
            <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
              <table className="w-full min-w-[760px] text-[13px]">
                <thead className="border-b border-border-subtle bg-fill/50 text-left text-[12px] text-text-secondary">
                  <tr>
                    <th className="h-9 w-14 px-3 font-medium">{t("channel")}</th>
                    <th className="h-9 w-8 px-1" />
                    <th className="h-9 px-3 font-medium">{t("contact")}</th>
                    <th className="h-9 px-3 font-medium">{t("content")}</th>
                    <th className="h-9 px-3 font-medium">{t("time")}</th>
                    <th className="h-9 px-3 font-medium">{t("status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.id} className="border-b border-border-soft last:border-0 hover:bg-fill">
                      <td className="h-10 px-3">
                        <ChannelCode channel={c.channel} />
                      </td>
                      <td className="px-1">
                        {c.direction === "INBOUND" ? (
                          <ArrowDownLeft className="size-3.5 text-text-tertiary" />
                        ) : (
                          <ArrowUpRight className="size-3.5 text-text-tertiary" />
                        )}
                      </td>
                      <td className="max-w-[200px] truncate px-3 font-medium text-text-primary">
                        {c.contactId ? (
                          <Link href={`/contacts/${c.contactId}`} className="hover:underline">
                            {c.contactName ?? t("contactLink")}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="max-w-[420px] truncate px-3 text-text-secondary">{c.content || "—"}</td>
                      <td className="px-3 whitespace-nowrap text-text-secondary tabular-nums">{when(c.timestamp)}</td>
                      <td className="px-3">
                        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", statusStyle(c.status))}>
                          <span className="size-1.5 rounded-full bg-current" />
                          {c.channel === "ManualNote" ? t("note") : t.has(`statuses.${c.status.toLowerCase()}`) ? t(`statuses.${c.status.toLowerCase()}`) : c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : (
        <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
          {(reports ?? []).length === 0 ? (
            <p className="py-14 text-center text-[13px] text-text-tertiary">{t("noReports")}</p>
          ) : (
            <ul>
              {reports!.map((r) => (
                <li key={r.id} className="flex items-start gap-4 border-b border-border-soft px-4 py-3 last:border-0">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-medium text-text-primary">«{r.messagePreview}»</p>
                    <p className="mt-0.5 text-[12px] text-text-secondary">
                      {r.conversationName} · {t("reason")}: {r.reason} · {r.reporterName} · {when(r.createdAt)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={resolving}
                    onClick={async () => {
                      try {
                        await resolve(r.id).unwrap();
                        toast.success(t("resolved"));
                      } catch {
                        // errorToastMiddleware shows it
                      }
                    }}
                  >
                    <Check className="size-3.5" />
                    {t("resolve")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <NoteSheet open={noteOpen} onOpenChange={setNoteOpen} />
    </div>
  );
}

/** Design C11b: a manual note on a contact's timeline. */
function NoteSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("pages.journal");
  const [contactId, setContactId] = useState("");
  const [text, setText] = useState("");
  const { data: contacts } = useGetContactsQuery({ limit: 200 }, { skip: !open });
  const [createNote, { isLoading }] = useCreateNoteMutation();
  const list = contacts?.data ?? [];

  const save = async () => {
    if (!contactId || !text.trim()) return;
    try {
      await createNote({ contactId, content: text.trim() }).unwrap();
      toast.success(t("noteSaved"));
      setText("");
      onOpenChange(false);
    } catch {
      // errorToastMiddleware shows it
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="center" className="flex w-full flex-col gap-0 p-0 sm:max-w-[400px]">
        <div className="border-b border-border-subtle px-5 py-4">
          <SheetTitle className="text-[15px] font-semibold">{t("newNote")}</SheetTitle>
        </div>
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-text-primary">{t("contact")}</span>
            <Select value={contactId || null} onValueChange={(v) => setContactId(v ?? "")}>
              <SelectTrigger className="h-9 w-full">
                <SelectValue placeholder={t("pickContact")}>
                  {(v: string) => {
                    const c = list.find((x) => x.id === v);
                    return c ? [c.firstName, c.lastName].filter(Boolean).join(" ") : t("pickContact");
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {list.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {[c.firstName, c.lastName].filter(Boolean).join(" ")}
                    {c.companyName ? ` · ${c.companyName}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="block space-y-1.5">
            <span className="text-[12px] font-medium text-text-primary">{t("text")}</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={6}
              className="w-full resize-none rounded-md border border-border-strong bg-surface px-3 py-2 text-[13px] text-text-primary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-border-subtle px-5 py-3">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button onClick={save} disabled={isLoading || !contactId || !text.trim()}>
            {isLoading && <Loader2 className="size-3.5 animate-spin" />}
            {t("save")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
