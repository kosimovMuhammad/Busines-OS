"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Archive, MoreHorizontal, Pencil, Trash2, Undo2, User as UserIcon } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCan } from "@/lib/hooks/usePermissions";
import { ContactChatLinks } from "./contact-chat-links";
import { useContactActivity } from "@/lib/hooks/useContactActivity";
import { intlLocale } from "@/lib/chat/format";
import { cn } from "@/lib/utils";
import { ContactAvatar } from "./contact-avatar";
import type { Contact } from "@/types/api";
import { useContactViewPrefs } from "./contacts-view-options";

export type SortDir = "asc" | "desc";

export type ContactColumns = {
  phone: boolean;
  email: boolean;
  company: boolean;
  branch: boolean;
  owner: boolean;
  tags: boolean;
  deals: boolean;
  activity: boolean;
};

export const DEFAULT_CONTACT_COLUMNS: ContactColumns = {
  phone: true,
  // design D1: the company sits under the name and email is one click away, so both start hidden
  email: false,
  company: false,
  branch: true,
  owner: true,
  tags: true,
  deals: true,
  activity: true,
};

const COL_WIDTH: Record<keyof ContactColumns, string> = {
  phone: "9.5rem",
  email: "minmax(0,1.2fr)",
  company: "minmax(0,1fr)",
  branch: "minmax(6rem,0.8fr)",
  owner: "minmax(8rem,1fr)",
  tags: "minmax(9rem,1.2fr)",
  deals: "8.5rem",
  activity: "8.5rem",
};

export function contactGridTemplate(cols: ContactColumns) {
  const rest = (Object.keys(COL_WIDTH) as (keyof ContactColumns)[]).filter((k) => cols[k]).map((k) => COL_WIDTH[k]);
  return ["1.5rem", "minmax(14rem,1.7fr)", ...rest, "2.5rem"].join(" ");
}

// Phones show the name only; from lg the column template (--cols) applies.
const ROW_GRID =
  "grid grid-cols-[1.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-3 lg:[grid-template-columns:var(--cols)]";

// Nexus OS: initials on a neutral chip, the same for everyone
const OWNER_TINTS = ["border border-border-subtle bg-fill text-text-secondary"];

const ownerTint = (name: string) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return OWNER_TINTS[h % OWNER_TINTS.length];
};

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => Array.from(w)[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

const shortName = (name: string) => {
  const [first, last] = name.trim().split(/\s+/);
  return last ? `${first} ${last[0]}.` : first;
};

const money = (n: number, locale: string) =>
  new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits: 0 }).format(n);

// "30 min ago", "2 h ago", "yesterday", "3 d ago"; older than a month falls back to a short date.
function relativeTime(iso: string, locale: string, now: number): string {
  const loc = intlLocale(locale);
  const diffMin = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  const rtf = new Intl.RelativeTimeFormat(loc, { numeric: "auto", style: "short" });
  if (diffMin < 1) return rtf.format(0, "minute");
  if (diffMin < 60) return rtf.format(-diffMin, "minute");
  if (diffMin < 60 * 24) return rtf.format(-Math.floor(diffMin / 60), "hour");
  const days = Math.floor(diffMin / 1440);
  if (days < 30) return rtf.format(-days, "day");
  return new Intl.DateTimeFormat(loc, { day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(iso));
}

const ACTIVE_WINDOW_MS = 2 * 3_600_000;

export function ContactsTable({
  contacts,
  isLoading,
  selectedIds,
  sortDir,
  onSort,
  onToggle,
  onToggleAll,
  onOpen,
  onEdit,
  onDelete,
  onArchive,
  onRestore,
}: {
  contacts: Contact[];
  isLoading: boolean;
  selectedIds: Set<string>;
  sortDir: SortDir;
  onSort: () => void;
  onToggle: (id: string) => void;
  onToggleAll: (checked: boolean) => void;
  onOpen: (contact: Contact) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
  onArchive: (contact: Contact) => void;
  onRestore: (contact: Contact) => void;
}) {
  const t = useTranslations("pages.contacts");
  const locale = useLocale();
  const [{ columns, density }] = useContactViewPrefs();
  const rowH = density === "compact" ? "h-8" : "h-[42px]";
  const activityOf = useContactActivity();
  const canUpdate = useCan("contacts", "update");
  const canDelete = useCan("contacts", "delete");
  const [now] = useState(() => Date.now());

  if (!isLoading && contacts.length === 0) {
    return <EmptyState icon={UserIcon} title={t("empty")} />;
  }

  const allSelected = contacts.length > 0 && contacts.every((c) => selectedIds.has(c.id));
  const someSelected = !allSelected && contacts.some((c) => selectedIds.has(c.id));
  const style = { "--cols": contactGridTemplate(columns) } as React.CSSProperties;
  const SortIcon = sortDir === "asc" ? ArrowUp : ArrowDown;
  const head = "hidden text-[12px] font-medium text-text-secondary lg:block";

  return (
    <div className="overflow-hidden rounded-[10px] border border-border-subtle bg-surface" style={style}>
      <div className={cn(ROW_GRID, "h-9 border-b border-border-subtle bg-surface px-3")}>
        <Checkbox
          checked={allSelected}
          indeterminate={someSelected}
          disabled={isLoading}
          onCheckedChange={(checked) => onToggleAll(!!checked)}
          aria-label={t("selected", { count: contacts.length })}
        />
        <button
          type="button"
          onClick={onSort}
          className="inline-flex w-fit items-center gap-1 text-[12px] font-medium text-text-secondary transition-colors hover:text-text-primary"
        >
          {t("columnName")}
          <SortIcon className="size-3" />
        </button>
        {columns.phone && <span className={head}>{t("columnPhone")}</span>}
        {columns.email && <span className={head}>{t("columnEmail")}</span>}
        {columns.company && <span className={head}>{t("columnCompany")}</span>}
        {columns.branch && <span className={head}>{t("columnBranch")}</span>}
        {columns.owner && <span className={head}>{t("columnOwner")}</span>}
        {columns.tags && <span className={head}>{t("columnTags")}</span>}
        {columns.deals && <span className={head}>{t("columnDeals")}</span>}
        {columns.activity && <span className={head}>{t("columnActivity")}</span>}
        <span />
      </div>

      {isLoading
        ? Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={cn(ROW_GRID, "h-[43px] px-3")}>
              <Skeleton className="size-4" />
              <Skeleton className="h-4 w-40" />
              <span />
            </div>
          ))
        : contacts.map((contact) => {
            const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
            const selected = selectedIds.has(contact.id);
            const act = activityOf(contact.id);
            const recent = !!act.lastAt && now - new Date(act.lastAt).getTime() < ACTIVE_WINDOW_MS;
            const sub = [contact.position, contact.companyName].filter(Boolean).join(", ");
            return (
              <div
                key={contact.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpen(contact)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget) onOpen(contact);
                }}
                className={cn(
                  ROW_GRID,
                  "group cursor-pointer border-b border-border-soft px-3 transition-colors last:border-b-0 hover:bg-fill",
                  rowH,
                  selected && "bg-selected hover:bg-selected"
                )}
              >
                <span onClick={(e) => e.stopPropagation()} className="flex items-center">
                  <Checkbox checked={selected} onCheckedChange={() => onToggle(contact.id)} aria-label={fullName} />
                </span>

                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="relative shrink-0">
                    <ContactAvatar
                      id={contact.id}
                      firstName={contact.firstName}
                      lastName={contact.lastName}
                      className="size-7 text-[10px]"
                    />
                    {recent && (
                      <span className="absolute -right-0.5 -bottom-0.5 size-2 rounded-full border-2 border-background bg-success" />
                    )}
                  </span>
                  <div className="min-w-0 leading-tight">
                    <p className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "truncate text-[13px] font-medium text-text-primary",
                          contact.isArchived && "text-text-tertiary"
                        )}
                      >
                        {fullName}
                      </span>
                      <ContactChatLinks contactId={contact.id} chats={act.chats} />
                    </p>
                    {sub && <p className="truncate text-[11px] text-text-tertiary">{sub}</p>}
                  </div>
                </div>

                {columns.phone && (
                  <span className="hidden truncate text-[13px] whitespace-nowrap text-text-primary tabular-nums lg:block">
                    {contact.phone ?? <span className="text-text-tertiary">—</span>}
                  </span>
                )}
                {columns.email && (
                  <span className="hidden truncate text-[13px] text-text-secondary lg:block">
                    {contact.email ?? <span className="text-text-tertiary">—</span>}
                  </span>
                )}
                {columns.company && (
                  <span className="hidden truncate text-[13px] text-text-secondary lg:block">
                    {contact.companyName ?? <span className="text-text-tertiary">—</span>}
                  </span>
                )}
                {columns.branch && (
                  <span className="hidden min-w-0 lg:block">
                    {contact.branchName ? (
                      <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-text-primary">
                        <span className="size-1.5 shrink-0 rounded-full bg-accent-primary" />
                        <span className="truncate">{contact.branchName}</span>
                      </span>
                    ) : (
                      <span className="text-[13px] text-text-tertiary">—</span>
                    )}
                  </span>
                )}
                {columns.owner && (
                  <span className="hidden min-w-0 lg:block">
                    {contact.ownerName ? (
                      <span className="inline-flex min-w-0 items-center gap-2 text-[13px] text-text-secondary">
                        <span
                          className={cn(
                            "flex size-5 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold",
                            ownerTint(contact.ownerName)
                          )}
                        >
                          {initials(contact.ownerName)}
                        </span>
                        <span className="truncate">{shortName(contact.ownerName)}</span>
                      </span>
                    ) : (
                      <span className="text-[13px] text-warning">{t("unassigned")}</span>
                    )}
                  </span>
                )}
                {columns.tags && (
                  <span className="hidden min-w-0 items-center gap-1 lg:flex">
                    {contact.tags.length === 0 && <span className="text-[13px] text-text-tertiary">—</span>}
                    {contact.tags.slice(0, 2).map((tag) => (
                      <span
                        key={tag}
                        className="truncate rounded-md bg-surface-elevated px-1.5 py-0.5 text-[11px] text-text-secondary"
                      >
                        {tag}
                      </span>
                    ))}
                    {contact.tags.length > 2 && (
                      <span className="text-[11px] text-text-tertiary">+{contact.tags.length - 2}</span>
                    )}
                  </span>
                )}
                {columns.deals && (
                  <span className="hidden truncate text-[13px] font-medium whitespace-nowrap text-text-primary tabular-nums lg:block">
                    {act.openDeals > 0 ? (
                      `${act.openDeals} · ${money(act.openDealsValue, locale)} ${act.currency ?? ""}`.trim()
                    ) : (
                      <span className="font-normal text-text-tertiary">—</span>
                    )}
                  </span>
                )}
                {columns.activity && (
                  <span className="hidden min-w-0 items-center gap-1.5 text-[13px] text-text-secondary lg:flex">
                    {act.lastAt ? (
                      <>
                        {act.lastChannel && (
                          <ContactChatLinks
                            contactId={contact.id}
                            chats={act.chats.filter((c) => c.channel === act.lastChannel)}
                            size={13}
                            max={1}
                          />
                        )}
                        <span className="truncate">{relativeTime(act.lastAt, locale, now)}</span>
                      </>
                    ) : (
                      <span className="text-text-tertiary">—</span>
                    )}
                  </span>
                )}

                <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} className="flex justify-end">
                  {(canUpdate || canDelete) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={t("rowMenu")}
                        className="flex size-7 items-center justify-center rounded-md text-text-tertiary hover:bg-surface-elevated hover:text-text-primary data-popup-open:bg-surface-elevated data-popup-open:text-text-primary"
                      >
                        <MoreHorizontal className="size-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44 rounded-xl p-1.5">
                        {canUpdate && (
                          <>
                            <DropdownMenuItem className="gap-2.5 rounded-lg px-2.5 py-2" onClick={() => onEdit(contact)}>
                              <Pencil /> {t("edit")}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="gap-2.5 rounded-lg px-2.5 py-2"
                              onClick={() => (contact.isArchived ? onRestore(contact) : onArchive(contact))}
                            >
                              {contact.isArchived ? <Undo2 /> : <Archive />}
                              {contact.isArchived ? t("bulk.restore") : t("bulk.archive")}
                            </DropdownMenuItem>
                          </>
                        )}
                        {canDelete && (
                          <>
                            {canUpdate && <DropdownMenuSeparator />}
                            <DropdownMenuItem variant="destructive" className="gap-2.5 rounded-lg px-2.5 py-2" onClick={() => onDelete(contact)}>
                              <Trash2 /> {t("delete")}
                            </DropdownMenuItem>
                          </>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </span>
              </div>
            );
          })}
    </div>
  );
}
