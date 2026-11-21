"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  CalendarCheck,
  Copy,
  ExternalLink,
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRole } from "@/lib/hooks/useRole";
import {
  useGetBookingPagesQuery,
  useGetBookingsQuery,
  useRemoveBookingPageMutation,
} from "@/lib/api/booking.api";
import type { BookingPage } from "@/types/api";
import { BookingPageSheet } from "./booking-page-sheet";
import { PageHeader } from "@/components/layout/page-header";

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

function BookingsSheet({
  page,
  onClose,
}: {
  page: BookingPage | null;
  onClose: () => void;
}) {
  const t = useTranslations("booking");
  const locale = useLocale();
  const { data, isLoading } = useGetBookingsQuery(page?.id ?? "", {
    skip: !page,
  });
  const when = (v: string) =>
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(v));
  return (
    <Sheet open={!!page} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
        <SheetHeader className="border-b border-border-subtle">
          <SheetTitle>
            {t("bookingsTitle", { name: page?.name ?? "" })}
          </SheetTitle>
          <SheetDescription>{t("bookingsHint")}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto p-4">
          {isLoading ? (
            <Skeleton className="h-24 w-full" />
          ) : !data || data.length === 0 ? (
            <p className="text-sm text-text-secondary">{t("noBookings")}</p>
          ) : (
            <ul className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
              {data.map((b) => (
                <li
                  key={b.meetingId}
                  className={cn(
                    "space-y-0.5 px-3 py-2.5 text-sm",
                    b.status === "Cancelled" && "opacity-50",
                  )}
                >
                  <p className="font-medium text-text-primary first-letter:uppercase">
                    {when(b.startAt)}
                  </p>
                  <p className="text-text-secondary">
                    {b.contactId ? (
                      <Link
                        href={`/contacts/${b.contactId}`}
                        className="hover:underline"
                      >
                        {b.contactName}
                      </Link>
                    ) : (
                      b.contactName
                    )}
                    {b.phone && (
                      <span className="text-text-tertiary"> · {b.phone}</span>
                    )}
                  </p>
                  <p className="text-xs text-text-tertiary">
                    {b.title.split(":")[0]} · {b.staffName}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </SheetContent>
    </Sheet>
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
  const [listFor, setListFor] = useState<BookingPage | null>(null);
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
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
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

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : !pages || pages.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-subtle px-6 py-12 text-center">
          <CalendarCheck className="size-7 text-text-tertiary" />
          <p className="max-w-md text-sm text-text-secondary">{t("empty")}</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {pages.map((p) => (
            <div
              key={p.id}
              className={cn(
                "flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4",
                !p.isActive && "opacity-60",
              )}
            >
              <div className="flex items-start gap-3">
                <span
                  className="mt-0.5 size-3 shrink-0 rounded-full"
                  style={{ backgroundColor: p.color }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text-primary">
                    {p.name}
                  </p>
                  <p className="truncate text-xs text-text-tertiary">
                    {p.services.map((s) => s.name).join(" · ")}
                  </p>
                </div>
                {!p.isActive && (
                  <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-xs text-text-secondary">
                    {t("inactive")}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setListFor(p)}
                className="self-start text-sm text-accent-text hover:underline"
              >
                {t("upcoming", { count: p.upcomingBookings })}
              </button>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setLinksFor(p)}
                >
                  <Copy className="size-3.5" />
                  {t("links")}
                </Button>
                <a
                  href={bookingLinks(origin, locale, p.publicKey).url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-sm text-text-primary hover:bg-surface-elevated"
                >
                  <ExternalLink className="size-3.5" />
                  {t("open")}
                </a>
                {canEdit && (
                  <>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setEditing(p);
                        setSheetOpen(true);
                      }}
                      aria-label={t("edit", { name: p.name })}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleting(p)}
                      aria-label={t("delete", { name: p.name })}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <BookingPageSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        page={editing}
      />
      <BookingsSheet page={listFor} onClose={() => setListFor(null)} />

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
