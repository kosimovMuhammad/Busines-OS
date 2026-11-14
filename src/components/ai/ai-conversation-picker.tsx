"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { MessagesSquare, Search } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { cn } from "@/lib/utils";
import type { ConversationDto } from "@/lib/chat/types";

// Customer chats the caller can see (agents: their own + unassigned), searchable; used by the
// smart-reply and chat-summary tools.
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
    <div className="flex flex-col gap-2 rounded-2xl border border-border-subtle bg-surface p-2">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-tertiary" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("search")}
          aria-label={t("search")}
          className="w-full rounded-xl border border-border-subtle bg-background py-2 pr-3 pl-9 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none"
        />
      </label>
      <div className="max-h-[30rem] overflow-y-auto">
        {isLoading ? (
          <div className="space-y-2 p-1">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <p className="px-2 py-4 text-sm text-danger">{t("error")}</p>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-2 py-8 text-center text-sm text-text-tertiary">
            <MessagesSquare className="size-5" />
            {t("empty")}
          </div>
        ) : (
          <ul className="space-y-0.5">
            {items.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onSelect(c)}
                  className={cn(
                    "w-full rounded-xl px-3 py-2 text-left transition-colors",
                    c.id === selectedId ? "bg-accent-primary/10" : "hover:bg-surface-elevated"
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-text-primary">{c.displayName}</span>
                    <span className="shrink-0 text-[11px] text-text-tertiary">{c.channel}</span>
                  </span>
                  {c.lastMessagePreview && (
                    <span className="line-clamp-1 text-xs text-text-secondary">{c.lastMessagePreview}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
