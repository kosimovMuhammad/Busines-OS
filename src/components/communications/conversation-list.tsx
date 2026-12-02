"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Inbox, ListChecks, Loader2, Search, SquarePen, Trash2, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useCan } from "@/lib/hooks/usePermissions";
import { DeleteChatsDialog } from "./delete-chats-dialog";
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
import { NewConversationDialog } from "./new-conversation-dialog";
import { ChannelTabs } from "./channel-tabs";

type FilterKey = "all" | "unread" | "notLinked" | "mine" | "archived";

// Sub-filters per channel. Each maps to a real query param of GET /conversations.
// Instagram's Primary / General / Requests folders are not in the API (BACKEND_REQUESTS #1): the same
// tab-row style is used with real filters (All / Unread / Not linked).
const FILTERS_BY_CHANNEL: Record<ChatChannel, FilterKey[]> = {
  Telegram: ["all", "unread", "notLinked"],
  Whatsapp: ["all", "unread", "mine", "archived"],
  Instagram: ["all", "unread", "notLinked"],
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
  onActiveDeleted,
  onChannelChange,
}: {
  channel: ChatChannel;
  /** Channel chips under the search (Nexus OS inbox). */
  onChannelChange: (channel: ChatChannel) => void;
  activeId: string | null;
  onSelect: (id: string) => void;
  /** The open chat was just deleted: close it. */
  onActiveDeleted?: () => void;
}) {
  const t = useTranslations("chat");
  const [search, setSearch] = useState("");
  const [filterKey, setFilterKey] = useState<FilterKey>("all");
  const [composeOpen, setComposeOpen] = useState(false);
  const debounced = useDebounce(search.trim(), 300);

  // Deleting chats (one from the row menu, or many in selection mode) needs communications.delete.
  const canDelete = useCan("communications", "delete");
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [pendingDelete, setPendingDelete] = useState<string[] | null>(null);

  const exitSelect = useCallback(() => {
    setSelecting(false);
    setSelected(new Set());
  }, []);
  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);
  const startSelect = useCallback((id?: string) => {
    setSelecting(true);
    setSelected(id ? new Set([id]) : new Set());
  }, []);
  const askDeleteOne = useCallback((id: string) => setPendingDelete([id]), []);

  // A new channel tab is a different list: leave selection mode.
  const [selectChannel, setSelectChannel] = useState(channel);
  if (selectChannel !== channel) {
    setSelectChannel(channel);
    setSelecting(false);
    setSelected(new Set());
  }

  useEffect(() => {
    if (!selecting) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && exitSelect();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selecting, exitSelect]);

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

  // Selection applies to the chats on screen; ids that left the list (deleted elsewhere) drop out.
  const visibleSelected = items.filter((c) => selected.has(c.id)).map((c) => c.id);
  const allSelected = items.length > 0 && visibleSelected.length === items.length;
  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(items.map((c) => c.id)));

  const onDeleted = (ids: string[]) => {
    if (activeId && ids.includes(activeId)) onActiveDeleted?.();
    setExtra((prev) => (prev ? { ...prev, items: prev.items.filter((c) => !ids.includes(c.id)) } : prev));
    exitSelect();
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface">
      {/* Nexus OS inbox header: title, select + compose icons */}
      <div className="flex h-12 shrink-0 items-center justify-between px-3">
        <h2 className="truncate text-[15px] font-semibold text-text-primary" data-testid="list-title" title={title}>
          {t("list.title")}
        </h2>
        <div className="flex shrink-0 items-center gap-0.5">
          {canDelete && !selecting && items.length > 0 && (
            <button
              type="button"
              aria-label={t("list.select")}
              title={t("list.select")}
              data-testid="select-chats-button"
              onClick={() => startSelect()}
              className="flex size-7 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-fill hover:text-text-primary"
            >
              <ListChecks className="size-4" />
            </button>
          )}
          <button
            type="button"
            aria-label={t("list.compose")}
            title={t("list.compose")}
            data-testid="compose-button"
            onClick={() => setComposeOpen(true)}
            className="flex size-7 items-center justify-center rounded-md text-text-secondary transition-colors hover:bg-fill hover:text-text-primary"
          >
            <SquarePen className="size-4" />
          </button>
        </div>
      </div>

      <div className="px-3 pb-2">
        <div className="relative">
          <Search className="absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-tertiary" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(channel === "Whatsapp" ? "list.searchWhatsapp" : "list.search")}
            aria-label={t("list.search")}
            className="h-8 w-full rounded-md border border-border-strong bg-surface pr-3 pl-8 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-2 focus:ring-ring focus:outline-none"
          />
        </div>
      </div>

      {/* Folder pills with the real filters */}
      <div className="flex items-center gap-1 overflow-x-auto px-3 pb-2 [scrollbar-width:none]" role="tablist">
        {filterKeys.map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={effectiveFilter === k}
            onClick={() => setFilterKey(k)}
            className={cn(
              "h-6 shrink-0 rounded-[5px] px-2 text-[12px] transition-colors",
              effectiveFilter === k
                ? "bg-text-primary font-medium text-background"
                : "text-text-secondary hover:bg-fill hover:text-text-primary"
            )}
          >
            {t(`list.filters.${k}`)}
          </button>
        ))}
      </div>

      <div className="border-b border-border-subtle">
        <ChannelTabs active={channel} onChange={onChannelChange} />
      </div>

      {selecting && (
        <div
          data-testid="selection-bar"
          className="mx-3 mb-2 flex items-center gap-2 rounded-md border border-border-subtle bg-fill px-2.5 py-1.5"
        >
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-sm text-text-primary">
            <Checkbox
              checked={allSelected}
              indeterminate={visibleSelected.length > 0 && !allSelected}
              onCheckedChange={toggleAll}
              aria-label={t("list.selectAll")}
              data-testid="select-all"
            />
            <span className="truncate">
              {visibleSelected.length > 0 ? t("list.selectedCount", { count: visibleSelected.length }) : t("list.selectAll")}
            </span>
          </label>
          <button
            type="button"
            data-testid="delete-selected"
            disabled={visibleSelected.length === 0}
            onClick={() => setPendingDelete(visibleSelected)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-danger-bg px-2.5 text-[13px] font-medium text-danger transition-colors hover:bg-danger/20 disabled:opacity-40"
          >
            <Trash2 className="size-3.5" />
            {t("list.deleteSelected")}
          </button>
          <button
            type="button"
            aria-label={t("list.cancelSelect")}
            title={t("list.cancelSelect")}
            onClick={exitSelect}
            className="flex size-8 items-center justify-center rounded-lg text-text-secondary hover:bg-surface hover:text-text-primary"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto" data-testid="conversation-list">
        {isLoading ? (
          <div className="space-y-1 p-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 py-2">
                <Skeleton className="size-8 rounded-full" />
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
                selecting={selecting}
                selected={selected.has(c.id)}
                onToggle={toggle}
                onDelete={canDelete ? askDeleteOne : undefined}
                onStartSelect={canDelete ? startSelect : undefined}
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
      <NewConversationDialog channel={channel} open={composeOpen} onOpenChange={setComposeOpen} onOpened={onSelect} />
      <DeleteChatsDialog
        ids={pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        onDeleted={onDeleted}
      />
    </div>
  );
}
