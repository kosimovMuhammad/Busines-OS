"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Building2,
  CalendarClock,
  CalendarPlus,
  Plus,
  Check,
  ExternalLink,
  Handshake,
  Link2,
  ListTodo,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Receipt,
  User as UserIcon,
  UserRound,
  X,
  RefreshCw,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { useGetContactQuery, useUpdateContactMutation } from "@/lib/api/contacts.api";
import { useGetDealsQuery } from "@/lib/api/deals.api";
import { useGetTasksQuery, useUpdateTaskStatusMutation } from "@/lib/api/tasks.api";
import { useGetMeetingsQuery } from "@/lib/api/calendar.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import { resolveDisplayName } from "@/lib/chat/channels";
import { intlLocale } from "@/lib/chat/format";
import type { ConversationDto } from "@/lib/chat/types";
import { cn, formatCurrency } from "@/lib/utils";
import { useGetUsersPresenceQuery, useRefreshConversationProfileMutation } from "@/lib/api/conversations.api";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { STAGE_COLOR } from "@/components/deals/deal-stage-visuals";
import { DealFormSheet } from "@/components/deals/deal-form-sheet";
import { TaskFormSheet } from "@/components/tasks/task-form-sheet";
import { InvoiceFormSheet } from "@/components/invoices/invoice-form-sheet";
import { MeetingFormSheet } from "@/components/calendar/meeting-form-sheet";
import type { Contact } from "@/types/api";
import { ChatAvatar } from "./chat-avatar";
import { LinkContactDialog } from "./link-contact-dialog";

type ContactWithBranch = Contact & { branchId?: string | null };

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-2 text-[10px] font-semibold tracking-wider text-text-tertiary uppercase">
      {children}
    </h3>
  );
}

function InfoRow({ icon: Icon, children }: { icon: typeof Phone; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 text-xs text-text-secondary">
      <Icon className="size-3.5 shrink-0 text-text-tertiary" />
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-border-subtle bg-background px-2.5 py-1.5 text-xs text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

// ---------- Contact card (view + inline edit) ----------

function ContactCard({ conversation, contact }: { conversation: ConversationDto; contact: ContactWithBranch }) {
  const t = useTranslations("chat.details");
  const canMutate = useCanMutate("contacts", "update");
  const canEdit = canMutate;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    position: "",
    companyName: "",
    phone: "",
    email: "",
    tags: "",
  });
  const [updateContact] = useUpdateContactMutation();

  const { data: users } = useGetUsersQuery();
  const { data: branches } = useGetBranchesQuery();
  const owner = users?.find((u) => u.id === contact.ownerId);
  const branch = branches?.find((b) => b.id === contact.branchId);

  const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  const positionLine = [contact.position, contact.companyName].filter(Boolean).join(" · ");

  const startEdit = () => {
    setForm({
      firstName: contact.firstName ?? "",
      lastName: contact.lastName ?? "",
      position: contact.position ?? "",
      companyName: contact.companyName ?? "",
      phone: contact.phone ?? "",
      email: contact.email ?? "",
      tags: (contact.tags ?? []).join(", "),
    });
    setEditing(true);
  };

  const save = async () => {
    if (!form.firstName.trim()) return;
    setSaving(true);
    try {
      await updateContact({
        id: contact.id,
        body: {
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim() || undefined,
          position: form.position.trim() || undefined,
          companyName: form.companyName.trim() || undefined,
          phone: form.phone.trim() || undefined,
          email: form.email.trim() || undefined,
          tags: form.tags
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean),
        },
      }).unwrap();
      setEditing(false);
    } catch {
      /* the global error toast already explains the failure */
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [k]: e.target.value }));
    return (
      <div className="space-y-2" data-testid="contact-edit">
        <div className="grid grid-cols-2 gap-2">
          <input className={inputClass} value={form.firstName} onChange={set("firstName")} placeholder={t("firstName")} />
          <input className={inputClass} value={form.lastName} onChange={set("lastName")} placeholder={t("lastName")} />
        </div>
        <input className={inputClass} value={form.position} onChange={set("position")} placeholder={t("position")} />
        <input className={inputClass} value={form.companyName} onChange={set("companyName")} placeholder={t("company")} />
        <input className={inputClass} value={form.phone} onChange={set("phone")} placeholder={t("phone")} />
        <input className={inputClass} value={form.email} onChange={set("email")} placeholder={t("email")} />
        <input className={inputClass} value={form.tags} onChange={set("tags")} placeholder={t("tagsHint")} />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={save}
            disabled={saving || !form.firstName.trim()}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent-primary py-1.5 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Check className="size-3.5" />
            {t("save")}
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="flex items-center justify-center rounded-lg bg-surface-elevated px-3 text-xs text-text-secondary"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="contact-card">
      <div className="flex items-start gap-3">
        <ChatAvatar name={fullName || contact.firstName} src={conversation.avatarUrl} size={44} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-text-primary">{fullName}</h2>
          {positionLine && <p className="truncate text-xs text-text-secondary">{positionLine}</p>}
        </div>
        {canEdit && (
          <button
            type="button"
            aria-label={t("edit")}
            onClick={startEdit}
            className="flex size-7 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-elevated hover:text-text-primary"
          >
            <Pencil className="size-3.5" />
          </button>
        )}
      </div>

      <div className="mt-3 space-y-1.5">
        {contact.phone && <InfoRow icon={Phone}>{contact.phone}</InfoRow>}
        {contact.email && <InfoRow icon={Mail}>{contact.email}</InfoRow>}
        {contact.companyName && <InfoRow icon={Building2}>{contact.companyName}</InfoRow>}
        {branch && <InfoRow icon={MapPin}>{branch.name}</InfoRow>}
        {owner && (
          <InfoRow icon={UserRound}>
            {t("owner")}: {owner.name}
          </InfoRow>
        )}
      </div>

      {contact.tags?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {contact.tags.map((tag: string) => (
            <span
              key={tag}
              className="rounded-md bg-accent-primary/15 px-2 py-0.5 text-[11px] font-medium text-accent-primary"
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------- Panel ----------

// Assigned agent + live presence (GET /presence/users, kept fresh by the PresenceChanged hub event).
function AssigneeRow({ userId, name }: { userId: string; name: string | null }) {
  const t = useTranslations("chat.details");
  const { data } = useGetUsersPresenceQuery();
  const online = !!data?.find((u) => u.userId === userId)?.isOnline;
  return (
    <section data-testid="assignee-row">
      <SectionTitle>{t("assignee")}</SectionTitle>
      <div className="flex items-center gap-2 text-xs text-text-secondary">
        <span
          data-testid="assignee-presence"
          data-online={online}
          className={cn("size-2 rounded-full", online ? "bg-emerald-500" : "bg-text-tertiary/50")}
        />
        <span className="min-w-0 flex-1 truncate text-text-primary">{name ?? "—"}</span>
        {online && <span className="text-emerald-500">{t("agentPresenceOnline")}</span>}
      </div>
    </section>
  );
}

export function DetailsPanel({
  conversation,
  onClose,
}: {
  conversation: ConversationDto;
  onClose: () => void;
}) {
  const t = useTranslations("chat.details");
  const locale = useLocale();
  const router = useRouter();
  const contactId = conversation.contactId;
  const canMutate = useCanMutate("communications", "update");
  const canCreateDeal = useCanMutate("deals", "create");
  const canCreateTask = useCanMutate("tasks", "create");
  const canUpdateTask = useCanMutate("tasks", "update");
  const canCreateMeeting = useCanMutate("calendar", "create");
  const canInvoice = useCanMutate("invoices", "create");

  const { data: contact, isLoading: contactLoading } = useGetContactQuery(contactId!, { skip: !contactId });
  const { data: deals } = useGetDealsQuery({ contactId: contactId! }, { skip: !contactId });
  const { data: tasks } = useGetTasksQuery({ contactId: contactId! }, { skip: !contactId });
  // Only upcoming meetings: "from" is fixed per mount so the query key stays stable.
  const [fromIso] = useState(() => new Date().toISOString());
  const { data: meetings } = useGetMeetingsQuery({ contactId: contactId!, from: fromIso }, { skip: !contactId });
  const [updateTaskStatus] = useUpdateTaskStatusMutation();
  const [refreshProfile, { isLoading: refreshing }] = useRefreshConversationProfileMutation();

  const [dealOpen, setDealOpen] = useState(false);
  const [taskOpen, setTaskOpen] = useState(false);
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);

  // Every open deal of the contact (a Won/Lost stage closes it; stageType covers custom stages).
  const openDeals = useMemo(
    () =>
      (deals ?? []).filter((d) =>
        d.stageType ? d.stageType === "Open" : d.stage !== "Won" && d.stage !== "Lost"
      ),
    [deals]
  );
  const checklist = useMemo(
    () => (tasks ?? []).filter((x) => x.status !== "Archived").slice(0, 6),
    [tasks]
  );
  const nextMeeting = useMemo(
    () =>
      (meetings ?? [])
        .filter((m) => m.status === "Scheduled" && new Date(m.endAt).getTime() > new Date(fromIso).getTime())
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())[0] ?? null,
    [meetings, fromIso]
  );

  const name = resolveDisplayName(conversation, t("unknownContact"));
  const loc = intlLocale(locale);

  const quickActions = [
    { key: "deal", label: t("quick.deal"), Icon: Handshake, onClick: () => setDealOpen(true), show: canCreateDeal },
    { key: "task", label: t("quick.task"), Icon: ListTodo, onClick: () => setTaskOpen(true), show: canCreateTask },
    { key: "invoice", label: t("quick.invoice"), Icon: Receipt, onClick: () => setInvoiceOpen(true), show: canInvoice },
    { key: "meeting", label: t("quick.meeting"), Icon: CalendarPlus, onClick: () => setMeetingOpen(true), show: canCreateMeeting },
  ].filter((a) => a.show);

  return (
    <aside className="flex h-full min-h-0 w-full flex-col bg-surface" data-testid="details-panel">
      <div className="flex items-center justify-between border-b border-border-subtle px-4 py-3">
        <h2 className="text-sm font-semibold text-text-primary">{t("title")}</h2>
        <span className="flex-1" />
        {(conversation.channel === "Instagram" || conversation.channel === "Telegram") && (
          <button
            type="button"
            aria-label={t("refreshProfile")}
            title={t("refreshProfile")}
            disabled={refreshing}
            onClick={async () => {
              try {
                await refreshProfile(conversation.id).unwrap();
                toast.success(t("profileRefreshed"));
              } catch {
                // errorToastMiddleware shows it
              }
            }}
            className="mr-1 flex size-7 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-elevated hover:text-text-primary disabled:opacity-50"
          >
            <RefreshCw className={cn("size-3.5", refreshing && "animate-spin")} />
          </button>
        )}
        <button
          type="button"
          aria-label={t("close")}
          onClick={onClose}
          className="flex size-7 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-elevated hover:text-text-primary"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {/* Contact */}
        {contactId ? (
          contactLoading || !contact ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="size-11 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-3/5" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          ) : (
            <>
              <ContactCard key={contact.id} conversation={conversation} contact={contact as ContactWithBranch} />
              <Link
                href={`/contacts/${contact.id}`}
                className="flex items-center gap-1.5 text-xs font-medium text-accent-secondary hover:underline"
              >
                <ExternalLink className="size-3.5" />
                {t("openContact")}
              </Link>
            </>
          )
        ) : (
          // Not linked to a CRM contact yet: show the chat's own identity + "Link to contact".
          <div className="space-y-3" data-testid="unlinked-card">
          <div className="flex items-center gap-3">
            <ChatAvatar name={name} src={conversation.avatarUrl} size={44} channel={conversation.channel} />
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-text-primary">{name}</h2>
              {conversation.username && (
                <p className="truncate text-xs text-text-secondary">@{conversation.username.replace(/^@/, "")}</p>
              )}
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-text-tertiary">
                <UserIcon className="size-3" />
                {t("notLinked")}
              </p>
            </div>
          </div>
          {canMutate && (
            <button
              type="button"
              data-testid="link-contact-button"
              onClick={() => setLinkOpen(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent-primary/15 py-2 text-xs font-semibold text-accent-primary hover:bg-accent-primary/25"
            >
              <Link2 className="size-3.5" />
              {t("linkToContact")}
            </button>
          )}
          </div>
        )}

        {conversation.assignedUserId && (
          <AssigneeRow userId={conversation.assignedUserId} name={conversation.assignedUserName} />
        )}

        {contactId && contact && (
          <>
            {/* Open deals */}
            <section>
              <div className="flex items-center justify-between">
                <SectionTitle>{t("openDeals")}</SectionTitle>
                {canCreateDeal && (
                  <button
                    type="button"
                    onClick={() => setDealOpen(true)}
                    className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-medium text-primary hover:bg-surface-elevated"
                    data-testid="create-deal"
                  >
                    <Plus className="size-3.5" />
                    {t("createDeal")}
                  </button>
                )}
              </div>
              {openDeals.length ? (
                <ul className="space-y-2" data-testid="deal-list">
                  {openDeals.map((deal) => {
                    const color = deal.stageColor ?? STAGE_COLOR[deal.stage];
                    return (
                      <li key={deal.id}>
                        <button
                          type="button"
                          onClick={() => router.push(`/deals/${deal.id}`)}
                          className="w-full rounded-xl border border-border-subtle bg-surface-elevated/60 p-3 text-left transition-colors hover:border-border-glow"
                          data-testid="deal-card"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="min-w-0 flex-1 truncate text-sm font-medium text-text-primary">
                              {deal.title}
                            </span>
                            <span
                              className="shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{ color, background: `color-mix(in srgb, ${color} 18%, transparent)` }}
                            >
                              {deal.stageName ?? t(`stage.${deal.stage}`)}
                            </span>
                          </div>
                          <div className="mt-1 text-lg font-semibold text-text-primary">
                            {formatCurrency(deal.value, deal.currency, loc)}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-text-tertiary">{t("noDeals")}</p>
              )}
            </section>

            {/* Tasks */}
            <section>
              <SectionTitle>{t("tasks")}</SectionTitle>
              {checklist.length ? (
                <ul className="space-y-1.5" data-testid="task-list">
                  {checklist.map((task) => {
                    const done = task.status === "Completed";
                    return (
                      <li key={task.id} className="flex items-start gap-2.5">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={done}
                          disabled={!canUpdateTask}
                          onClick={() =>
                            updateTaskStatus({ id: task.id, status: done ? "Todo" : "Completed" })
                          }
                          className={
                            "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border transition-colors " +
                            (done
                              ? "border-accent-primary bg-accent-primary text-white"
                              : "border-text-tertiary hover:border-accent-primary")
                          }
                        >
                          {done && <Check className="size-3" />}
                        </button>
                        <span
                          className={
                            "text-xs leading-4 " +
                            (done ? "text-text-tertiary line-through" : "text-text-primary")
                          }
                        >
                          {task.title}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-xs text-text-tertiary">{t("noTasks")}</p>
              )}
            </section>

            {/* Next meeting */}
            <section>
              <SectionTitle>{t("nextMeeting")}</SectionTitle>
              {nextMeeting ? (
                <div
                  className="flex items-start gap-3 rounded-xl border border-border-subtle bg-surface-elevated/60 p-3"
                  data-testid="meeting-card"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-secondary/15 text-accent-secondary">
                    <CalendarClock className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-text-primary">{nextMeeting.title}</div>
                    <div className="text-xs text-text-secondary">
                      {new Intl.DateTimeFormat(loc, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      }).format(new Date(nextMeeting.startAt))}
                    </div>
                    {nextMeeting.location && (
                      <div className="truncate text-[11px] text-text-tertiary">{nextMeeting.location}</div>
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-text-tertiary">{t("noMeetings")}</p>
              )}
            </section>

            {/* Quick actions */}
            {quickActions.length > 0 && (
              <section>
                <SectionTitle>{t("quick.title")}</SectionTitle>
                <div className="grid grid-cols-2 gap-2" data-testid="quick-actions">
                  {quickActions.map(({ key, label, Icon, onClick }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={onClick}
                      className="flex flex-col items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-elevated/60 px-2 py-3 text-xs font-medium text-text-secondary transition-colors hover:border-border-glow hover:text-text-primary"
                    >
                      <Icon className="size-[18px] text-accent-secondary" />
                      {label}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {contactId && contact && (
        <>
          <DealFormSheet
            open={dealOpen}
            onOpenChange={setDealOpen}
            deal={null}
            contacts={[contact]}
            defaultContactId={contact.id}
          />
          <TaskFormSheet open={taskOpen} onOpenChange={setTaskOpen} task={null} defaultContactId={contact.id} />
          <InvoiceFormSheet
            open={invoiceOpen}
            onOpenChange={setInvoiceOpen}
            invoice={null}
            defaultContactId={contact.id}
          />
          <MeetingFormSheet
            open={meetingOpen}
            onOpenChange={setMeetingOpen}
            meeting={null}
            defaultContactId={contact.id}
          />
        </>
      )}
      {linkOpen && !contactId && (
        <LinkContactDialog key={conversation.id} conversation={conversation} open onOpenChange={setLinkOpen} />
      )}
    </aside>
  );
}
