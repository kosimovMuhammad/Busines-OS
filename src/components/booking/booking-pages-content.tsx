"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarCheck,
  Copy,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRole } from "@/lib/hooks/useRole";
import {
  useGetBookingPagesQuery,
  useGetBookingsQuery,
  useRemoveBookingPageMutation,
  useUpdateBookingPageMutation,
} from "@/lib/api/booking.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useUpdateMeetingStatusMutation } from "@/lib/api/calendar.api";
import { Switch } from "@/components/ui/switch";
import { Initials } from "@/components/finance/finance-ui";
import type { BookingPage } from "@/types/api";
import { BookingPageSheet } from "./booking-page-sheet";
import { PageHeader } from "@/components/layout/page-header";
import { intlLocale } from "@/lib/chat/format";

/** The public link of a booking page and the snippet to paste into a website. */
export function bookingLinks(origin: string, locale: string, key: string) {
  const url = `${origin}/${locale}/b/${key}`;
  const iframe = `<iframe src="${url}" style="width:100%;max-width:560px;height:760px;border:0" title="Booking" loading="lazy"></iframe>`;
  return { url, iframe };
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const t = useTranslations("booking");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  return (
    <div className="min-w-0 space-y-1.5">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      <div className="flex min-w-0 gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface-elevated px-3 py-2 font-mono text-xs whitespace-nowrap text-text-primary">
          {value}
        </code>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={copy}
          aria-label={t("copy", { what: label })}
        >
          <Copy className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

const STATUS_TONE: Record<string, string> = {
  Scheduled: "bg-info-bg text-info",
  Completed: "bg-success-bg text-success",
  Cancelled: "border border-border-subtle text-text-secondary",
};

/** Design D20c: the bookings of one page as table rows (client, page, when, status, cancel). */
function BookingRows({ page, canEdit }: { page: BookingPage; canEdit: boolean }) {
  const t = useTranslations("booking");
  const tStatus = useTranslations("enums.meetingStatus");
  const locale = useLocale();
  const { data } = useGetBookingsQuery(page.id);
  const [setStatus] = useUpdateMeetingStatusMutation();
  const when = (v: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(v));
  return (
    <>
      {(data ?? []).map((bk) => (
        <tr key={bk.meetingId} className="border-b border-border-soft last:border-0">
          <td className="px-4 py-2.5">
            <span className="flex items-center gap-2.5">
              <Initials name={bk.contactName ?? "?"} className="size-7 text-[10px]" />
              <span className="min-w-0">
                {bk.contactId ? (
                  <Link href={`/contacts/${bk.contactId}`} className="block truncate font-medium text-text-primary hover:underline">
                    {bk.contactName}
                  </Link>
                ) : (
                  <span className="block truncate font-medium text-text-primary">{bk.contactName}</span>
                )}
                {bk.phone && <span className="block truncate text-[12px] text-text-tertiary">{bk.phone}</span>}
              </span>
            </span>
          </td>
          <td className="px-4 py-2.5 text-text-secondary">{page.name}</td>
          <td className="px-4 py-2.5 text-text-primary tabular-nums first-letter:uppercase">{when(bk.startAt)}</td>
          <td className="px-4 py-2.5">
            <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium", STATUS_TONE[bk.status] ?? STATUS_TONE.Cancelled)}>
              <span className="size-1.5 rounded-full bg-current" />
              {tStatus.has(bk.status) ? tStatus(bk.status as never) : bk.status}
            </span>
          </td>
          <td className="px-4 py-2.5 text-right">
            {canEdit && bk.status === "Scheduled" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setStatus({ id: bk.meetingId, body: { status: "Cancelled" } })
                    .unwrap()
                    .then(() => toast.success(t("cancelled")))
                    .catch(() => {})
                }
              >
                {t("cancelBooking")}
              </Button>
            )}
          </td>
        </tr>
      ))}
    </>
  );
}

/** Online booking pages: clients pick a free time themselves; each booking lands in someone's calendar. */
export function BookingPagesContent() {
  const t = useTranslations("booking");
  const locale = useLocale();
  const { role } = useRole();
  const canEdit = role === "Owner" || role === "Admin" || role === "Manager";
  const { data: pages, isLoading } = useGetBookingPagesQuery();
  const [remove] = useRemoveBookingPageMutation();
  const [editing, setEditing] = useState<BookingPage | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [linksFor, setLinksFor] = useState<BookingPage | null>(null);
  const [tab, setTab] = useState<"pages" | "bookings">("pages");
  const { data: users } = useGetUsersQuery();
  const [update] = useUpdateBookingPageMutation();
  const totalUpcoming = (pages ?? []).reduce((n, p) => n + p.upcomingBookings, 0);
  const toggleActive = (p: BookingPage, isActive: boolean) => {
    const { name, title, description, location, color, staffUserIds, slotMinutes, minNoticeMinutes, maxDaysAhead, dayStart, dayEnd, createDeal, tag, services } = p;
    update({ id: p.id, body: { name, title, description, location, color, staffUserIds, slotMinutes, minNoticeMinutes, maxDaysAhead, dayStart, dayEnd, createDeal, tag, isActive, services: services.map((x) => ({ id: x.id, name: x.name, durationMinutes: x.durationMinutes, price: x.price })) } })
      .unwrap()
      .catch(() => {});
  };
  const [deleting, setDeleting] = useState<BookingPage | null>(null);
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const doDelete = async () => {
    if (!deleting) return;
    try {
      await remove(deleting.id).unwrap();
      toast.success(t("deleted"));
      setDeleting(null);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        actions={
          <>
            {canEdit && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
              >
                <Plus className="size-3.5" />
                {t("create")}
              </Button>
            )}
          </>
        }
      />

      <div className="flex gap-4 border-b border-border-subtle" role="tablist">
        {(["pages", "bookings"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px border-b-2 pb-2 text-[13px] transition-colors",
              tab === k ? "border-accent-primary font-medium text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"
            )}
          >
            {t(`tabs.${k}`)}
            {k === "bookings" && <span className="ml-1.5 text-text-tertiary tabular-nums">{totalUpcoming}</span>}
          </button>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-[10px]" />
      ) : !pages || pages.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[10px] border border-dashed border-border-subtle px-6 py-12 text-center">
          <CalendarCheck className="size-7 text-text-tertiary" />
          <p className="max-w-md text-sm text-text-secondary">{t("empty")}</p>
        </div>
      ) : tab === "pages" ? (
        <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
          <table className="w-full min-w-[820px] text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle bg-fill/60 text-left text-[12px] text-text-secondary">
                <th className="px-4 py-2 font-normal">{t("col.page")}</th>
                <th className="px-4 py-2 font-normal">{t("col.duration")}</th>
                <th className="px-4 py-2 font-normal">{t("col.staff")}</th>
                <th className="px-4 py-2 font-normal">{t("col.link")}</th>
                <th className="px-4 py-2 text-right font-normal">{t("col.upcoming")}</th>
                <th className="px-4 py-2 font-normal">{t("col.active")}</th>
                <th className="w-20 px-2 py-2" />
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => {
                const link = bookingLinks(origin, locale, p.publicKey).url;
                const minutes = p.services[0]?.durationMinutes ?? p.slotMinutes;
                return (
                  <tr key={p.id} className="border-b border-border-soft last:border-0 hover:bg-fill/50">
                    <td className="max-w-[220px] px-4 py-2.5">
                      <span className="flex items-center gap-2">
                        <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="truncate font-medium text-text-primary">{p.name}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-text-secondary tabular-nums">{t("minutes", { count: minutes })}</td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-text-secondary">
                      {p.staffUserIds.map((id) => users?.find((u) => u.id === id)?.name).filter(Boolean).join(", ") || "—"}
                    </td>
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-1.5">
                        <a href={link} target="_blank" rel="noreferrer" className="max-w-[220px] truncate text-accent-text hover:underline">
                          {link.replace(/^https?:\/\//, "")}
                        </a>
                        <button type="button" onClick={() => setLinksFor(p)} aria-label={t("links")} className="text-text-tertiary hover:text-text-primary">
                          <Copy className="size-3.5" />
                        </button>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button type="button" onClick={() => setTab("bookings")} className="tabular-nums text-text-primary hover:underline" aria-label={t("upcoming", { count: p.upcomingBookings })}>
                        {p.upcomingBookings}
                      </button>
                    </td>
                    <td className="px-4 py-2.5">
                      <Switch checked={p.isActive} disabled={!canEdit} onCheckedChange={(on) => toggleActive(p, on)} aria-label={t("col.active")} />
                    </td>
                    <td className="px-2 py-2.5 text-right whitespace-nowrap">
                      {canEdit && (
                        <>
                          <Button type="button" variant="ghost" size="icon-sm" onClick={() => { setEditing(p); setSheetOpen(true); }} aria-label={t("edit", { name: p.name })}>
                            <Pencil className="size-3.5" />
                          </Button>
                          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setDeleting(p)} aria-label={t("delete", { name: p.name })}>
                            <Trash2 className="size-3.5" />
                          </Button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
          <table className="w-full min-w-[760px] text-[13px]">
            <thead>
              <tr className="border-b border-border-subtle bg-fill/60 text-left text-[12px] text-text-secondary">
                <th className="px-4 py-2 font-normal">{t("col.client")}</th>
                <th className="px-4 py-2 font-normal">{t("col.page")}</th>
                <th className="px-4 py-2 font-normal">{t("col.when")}</th>
                <th className="px-4 py-2 font-normal">{t("col.status")}</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <BookingRows key={p.id} page={p} canEdit={canEdit} />
              ))}
            </tbody>
          </table>
          {totalUpcoming === 0 && <p className="px-4 py-6 text-center text-[13px] text-text-tertiary">{t("noBookings")}</p>}
        </div>
      )}

      <BookingPageSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        page={editing}
      />

      <Dialog open={!!linksFor} onOpenChange={(o) => !o && setLinksFor(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("linksTitle")}</DialogTitle>
            <DialogDescription>{t("linksText")}</DialogDescription>
          </DialogHeader>
          {linksFor && (
            <div className="min-w-0 space-y-4">
              <CopyRow
                label={t("link")}
                value={bookingLinks(origin, locale, linksFor.publicKey).url}
              />
              <CopyRow
                label={t("iframe")}
                value={bookingLinks(origin, locale, linksFor.publicKey).iframe}
              />
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("deleteTitle", { name: deleting?.name ?? "" })}
            </DialogTitle>
            <DialogDescription>{t("deleteText")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
            >
              {t("cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={doDelete}>
              {t("confirmDelete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
