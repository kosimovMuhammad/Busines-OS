"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Archive, Copy, Mail, MessageCircle, MoreHorizontal, Pencil, Phone, Send, Trash2, Undo2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PermissionGuard } from "@/components/guards/permission-guard";
import { cn } from "@/lib/utils";
import { ContactAvatar } from "./contact-avatar";
import type { Contact } from "@/types/api";

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => Array.from(w)[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

const digits = (phone: string) => phone.replace(/\D/g, "");

const stop = (e: React.SyntheticEvent) => e.stopPropagation();

function CopyButton({ value }: { value: string }) {
  const t = useTranslations("common");
  return (
    <button
      type="button"
      aria-label={t("copy")}
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(value);
          toast.success(t("copied"));
        } catch {
          // clipboard unavailable (insecure context / denied)
        }
      }}
      className="flex size-5 shrink-0 items-center justify-center rounded text-text-tertiary opacity-0 transition-colors outline-none hover:bg-surface-elevated hover:text-text-primary focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#7b7ff2] group-hover:opacity-100"
    >
      <Copy className="size-3" />
    </button>
  );
}

const channelClass =
  "flex size-7 items-center justify-center rounded-md text-text-tertiary transition-colors outline-none hover:bg-surface hover:text-text-primary focus-visible:ring-2 focus-visible:ring-[#7b7ff2]";

export function ContactCard({
  contact,
  selected,
  anySelected,
  onToggle,
  onOpen,
  onEdit,
  onDelete,
  onArchive,
  onRestore,
}: {
  contact: Contact;
  selected: boolean;
  anySelected: boolean;
  onToggle: (id: string) => void;
  onOpen: (contact: Contact) => void;
  onEdit: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
  onArchive: (contact: Contact) => void;
  onRestore: (contact: Contact) => void;
}) {
  const t = useTranslations("pages.contacts");
  const fullName = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  const extraTags = contact.tags.slice(2);

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={() => onOpen(contact)}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === "Enter") onOpen(contact);
        if (e.key === " ") {
          e.preventDefault();
          onToggle(contact.id);
        }
      }}
      className={cn(
        "group relative flex h-full cursor-pointer flex-col rounded-[10px] border p-4 text-[13px] outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[#7b7ff2]",
        selected
          ? "border-[#7b7ff2] bg-accent-primary/15"
          : "border-border-subtle bg-surface hover:bg-surface-elevated",
        contact.isArchived && "opacity-60"
      )}
    >
      <div className="flex items-start gap-3">
        <ContactAvatar
          id={contact.id}
          firstName={contact.firstName}
          lastName={contact.lastName}
          className="size-10 text-sm"
        />
        <div className="min-w-0 flex-1 pr-6">
          <p className="truncate text-[15px] font-medium text-text-primary">{fullName}</p>
          {(contact.position || contact.companyName) && (
            <p className="line-clamp-2 text-text-tertiary">
              {[contact.position, contact.companyName].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      <PermissionGuard module="contacts" action="update">
        <span
          onClick={stop}
          className={cn(
            "absolute top-4 left-4 flex size-10 items-center justify-center rounded-full bg-surface/80 transition-opacity focus-within:opacity-100 group-hover:opacity-100",
            selected || anySelected ? "opacity-100" : "opacity-0"
          )}
        >
          <Checkbox checked={selected} onCheckedChange={() => onToggle(contact.id)} aria-label={fullName} />
        </span>
        <span onClick={stop} className="absolute top-3 right-3">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label={t("edit")}
              className="flex size-6 items-center justify-center rounded-md text-text-tertiary opacity-0 transition-opacity outline-none hover:bg-surface hover:text-text-primary focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-[#7b7ff2] data-popup-open:opacity-100 group-hover:opacity-100"
            >
              <MoreHorizontal className="size-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-auto min-w-40">
              <DropdownMenuItem onClick={() => onEdit(contact)}>
                <Pencil /> {t("edit")}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => (contact.isArchived ? onRestore(contact) : onArchive(contact))}>
                {contact.isArchived ? <Undo2 /> : <Archive />}
                {contact.isArchived ? t("bulk.restore") : t("bulk.archive")}
              </DropdownMenuItem>
              <PermissionGuard module="contacts" action="delete">
                <DropdownMenuItem variant="destructive" onClick={() => onDelete(contact)}>
                  <Trash2 /> {t("delete")}
                </DropdownMenuItem>
              </PermissionGuard>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      </PermissionGuard>

      {contact.isArchived && (
        <span className="mt-2 w-fit rounded-md bg-surface-elevated px-1.5 py-0.5 text-[12px] text-text-secondary">
          {t("card.archived")}
        </span>
      )}

      {contact.branchName && (
        <p className="mt-2 flex items-center gap-1.5 text-[12px] text-text-secondary">
          <span className="size-1.5 shrink-0 rounded-full bg-accent-primary" />
          <span className="truncate">{contact.branchName}</span>
        </p>
      )}

      <div className="my-3 h-px bg-border-subtle" />

      <div className="space-y-1.5">
        <div className="flex h-5 items-center justify-between gap-2">
          <span className="truncate text-text-primary tabular-nums">
            {contact.phone ?? <span className="text-text-tertiary">—</span>}
          </span>
          {contact.phone && <CopyButton value={contact.phone} />}
        </div>
        <div className="flex h-5 items-center justify-between gap-2">
          <span className="truncate text-text-secondary">
            {contact.email ?? <span className="text-text-tertiary">—</span>}
          </span>
          {contact.email && <CopyButton value={contact.email} />}
        </div>
      </div>

      {contact.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {contact.tags.slice(0, 2).map((tag) => (
            <span key={tag} className="max-w-full truncate rounded-md bg-surface-elevated px-1.5 text-[12px] text-text-secondary">
              {tag}
            </span>
          ))}
          {extraTags.length > 0 && (
            <Tooltip>
              <TooltipTrigger render={<span className="cursor-default text-[12px] text-text-tertiary" onClick={stop} />}>
                +{extraTags.length}
              </TooltipTrigger>
              <TooltipContent>{extraTags.join(", ")}</TooltipContent>
            </Tooltip>
          )}
        </div>
      )}

      <div className="mt-auto pt-3">
        <div className="mb-3 h-px bg-border-subtle" />
        <div className="relative flex h-7 items-center">
          {contact.ownerName ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-primary/20 text-[9px] font-semibold text-text-primary" />
                }
              >
                {initials(contact.ownerName)}
              </TooltipTrigger>
              <TooltipContent>{contact.ownerName}</TooltipContent>
            </Tooltip>
          ) : (
            <span className="text-warning">{t("card.noOwner")}</span>
          )}

          <PermissionGuard module="contacts" action="read">
            <span
              onClick={stop}
              className="absolute inset-y-0 right-0 flex items-center gap-0.5 rounded-md bg-surface-elevated px-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100"
            >
              {contact.phone && (
                <>
                  <a href={`https://wa.me/${digits(contact.phone)}`} target="_blank" rel="noreferrer" aria-label="WhatsApp" className={channelClass}>
                    <MessageCircle className="size-3.5" />
                  </a>
                  <a href={`https://t.me/+${digits(contact.phone)}`} target="_blank" rel="noreferrer" aria-label="Telegram" className={channelClass}>
                    <Send className="size-3.5" />
                  </a>
                  <a href={`tel:${contact.phone}`} aria-label={t("quick.call")} className={channelClass}>
                    <Phone className="size-3.5" />
                  </a>
                </>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} aria-label="Email" className={channelClass}>
                  <Mail className="size-3.5" />
                </a>
              )}
            </span>
          </PermissionGuard>
        </div>
      </div>
    </div>
  );
}
