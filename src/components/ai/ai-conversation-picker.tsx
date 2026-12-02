"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MessagesSquare, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChannelIcon } from "@/components/communications/channel-icons";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { cn } from "@/lib/utils";
import type { ConversationDto } from "@/lib/chat/types";
import { AiAvatar } from "./ai-ui";

/** Display name of a channel ("Whatsapp" -> "WhatsApp"). */
export function channelName(channel: string) {
  return channel === "Whatsapp" ? "WhatsApp" : channel === "PhoneCall" ? "Phone" : channel;
}

// Customer chats the caller can see (agents: their own + unassigned), newest first; used by smart reply.
export function AiConversationPicker({
  selectedId,
  onSelect,
}: {
  selectedId: string | null;
  onSelect: (conversation: ConversationDto) => void;
}) {
  const t = useTranslations("pages.ai.hub.picker");
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search.trim(), 300);
  const { data, isLoading, isError } = useGetConversationsQuery({ limit: 30, search: debounced || undefined });
  const items = data?.items ?? [];

  return (
    <div className="flex flex-col gap-2 rounded-[10px] border border-border-subtle bg-surface p-2.5">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-tertiary" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          className="h-10 w-full rounded-xl bg-transparent pr-3 pl-9 text-sm text-text-primary placeholder:text-text-tertiary focus:bg-surface-elevated focus:outline-none"
        />
      </label>
      <div className="max-h-[34rem] overflow-y-auto">
        {isLoading ? (
          <div className="space-y-2 p-1">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <p className="px-2 py-4 text-sm text-danger">{t("error")}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-2 py-10 text-center text-sm text-text-tertiary">
            <MessagesSquare className="size-5" />
            {t("empty")}
          </div>
        ) : (
          <ul className="space-y-1">
            {items.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelect(c)}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors",
                    c.id === selectedId ? "bg-surface-elevated" : "hover:bg-surface-elevated/60"
                  )}
                >
                  <AiAvatar name={c.displayName} badge={<ChannelIcon channel={c.channel} size={11} />} />
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-semibold text-text-primary">{c.displayName}</span>
                    <span className="block truncate text-sm text-text-secondary">
                      {c.lastMessagePreview ?? channelName(c.channel)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
