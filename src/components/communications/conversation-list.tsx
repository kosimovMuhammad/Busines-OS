"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Inbox, Loader2, Search } from "lucide-react";
import {
  useGetConversationsQuery,
  useLazyGetConversationsQuery,
  type ConversationsFilters,
} from "@/lib/api/conversations.api";
import { useGetInstagramAccountsQuery } from "@/lib/api/instagram.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { CHANNEL_LABEL_KEY } from "@/lib/chat/channels";
import type { ChatChannel, ConversationDto } from "@/lib/chat/types";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { ConversationRow } from "./conversation-row";

type FilterKey = "all" | "unread" | "notLinked" | "mine" | "archived";

// Sub-filters per channel. Each maps to a real query param of GET /conversations.
// Instagram's Primary / General / Requests folders have no backend param yet
// (docs/BACKEND_REQUESTS.md #1), so that row is hidden instead of faked.
const FILTERS_BY_CHANNEL: Record<ChatChannel, FilterKey[]> = {
  Telegram: ["all", "unread", "notLinked"],
  Whatsapp: ["all", "unread", "mine", "archived"],
  Instagram: [],
  Email: ["all", "unread", "archived"],
  Sms: ["all", "unread", "archived"],
  ManualNote: ["all"],
  PhoneCall: ["all"],
};

function filtersFor(key: FilterKey): Partial<ConversationsFilters> {
  switch (key) {
    case "unread":
      return { unreadOnly: true };
    case "notLinked":
      return { linked: false };
    case "mine":
      return { assignedTo: "me" };
    case "archived":
      return { archived: true };
    default:
      return {};
  }
}

export function ConversationList({
  channel,
  activeId,
  onSelect,
}: {
  channel: ChatChannel;
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useTranslations("chat");
  const [search, setSearch] = useState("");
  const [filterKey, setFilterKey] = useState<FilterKey>("all");
  const debounced = useDebounce(search.trim(), 300);

  const filterKeys = FILTERS_BY_CHANNEL[channel];
  const effectiveFilter = filterKeys.includes(filterKey) ? filterKey : "all";

  const filters = useMemo<ConversationsFilters>(
    () => ({ channel, ...(debounced ? { search: debounced } : {}), ...filtersFor(effectiveFilter) }),
    [channel, debounced, effectiveFilter]
  );
  const filtersKey = JSON.stringify(filters);

  const { data, isLoading, isFetching, isError, refetch } = useGetConversationsQuery(filters);

  // Pages after the first are appended locally; page 1 stays live from the cache.
  const [extra, setExtra] = useState<{ key: string; items: ConversationDto[]; next: string | null; hasMore: boolean } | null>(null);
  const [loadMore, { isFetching: isLoadingMore }] = useLazyGetConversationsQuery();
  const extraForThisFilter = extra?.key === filtersKey ? extra : null;

  const items = useMemo(() => {
    const first = data?.items ?? [];
    if (!extraForThisFilter) return first;
    const seen = new Set(first.map((c) => c.id));
    return [...first, ...extraForThisFilter.items.filter((c) => !seen.has(c.id))];
  }, [data, extraForThisFilter]);

  const hasMore = extraForThisFilter ? extraForThisFilter.hasMore : (data?.hasMore ?? false);
  const nextCursor = extraForThisFilter ? extraForThisFilter.next : (data?.nextCursor ?? null);

  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !hasMore || !nextCursor) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || loadingRef.current) return;
        loadingRef.current = true;
        loadMore({ ...filters, cursor: nextCursor })
          .unwrap()
          .then((page) =>
            setExtra((prev) => ({
              key: filtersKey,
              items: [...(prev?.key === filtersKey ? prev.items : []), ...page.items],
              next: page.nextCursor,
              hasMore: page.hasMore,
            }))
          )
          .catch(() => undefined)
          .finally(() => {
            loadingRef.current = false;
          });
      },
      { rootMargin: "120px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, nextCursor, filters, filtersKey, loadMore]);

  const { data: igAccounts } = useGetInstagramAccountsQuery(undefined, {
    skip: channel !== "Instagram",
  });
  const igUsername = igAccounts?.find((a) => a.isActive)?.username ?? igAccounts?.[0]?.username;

  const title =
    channel === "Instagram" && igUsername
      ? `@${igUsername}`
      : t(`channels.${CHANNEL_LABEL_KEY[channel]}`);

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      <div className="space-y-2.5 border-b border-border-subtle p-3">
        <h2 className="truncate text-base font-semibold text-text-primary" data-testid="list-title">
          {title}
        </h2>
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-text-tertiary" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(channel === "Whatsapp" ? "list.searchWhatsapp" : "list.search")}
            aria-label={t("list.search")}
            className="w-full rounded-lg border border-border-subtle bg-background py-2 pr-3 pl-9 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none"
          />
        </div>
        {filterKeys.length > 1 && (
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]" role="tablist">
            {filterKeys.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={effectiveFilter === k}
                onClick={() => setFilterKey(k)}
                className={cn(
                  "shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors",
                  effectiveFilter === k
                    ? "bg-accent-primary/20 text-accent-primary"
                    : "bg-surface-elevated text-text-secondary hover:text-text-primary"
                )}
              >
                {t(`list.filters.${k}`)}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="conversation-list">
        {isLoading ? (
          <div className="space-y-1 p-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Skeleton className="size-[42px] rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3 w-2/5" />
                  <Skeleton className="h-3 w-4/5" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="text-sm text-text-secondary">{t("list.loadError")}</p>
            <button
              type="button"
              onClick={() => refetch()}
              className="rounded-lg bg-surface-elevated px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-border-subtle"
            >
              {t("common.retry")}
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <div className="flex size-12 items-center justify-center rounded-full bg-surface-elevated text-text-tertiary">
              <Inbox className="size-5" />
            </div>
            <p className="text-sm text-text-secondary">
              {debounced ? t("list.noResults") : t("list.empty")}
            </p>
          </div>
        ) : (
          <>
            {items.map((c) => (
              <ConversationRow
                key={c.id}
                conversation={c}
                active={c.id === activeId}
                onSelect={onSelect}
                showChannelBadge
              />
            ))}
            <div ref={sentinelRef} className="flex h-10 items-center justify-center">
              {(isLoadingMore || (isFetching && hasMore)) && (
                <Loader2 className="size-4 animate-spin text-text-tertiary" />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
