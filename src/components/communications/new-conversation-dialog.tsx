"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useGetContactsQuery } from "@/lib/api/contacts.api";
import { useOpenConversationMutation } from "@/lib/api/conversations.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { chatErrorInfo } from "@/lib/chat/errors";
import type { ChatChannel } from "@/lib/chat/types";
import { ChatAvatar } from "./chat-avatar";

// "New message" (compose icon): pick a CRM contact, POST /conversations { contactId, channel } and open it.
export function NewConversationDialog({
  channel,
  open,
  onOpenChange,
  onOpened,
}: {
  channel: ChatChannel;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpened: (conversationId: string) => void;
}) {
  const t = useTranslations("chat");
  const tErr = useTranslations("chat.errors");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search.trim(), 300);
  const { data, isLoading } = useGetContactsQuery({ search: debounced || undefined, limit: 20 }, { skip: !open });
  const [openConversation, { isLoading: opening }] = useOpenConversationMutation();

  const pick = async (contactId: string) => {
    try {
      const c = await openConversation({ contactId, channel }).unwrap();
      onOpenChange(false);
      onOpened(c.id);
    } catch (err) {
      const { key } = chatErrorInfo(err);
      toast.error(key === "generic" ? t("list.newFailed") : tErr(key));
    }
  };

  const contacts = data?.data ?? [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" data-testid="new-conversation-dialog">
        <DialogHeader>
          <DialogTitle>{t("list.newTitle")}</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-text-tertiary" />
          <input
            autoFocus
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("list.newSearch")}
            aria-label={t("list.newSearch")}
            className="w-full rounded-md border border-border-strong bg-surface py-1.5 pr-3 pl-9 text-[13px] focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
          />
        </div>
        <div className="max-h-72 overflow-y-auto rounded-lg border border-border-subtle">
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="size-4 animate-spin text-text-tertiary" />
            </div>
          ) : contacts.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-text-tertiary">{t("list.newNone")}</p>
          ) : (
            contacts.map((c) => {
              const name = [c.firstName, c.lastName].filter(Boolean).join(" ");
              return (
                <button
                  key={c.id}
                  type="button"
                  disabled={opening}
                  onClick={() => void pick(c.id)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-elevated disabled:opacity-60"
                >
                  <ChatAvatar name={name} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-text-primary">{name}</span>
                    <span className="block truncate text-xs text-text-secondary">{[c.phone, c.email].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
