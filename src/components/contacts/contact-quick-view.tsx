"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CheckSquare, ExternalLink, Handshake, MessageCircle, Phone, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetContactQuery } from "@/lib/api/contacts.api";
import { useContactActivity } from "@/lib/hooks/useContactActivity";
import { chatHref } from "@/lib/hooks/useOpenChat";
import { ContactAvatar } from "./contact-avatar";
import type { ContactDetail } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2 text-sm">
      <span className="text-text-tertiary">{label}</span>
      <span className="min-w-0 truncate text-right text-text-primary">{children}</span>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h3 className="mb-2 text-xs font-medium text-text-secondary">{children}</h3>;
}

export function ContactQuickViewSkeleton() {
  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 p-5">
        <Skeleton className="size-12 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
      <div className="flex gap-2 px-5 pb-5">
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-28" />
        <Skeleton className="h-9 w-24" />
      </div>
      <div className="space-y-4 border-t border-border-subtle p-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="flex justify-between">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className="h-3.5 w-36" />
          </div>
        ))}
      </div>
      <div className="space-y-3 border-t border-border-subtle p-5">
        <Skeleton className="h-3.5 w-32" />
        <Skeleton className="h-16 w-full rounded-lg" />
        <Skeleton className="h-16 w-full rounded-lg" />
      </div>
      <div className="space-y-3 border-t border-border-subtle p-5">
        <Skeleton className="h-3.5 w-24" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

function QuickViewBody({ contact }: { contact: ContactDetail }) {
  const t = useTranslations("pages.contacts.quick");
  // "Write" opens the latest chat with this contact in the inbox
  const lastChat = useContactActivity()(contact.id).chats[0];
  const [now] = useState(() => Date.now());
  const locale = useLocale();
  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" }).format(
      new Date(iso)
    );
  const fmtShort = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  const fmtMoney = (value: number, currency: string) =>
    `${new Intl.NumberFormat(intlLocale(locale)).format(value)} ${currency}`;

  const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  const subtitle = [contact.position, contact.companyName].filter(Boolean).join(", ");
  const actionClass =
    "inline-flex h-9 items-center gap-2 rounded-lg border border-border-subtle bg-surface px-3 text-sm text-text-primary transition-colors hover:bg-surface-elevated";

  return (
    <div className="flex flex-col">
      <div className="flex items-start gap-3 p-5 pr-24">
        <ContactAvatar
          id={contact.id}
          firstName={contact.firstName}
          lastName={contact.lastName}
          className="size-12 text-sm"
        />
        <div className="min-w-0">
          <SheetTitle className="truncate text-base font-semibold text-text-primary">
            {fullName}
          </SheetTitle>
          {subtitle && <p className="truncate text-sm text-text-secondary">{subtitle}</p>}
          {contact.branchName && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-text-tertiary">
              <span className="size-1.5 rounded-full bg-accent-primary" />
              {contact.branchName}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 px-5 pb-5">
        <Link
          href={lastChat ? chatHref(lastChat.channel, lastChat.id) : "/communications"}
          className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent-primary px-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
        >
          <MessageCircle className="size-4" />
          {t("write")}
        </Link>
        {contact.phone ? (
          <a href={`tel:${contact.phone}`} className={actionClass}>
            <Phone className="size-4" />
            {t("call")}
          </a>
        ) : (
          <span className={`${actionClass} pointer-events-none opacity-50`}>
            <Phone className="size-4" />
            {t("call")}
          </span>
        )}
        <Link href="/deals" className={actionClass}>
          <Handshake className="size-4" />
          {t("deal")}
        </Link>
        <Link href="/tasks" className={actionClass}>
          <CheckSquare className="size-4" />
          {t("task")}
        </Link>
      </div>

      <div className="divide-y divide-border-subtle border-t border-border-subtle px-5 py-2">
        <Row label={t("phone")}>{contact.phone ?? "—"}</Row>
        <Row label={t("email")}>{contact.email ?? "—"}</Row>
        <Row label={t("company")}>
          {contact.clientCompanyId && contact.companyName ? (
            <Link href={`/companies/${contact.clientCompanyId}`} className="text-accent-text hover:underline">
              {contact.companyName}
            </Link>
          ) : (
            (contact.companyName ?? "—")
          )}
        </Row>
        <Row label={t("branch")}>{contact.branchName ?? "—"}</Row>
        <Row label={t("owner")}>{contact.ownerName ?? "—"}</Row>
        <Row label={t("tags")}>
          {contact.tags.length ? (
            <span className="inline-flex flex-wrap justify-end gap-1">
              {contact.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-xs text-text-secondary"
                >
                  {tag}
                </span>
              ))}
            </span>
          ) : (
            "—"
          )}
        </Row>
        <Row label={t("created")}>{fmtDate(contact.createdAt)}</Row>
        <Row label={t("updated")}>{fmtDate(contact.updatedAt)}</Row>
      </div>

      <div className="border-t border-border-subtle p-5">
        <SectionTitle>
          {t("openDeals")} ({contact.deals.length})
        </SectionTitle>
        {contact.deals.length === 0 ? (
          <p className="text-sm text-text-tertiary">{t("noDeals")}</p>
        ) : (
          <div className="space-y-2">
            {contact.deals.map((deal) => (
              <div
                key={deal.id}
                className="flex items-center justify-between gap-3 rounded-lg border border-border-subtle bg-surface p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm text-text-primary">{deal.title}</p>
                  <p className="text-xs text-text-tertiary">{deal.stage}</p>
                </div>
                <span className="shrink-0 text-sm text-text-primary tabular-nums">
                  {fmtMoney(deal.value, deal.currency)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-border-subtle p-5">
        <SectionTitle>
          {t("tasks")} ({contact.tasks.length})
        </SectionTitle>
        {contact.tasks.length === 0 ? (
          <p className="text-sm text-text-tertiary">{t("noTasks")}</p>
        ) : (
          <ul className="space-y-3">
            {contact.tasks.map((task) => {
              const overdue =
                !!task.dueDate &&
                task.status !== "done" &&
                new Date(task.dueDate).getTime() < now;
              return (
                <li key={task.id} className="text-sm">
                  <p className="text-text-primary">{task.title}</p>
                  {task.dueDate && (
                    <p className={overdue ? "text-xs text-danger" : "text-xs text-text-tertiary"}>
                      {fmtShort(task.dueDate)}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-t border-border-subtle p-5">
        <SectionTitle>{t("recentMessages")}</SectionTitle>
        {contact.communications.length === 0 ? (
          <p className="text-sm text-text-tertiary">{t("noMessages")}</p>
        ) : (
          <ul className="space-y-3">
            {contact.communications.slice(0, 5).map((c) => (
              <li key={c.id} className="text-sm">
                <p className="text-xs text-text-tertiary">
                  {c.channel} · {fmtShort(c.timestamp)}
                </p>
                <p className="line-clamp-2 text-text-primary">{c.content}</p>
                {c.aiSummary && (
                  <p className="mt-0.5 line-clamp-2 text-xs text-text-tertiary italic">
                    {c.aiSummary}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function ContactQuickView({
  contactId,
  onClose,
}: {
  contactId: string | null;
  onClose: () => void;
}) {
  const t = useTranslations("pages.contacts.quick");
  const { data, isFetching, isError } = useGetContactQuery(contactId ?? "", {
    skip: !contactId,
  });
  const contact = data && data.id === contactId ? data : undefined;

  return (
    <Sheet open={!!contactId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent showCloseButton={false} className="w-full overflow-y-auto sm:max-w-md">
        <div className="absolute top-4 right-4 z-10 flex items-center gap-1">
          {contactId && (
            <Link
              href={`/contacts/${contactId}`}
              className="flex size-8 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-elevated hover:text-text-primary"
              aria-label={t("openFull")}
            >
              <ExternalLink className="size-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-md text-text-tertiary transition-colors hover:bg-surface-elevated hover:text-text-primary"
            aria-label={t("close")}
          >
            <X className="size-4" />
          </button>
        </div>
        {contact ? (
          <QuickViewBody contact={contact} />
        ) : isError && !isFetching ? (
          <p className="p-5 text-sm text-text-tertiary">{t("notFound")}</p>
        ) : (
          <>
            <SheetTitle className="sr-only">{t("openFull")}</SheetTitle>
            <ContactQuickViewSkeleton />
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
