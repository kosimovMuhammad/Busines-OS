"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Search, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import {
  useCreateConversationContactMutation,
  useLinkConversationContactMutation,
} from "@/lib/api/conversations.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { chatErrorInfo } from "@/lib/chat/errors";
import { resolveDisplayName } from "@/lib/chat/channels";
import type { ConversationDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

const inputClass =
  "w-full rounded-lg border border-border-subtle bg-background px-2.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none";

/** Splits "Anna Petrova" into first / last name; a lone token is the first name. */
export function splitName(full: string): { firstName: string; lastName: string } {
  const parts = full.replace(/^@/, "").trim().split(/\s+/).filter(Boolean);
  return { firstName: parts[0] ?? "", lastName: parts.slice(1).join(" ") };
}

const looksLikePhone = (v: string) => /^\+?[\d\s()-]{6,}$/.test(v.trim());

// Links an unlinked conversation to an existing CRM contact, or creates one and links it:
// POST /conversations/{id}/link-contact and POST /conversations/{id}/create-contact (all channels).
export function LinkContactDialog({
  conversation,
  open,
  onOpenChange,
}: {
  conversation: ConversationDto;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("chat.details");
  const tErr = useTranslations("chat.errors");
  const tList = useTranslations("chat.list");
  const [mode, setMode] = useState<"pick" | "create">("pick");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search.trim(), 300);
  const { data, isLoading } = useGetContactsQuery({ search: debounced || undefined, limit: 20 }, { skip: !open });
  const [link, { isLoading: linking }] = useLinkConversationContactMutation();
  const [create, { isLoading: creating }] = useCreateConversationContactMutation();

  const displayName = resolveDisplayName(conversation, tList("unknownContact"));
  const initial = splitName(displayName === tList("unknownContact") ? "" : displayName);
  const [form, setForm] = useState({
    firstName: initial.firstName,
    lastName: initial.lastName,
    phone: looksLikePhone(conversation.displayName ?? "") ? conversation.displayName : "",
    email: "",
  });

  const fail = (err: unknown) => {
    const { key } = chatErrorInfo(err);
    toast.error(key === "generic" ? t("linkFailed") : tErr(key));
  };

  const pick = async (contactId: string) => {
    try {
      await link({ id: conversation.id, contactId }).unwrap();
      toast.success(t("linkedOk"));
      onOpenChange(false);
    } catch (err) {
      fail(err);
    }
  };

  const submitCreate = async () => {
    if (!form.firstName.trim()) return;
    try {
      await create({
        id: conversation.id,
        body: {
          firstName: form.firstName.trim(),
          ...(form.lastName.trim() ? { lastName: form.lastName.trim() } : {}),
          ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
          ...(form.email.trim() ? { email: form.email.trim() } : {}),
        },
      }).unwrap();
      toast.success(t("createdOk"));
      onOpenChange(false);
    } catch (err) {
      fail(err);
    }
  };

  const contacts = data?.data ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="link-contact-dialog">
        <DialogHeader>
          <DialogTitle>{t("linkTitle")}</DialogTitle>
          <DialogDescription>{displayName}</DialogDescription>
        </DialogHeader>

        <div className="flex gap-1.5" role="tablist">
          {(["pick", "create"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-medium transition-colors",
                mode === m
                  ? "bg-accent-primary/20 text-accent-primary"
                  : "bg-surface-elevated text-text-secondary hover:text-text-primary"
              )}
            >
              {m === "pick" ? t("linkToContact") : t("createNew")}
            </button>
          ))}
        </div>

        {mode === "pick" ? (
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-text-tertiary" />
              <input
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("searchContact")}
                aria-label={t("searchContact")}
                className={cn(inputClass, "pl-9")}
              />
            </div>
            <div className="max-h-64 overflow-y-auto rounded-lg border border-border-subtle" data-testid="link-contact-list">
              {isLoading ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="size-4 animate-spin text-text-tertiary" />
                </div>
              ) : contacts.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-text-tertiary">{t("noContactsFound")}</p>
              ) : (
                contacts.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={linking}
                    onClick={() => void pick(c.id)}
                    className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-elevated disabled:opacity-60"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-text-primary">
                        {[c.firstName, c.lastName].filter(Boolean).join(" ")}
                      </span>
                      <span className="block truncate text-xs text-text-secondary">
                        {[c.phone, c.email].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                value={form.firstName}
                onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                placeholder={t("firstName")}
                aria-label={t("firstName")}
                className={inputClass}
              />
              <input
                value={form.lastName}
                onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                placeholder={t("lastName")}
                aria-label={t("lastName")}
                className={inputClass}
              />
            </div>
            <input
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder={t("phone")}
              aria-label={t("phone")}
              className={inputClass}
            />
            <input
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder={t("email")}
              aria-label={t("email")}
              type="email"
              className={inputClass}
            />
            <Button
              type="button"
              className="w-full"
              disabled={!form.firstName.trim() || creating}
              onClick={() => void submitCreate()}
            >
              {creating ? <Loader2 className="size-4 animate-spin" /> : <UserPlus className="size-4" />}
              {t("createAndLink")}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
