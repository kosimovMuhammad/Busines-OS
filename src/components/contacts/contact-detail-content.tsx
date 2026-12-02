"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  CheckSquare,
  FileText,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Phone,
  Plus,
  Trash2,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useGetContactQuery } from "@/lib/api/contacts.api";
import { useGetDealsQuery } from "@/lib/api/deals.api";
import { useGetInvoicesQuery } from "@/lib/api/invoices.api";
import { useGetFilesQuery } from "@/lib/api/files.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetClientCompanyQuery } from "@/lib/api/clientCompanies.api";
import { MeetingFormSheet } from "@/components/calendar/meeting-form-sheet";
import { useContactActivity } from "@/lib/hooks/useContactActivity";
import { chatHref } from "@/lib/hooks/useOpenChat";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { STAGE_COLOR } from "@/components/deals/deal-stage-visuals";
import { ContactFormSheet } from "./contact-form-sheet";
import { DeleteContactDialog } from "./delete-contact-dialog";
import { ContactTimeline } from "./contact-timeline";
import { ContactAvatar } from "./contact-avatar";
import type { Contact, ContactDetail } from "@/types/api";
import type { DealStage } from "@/types/enums";
import { intlLocale } from "@/lib/chat/format";

type Tab = "timeline" | "deals" | "tasks" | "messages" | "files" | "invoices";

/** One cell of the key-data strip under the header. */
function Stat({
  label,
  value,
  sub,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
}) {
  return (
    <div className="min-w-0 px-4 py-3">
      <p className="text-[12px] text-text-secondary">{label}</p>
      <p className="mt-1 truncate text-[15px] font-semibold text-text-primary tabular-nums">
        {value}
      </p>
      {sub && (
        <p className="mt-0.5 truncate text-[12px] text-text-tertiary">{sub}</p>
      )}
    </div>
  );
}

function DetailRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 py-1.5 text-[12px]">
      <span className="text-text-tertiary">{label}</span>
      <span className="min-w-0 truncate text-text-primary">{children}</span>
    </div>
  );
}

const th = "h-9 px-3 text-left text-[12px] font-medium text-text-secondary";
const td = "h-10 px-3 text-[13px] text-text-primary";

export function ContactDetailContent({ id }: { id: string }) {
  const { data: contact, isLoading } = useGetContactQuery(id);

  if (isLoading || !contact) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-14 w-full rounded-[10px]" />
        <Skeleton className="h-16 w-full rounded-[10px]" />
        <Skeleton className="h-72 w-full rounded-[10px]" />
      </div>
    );
  }
  return <ContactDetailBody contact={contact} />;
}

function ContactDetailBody({ contact }: { contact: ContactDetail }) {
  const t = useTranslations("pages.contacts");
  const tq = useTranslations("pages.contacts.quick");
  const td2 = useTranslations("pages.contacts.detail");
  const locale = useLocale();
  const router = useRouter();
  const lastChat = useContactActivity()(contact.id).chats[0];
  const tStatus = useTranslations("enums.invoiceStatus");
  const { data: fullDeals } = useGetDealsQuery({ contactId: contact.id });
  const { data: invoicesPage } = useGetInvoicesQuery({
    contactId: contact.id,
    limit: 100,
  });
  const { data: files } = useGetFilesQuery({ contactId: contact.id });
  const { data: users } = useGetUsersQuery();
  const { data: company } = useGetClientCompanyQuery(
    contact.clientCompanyId ?? "",
    { skip: !contact.clientCompanyId },
  );
  const [meetingOpen, setMeetingOpen] = useState(false);
  const invoices = invoicesPage?.data ?? [];
  const related = (company?.contacts ?? [])
    .filter((c) => c.id !== contact.id)
    .slice(0, 5);

  const [tab, setTab] = useState<Tab>("timeline");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [deletingContact, setDeletingContact] = useState<Contact | null>(null);
  const [now] = useState(() => Date.now());

  const fullName = [contact.firstName, contact.lastName]
    .filter(Boolean)
    .join(" ");
  const money = (v: number, c: string) =>
    `${new Intl.NumberFormat(intlLocale(locale), { minimumFractionDigits: 2 }).format(v)} ${c}`;
  const fmtDate = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(new Date(iso));
  const fmtShort = (iso: string) =>
    new Intl.DateTimeFormat(intlLocale(locale), {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));

  const openDeals = contact.deals.filter(
    (d) => d.stage !== "Won" && d.stage !== "Lost",
  );
  const openSum = openDeals.reduce((s, d) => s + d.value, 0);
  const currency = contact.deals[0]?.currency ?? "TJS";
  const lastComm = [...contact.communications].sort(
    (a, b) => +new Date(b.timestamp) - +new Date(a.timestamp),
  )[0];
  const channels = Array.from(
    new Set(
      contact.communications
        .map((c) => c.channel)
        .filter((c) => c !== "ManualNote"),
    ),
  ).slice(0, 3);
  const yearAgo = now - 365 * 86_400_000;
  const paid12 = invoices
    .filter((i) => i.status === "Paid" && +new Date(i.issueDate) >= yearAgo)
    .reduce((n, i) => n + i.amount, 0);
  const debt = invoices
    .filter((i) => i.status === "Sent" || i.status === "Overdue")
    .reduce((n, i) => n + i.amount, 0);
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const relative = (iso: string) => {
    const d = new Date(iso);
    const time = new Intl.DateTimeFormat(intlLocale(locale), {
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
    if (sameDay(d, new Date(now))) return `${td2("today")}, ${time}`;
    if (sameDay(d, new Date(now - 86_400_000)))
      return `${td2("yesterday")}, ${time}`;
    return fmtShort(iso);
  };

  const tabs: { key: Tab; count?: number }[] = [
    { key: "timeline" },
    { key: "deals", count: contact.deals.length },
    { key: "tasks", count: contact.tasks.length },
    { key: "messages", count: contact.communications.length },
    { key: "files", count: files?.length ?? 0 },
    { key: "invoices", count: invoices.length },
  ];

  return (
    <div className="space-y-4">
      {/* Header: identity on the left, quick actions on the right */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <ContactAvatar
            id={contact.id}
            firstName={contact.firstName}
            lastName={contact.lastName}
            className="size-12 text-[15px]"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-[22px] leading-7 font-semibold text-text-primary">
                {fullName}
              </h1>
              {contact.tags.slice(0, 3).map((tag, i) => (
                <span
                  key={tag}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    i === 0
                      ? "border border-acc-200 bg-selected text-selected-ink"
                      : "border border-border-subtle bg-fill text-text-secondary",
                  )}
                >
                  {tag}
                </span>
              ))}
            </div>
            <p className="mt-0.5 truncate text-[13px] text-text-secondary">
              {[
                contact.position,
                contact.clientCompanyId && contact.companyName ? (
                  <Link
                    key="co"
                    href={`/companies/${contact.clientCompanyId}`}
                    className="text-accent-text hover:underline"
                  >
                    {contact.companyName}
                  </Link>
                ) : (
                  contact.companyName
                ),
                contact.branchName,
                contact.ownerName
                  ? `${tq("owner").toLowerCase()} ${contact.ownerName}`
                  : null,
              ]
                .filter(Boolean)
                .map((part, i) => (
                  <span key={i}>
                    {i > 0 && " · "}
                    {part}
                  </span>
                ))}
            </p>
          </div>
        </div>

        <div className="page-actions flex shrink-0 items-center gap-1.5">
          <Link
            href={
              lastChat
                ? chatHref(lastChat.channel, lastChat.id)
                : "/communications"
            }
            className={buttonVariants({ variant: "outline" })}
          >
            <MessageCircle className="size-3.5" />
            {tq("write")}
          </Link>
          {contact.phone && (
            <a
              href={`tel:${contact.phone}`}
              aria-label={tq("call")}
              className={buttonVariants({ variant: "outline", size: "icon" })}
            >
              <Phone className="size-3.5" />
            </a>
          )}
          <Link
            href="/tasks?new=1"
            className={buttonVariants({ variant: "outline" })}
          >
            <CheckSquare className="size-3.5" />
            {tq("task")}
          </Link>
          <Link href="/deals?new=1" className={buttonVariants()}>
            <Plus className="size-3.5" />
            {tq("deal")}
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("rowMenu")}
              className="flex size-8 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem onClick={() => setSheetOpen(true)}>
                <Pencil /> {t("edit")}
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setDeletingContact(contact)}
              >
                <Trash2 /> {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Key data strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[10px] border border-border-subtle bg-border-subtle sm:grid-cols-3 xl:grid-cols-5 [&>*]:bg-surface">
        <Stat
          label={tq("phone")}
          value={contact.phone ?? "—"}
          sub={channels.length ? channels.join(", ") : undefined}
        />
        <Stat label={tq("email")} value={contact.email ?? "—"} />
        <Stat
          label={td2("openDealsSum")}
          value={`${openDeals.length} · ${money(openSum, currency)}`}
        />
        <Stat
          label={td2("paid12")}
          value={money(paid12, currency)}
          sub={
            <span className={cn(debt > 0 && "text-danger")}>
              {td2("debt", { value: money(debt, currency) })}
            </span>
          }
        />
        <Stat
          label={td2("lastContact")}
          value={lastComm ? relative(lastComm.timestamp) : td2("never")}
          sub={lastComm ? lastComm.channel : undefined}
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-4 border-b border-border-subtle" role="tablist">
        {tabs.map(({ key, count }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px flex h-9 items-center gap-1 border-b-2 text-[13px] transition-colors",
              tab === key
                ? "border-accent-primary font-medium text-text-primary"
                : "border-transparent text-text-secondary hover:text-text-primary",
            )}
          >
            {td2(`tabs.${key}`)}
            {count !== undefined && (
              <span className="text-[11px] text-text-tertiary tabular-nums">
                {count}
              </span>
            )}
          </button>
        ))}
      </div>

      <div
        className={cn(
          "grid gap-4",
          tab === "timeline" && "xl:grid-cols-[minmax(0,1fr)_320px]",
        )}
      >
        <div className="min-w-0">
          {tab === "timeline" && (
            <ContactTimeline
              contactId={contact.id}
              phone={contact.phone}
              onMeeting={() => setMeetingOpen(true)}
            />
          )}

          {tab === "deals" &&
            ((fullDeals ?? []).length === 0 ? (
              <p className="py-10 text-center text-[13px] text-text-tertiary">
                {tq("noDeals")}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
                <table className="w-full min-w-[720px]">
                  <thead className="border-b border-border-subtle bg-fill/50">
                    <tr>
                      <th className={th}>{td2("dealColumn")}</th>
                      <th className={th}>{td2("stageColumn")}</th>
                      <th className={cn(th, "text-right")}>
                        {td2("amountColumn")}
                      </th>
                      <th className={cn(th, "text-right")}>
                        {td2("probabilityColumn")}
                      </th>
                      <th className={th}>{td2("closeColumn")}</th>
                      <th className={th}>{td2("ownerColumn")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(fullDeals ?? []).map((d) => {
                      const color =
                        d.stageColor ??
                        STAGE_COLOR[d.stage as DealStage] ??
                        "var(--text-tertiary)";
                      return (
                        <tr
                          key={d.id}
                          onClick={() => router.push(`/deals/${d.id}`)}
                          className="cursor-pointer border-b border-border-soft last:border-0 hover:bg-fill"
                        >
                          <td className={cn(td, "font-medium")}>{d.title}</td>
                          <td className={td}>
                            <span
                              className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                              style={{
                                color,
                                background: `color-mix(in srgb, ${color} 14%, transparent)`,
                              }}
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ background: color }}
                              />
                              {d.stageName ?? d.stage}
                            </span>
                          </td>
                          <td className={cn(td, "text-right tabular-nums")}>
                            {money(d.value, d.currency)}
                          </td>
                          <td
                            className={cn(
                              td,
                              "text-right text-text-secondary tabular-nums",
                            )}
                          >
                            {d.probability != null ? `${d.probability} %` : "—"}
                          </td>
                          <td
                            className={cn(
                              td,
                              "text-text-secondary tabular-nums",
                            )}
                          >
                            {d.expectedCloseDate
                              ? fmtDate(d.expectedCloseDate)
                              : "—"}
                          </td>
                          <td className={cn(td, "text-text-secondary")}>
                            {users?.find((u) => u.id === d.ownerId)?.name ??
                              "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ))}

          {tab === "files" &&
            ((files ?? []).length === 0 ? (
              <p className="py-10 text-center text-[13px] text-text-tertiary">
                {td2("noFiles")}
              </p>
            ) : (
              <ul className="divide-y divide-border-soft overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
                {(files ?? []).map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center gap-3 px-3 py-2.5 text-[13px]"
                  >
                    <FileText className="size-4 shrink-0 text-text-tertiary" />
                    <a
                      href={f.downloadUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-w-0 flex-1 truncate text-text-primary hover:underline"
                    >
                      {f.filename}
                    </a>
                    <span className="text-[12px] text-text-tertiary tabular-nums">
                      {Math.max(1, Math.round(f.sizeBytes / 1024))} KB
                    </span>
                    <span className="text-[12px] text-text-tertiary tabular-nums">
                      {fmtDate(f.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            ))}

          {tab === "invoices" &&
            (invoices.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-text-tertiary">
                {td2("noInvoices")}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-[10px] border border-border-subtle bg-surface">
                <table className="w-full min-w-[560px]">
                  <thead className="border-b border-border-subtle bg-fill/50">
                    <tr>
                      <th className={th}>{td2("invoiceColumn")}</th>
                      <th className={cn(th, "text-right")}>
                        {td2("amountColumn")}
                      </th>
                      <th className={th}>{td2("statusColumn")}</th>
                      <th className={th}>{td2("dueColumn")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr
                        key={inv.id}
                        onClick={() => router.push(`/invoices/${inv.id}`)}
                        className="cursor-pointer border-b border-border-soft last:border-0 hover:bg-fill"
                      >
                        <td className={cn(td, "font-medium tabular-nums")}>
                          {inv.invoiceNumber}
                        </td>
                        <td className={cn(td, "text-right tabular-nums")}>
                          {money(inv.amount, inv.currency)}
                        </td>
                        <td className={td}>{tStatus(inv.status)}</td>
                        <td
                          className={cn(td, "text-text-secondary tabular-nums")}
                        >
                          {fmtDate(inv.dueDate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}

          {tab === "tasks" &&
            (contact.tasks.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-text-tertiary">
                {tq("noTasks")}
              </p>
            ) : (
              <ul className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
                {contact.tasks.map((task) => {
                  const done = task.status.toLowerCase() === "done";
                  const overdue =
                    !!task.dueDate &&
                    !done &&
                    new Date(task.dueDate).getTime() < now;
                  return (
                    <li
                      key={task.id}
                      className="flex h-10 items-center gap-3 border-b border-border-soft px-3 last:border-0"
                    >
                      <span
                        className={cn(
                          "size-3.5 shrink-0 rounded-full border",
                          done
                            ? "border-success bg-success"
                            : "border-border-strong",
                        )}
                      />
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-[13px]",
                          done
                            ? "text-text-tertiary line-through"
                            : "text-text-primary",
                        )}
                      >
                        {task.title}
                      </span>
                      {task.dueDate && (
                        <span
                          className={cn(
                            "shrink-0 text-[12px] tabular-nums",
                            overdue ? "text-danger" : "text-text-secondary",
                          )}
                        >
                          {fmtShort(task.dueDate)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ))}

          {tab === "messages" &&
            (contact.communications.length === 0 ? (
              <p className="py-10 text-center text-[13px] text-text-tertiary">
                {tq("noMessages")}
              </p>
            ) : (
              <ul className="divide-y divide-border-soft overflow-hidden rounded-[10px] border border-border-subtle bg-surface">
                {contact.communications.map((c) => (
                  <li key={c.id} className="px-3 py-2.5">
                    <p className="text-[11px] text-text-tertiary">
                      {c.channel} · {fmtShort(c.timestamp)}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[13px] text-text-primary">
                      {c.content}
                    </p>
                  </li>
                ))}
              </ul>
            ))}
        </div>

        {tab === "timeline" && (
          <aside className="space-y-4">
            <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-text-primary">
                  {td2("details")}
                </h3>
                <button
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  aria-label={t("edit")}
                  className="flex size-6 items-center justify-center rounded-md text-text-tertiary hover:bg-fill hover:text-text-primary"
                >
                  <Pencil className="size-3.5" />
                </button>
              </div>
              <DetailRow label={tq("company")}>
                {contact.companyName ?? "—"}
              </DetailRow>
              <DetailRow label={t("form.position")}>
                {contact.position ?? "—"}
              </DetailRow>
              <DetailRow label={tq("branch")}>
                {contact.branchName ?? "—"}
              </DetailRow>
              <DetailRow label={tq("owner")}>
                {contact.ownerName ?? "—"}
              </DetailRow>
              <DetailRow label={tq("created")}>
                {fmtDate(contact.createdAt)}
              </DetailRow>
              <DetailRow label={tq("updated")}>
                {fmtDate(contact.updatedAt)}
              </DetailRow>
            </section>
            {contact.notes && (
              <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
                <h3 className="mb-2 text-[13px] font-semibold text-text-primary">
                  {td2("notes")}
                </h3>
                <p className="text-[12px] whitespace-pre-wrap text-text-secondary">
                  {contact.notes}
                </p>
              </section>
            )}
            {related.length > 0 && (
              <section className="rounded-[10px] border border-border-subtle bg-surface p-4">
                <h3 className="mb-2 text-[13px] font-semibold text-text-primary">
                  {td2("related")}
                </h3>
                <ul className="space-y-1.5">
                  {related.map((r) => (
                    <li key={r.id}>
                      <Link
                        href={`/contacts/${r.id}`}
                        className="flex items-center gap-2 rounded-md py-1 text-[13px] hover:bg-fill"
                      >
                        <ContactAvatar
                          id={r.id}
                          firstName={r.firstName}
                          lastName={r.lastName}
                          className="size-6 text-[9px]"
                        />
                        <span className="min-w-0 flex-1 truncate text-text-primary">
                          {[r.firstName, r.lastName].filter(Boolean).join(" ")}
                        </span>
                        {r.position && (
                          <span className="truncate text-[12px] text-text-tertiary">
                            {r.position}
                          </span>
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>

      <ContactFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        contact={contact}
      />
      <MeetingFormSheet
        open={meetingOpen}
        onOpenChange={setMeetingOpen}
        meeting={null}
        defaultContactId={contact.id}
      />
      <DeleteContactDialog
        contact={deletingContact}
        onOpenChange={(open) => !open && setDeletingContact(null)}
        onDeleted={() => router.push("/contacts")}
      />
    </div>
  );
}
