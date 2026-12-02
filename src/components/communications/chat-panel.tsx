"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  CornerUpRight,
  Loader2,
  MoreVertical,
  Info,
  PanelRight,
  Phone,
  Video,
  Pin,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import {
  useGetConversationPresenceQuery,
  useGetConversationQuery,
  useLazySearchConversationMessagesQuery,
  useMarkConversationReadMutation,
  useSearchConversationMessagesQuery,
  useUpdateConversationMutation,
} from "@/lib/api/conversations.api";
import {
  useGetMessagesQuery,
  useGetPinnedMessagesQuery,
  useLazyGetMessageWindowQuery,
} from "@/lib/api/messages.api";
import { toast } from "sonner";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { ensureLiveTail, setMessagesWindow } from "@/lib/chat/cache";
import { useGetChannelCapabilitiesQuery } from "@/lib/api/capabilities.api";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectUserId, selectUserRole } from "@/store/authSelectors";
import { CHANNEL_LABEL_KEY, CHANNEL_THEME, resolveDisplayName } from "@/lib/chat/channels";
import { formatListTime } from "@/lib/chat/format";
import type { MessageDto, MessageSearchHitDto } from "@/lib/chat/types";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { joinChatConversation } from "@/lib/chat/connection";
import { useTypingUsers } from "@/lib/chat/typing";
import { cn } from "@/lib/utils";
import { AiSuggestCard } from "./ai-suggest-card";
import { ChatAvatar } from "./chat-avatar";
import { ChannelCode } from "./channel-tabs";
import { Composer } from "./composer";
import { MessageContextMenu, type MenuAction } from "./message-context-menu";
import { DeleteDialog, ForwardDialog, ReportDialog } from "./message-dialogs";
import { MessageList, type MessageListHandle } from "./message-list";
import { useMessageActions } from "./use-message-actions";

export function ChatPanel({
  conversationId,
  focusMessageId,
  onFocusHandled,
  onBack,
  onToggleDetails,
  detailsOpen,
  initialDraft,
}: {
  conversationId: string;
  /** AI Hub "insert into chat" (?draft=): the text lands in the composer, nothing is sent. */
  initialDraft?: string | null;
  /** Deep link (?message=): scroll to / load this message once the history is shown. */
  focusMessageId?: string | null;
  onFocusHandled?: () => void;
  onBack: () => void;
  onToggleDetails: () => void;
  detailsOpen: boolean;
}) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const dispatch = useAppDispatch();
  const myUserId = useAppSelector(selectUserId);
  const role = useAppSelector(selectUserRole);
  const aiEnabled = useAiFeatureEnabled();

  const {
    data: conversation,
    isLoading: convLoading,
    isError: convError,
  } = useGetConversationQuery(conversationId);
  const channel = conversation?.channel;
  const theme = CHANNEL_THEME[channel ?? "Telegram"];

  const { data: presence } = useGetConversationPresenceQuery(conversationId);
  const { data: caps } = useGetChannelCapabilitiesQuery(channel!, { skip: !channel });
  const {
    data: page,
    isLoading: msgsLoading,
    isError: msgsError,
    refetch,
  } = useGetMessagesQuery({ conversationId });
  const { data: pinned } = useGetPinnedMessagesQuery(conversationId, { skip: !caps?.canPin });

  const actions = useMessageActions(conversationId);
  const typingUsers = useTypingUsers(conversationId);

  // Join the hub group while this chat is open (needed for Typing events).
  useEffect(() => {
    joinChatConversation(conversationId);
    return () => joinChatConversation(null);
  }, [conversationId]);
  const [markRead] = useMarkConversationReadMutation();
  const [updateConversation] = useUpdateConversationMutation();

  // ---- UI state ----
  const [reply, setReply] = useState<MessageDto | null>(null);
  const [editing, setEditing] = useState<MessageDto | null>(null);
  const [menu, setMenu] = useState<{ message: MessageDto; x: number; y: number } | null>(null);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [forwardIds, setForwardIds] = useState<string[] | null>(null);
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null);
  const [reportMsg, setReportMsg] = useState<MessageDto | null>(null);
  const listRef = useRef<MessageListHandle>(null);
  const [aiInsert, setAiInsert] = useState<{ text: string; token: number } | null>(
    initialDraft ? { text: initialDraft, token: -1 } : null
  );
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // Index into the server hits (newest first); wraps around.
  const [searchRaw, setSearchRaw] = useState(0);
  const [hitsOpen, setHitsOpen] = useState(true);
  const [focus, setFocus] = useState<{ id: string; token: number } | null>(null);
  const [atBottom, setAtBottom] = useState(true);
  const moreRef = useRef<HTMLDivElement>(null);
  useOutsideClick(moreRef, moreOpen, () => setMoreOpen(false));

  const items = useMemo(() => page?.items ?? [], [page]);
  const byId = useMemo(() => new Map(items.map((m) => [m.id, m])), [items]);

  const lastInbound = useMemo(() => {
    for (let i = items.length - 1; i >= 0; i--) {
      if (items[i].direction === "Inbound" && !items[i].isDeleted) return items[i];
    }
    return null;
  }, [items]);
  const lastIsInbound = items[items.length - 1]?.direction === "Inbound";

  // ---- mark as read when the newest message is visible ----
  const newestId = items.filter((m) => !m.id.startsWith("temp-")).at(-1)?.id;
  const markedFor = useRef<string | null>(null);
  useEffect(() => {
    markedFor.current = null;
  }, [conversationId]);
  useEffect(() => {
    // In a jumped (search) window the newest loaded message is not the conversation's newest.
    if (!newestId || !atBottom || page?.hasNewer || (conversation?.unreadCount ?? 0) <= 0) return;
    if (document.visibilityState !== "visible") return;
    if (markedFor.current === newestId) return;
    markedFor.current = newestId;
    void markRead({ id: conversationId, messageId: newestId });
  }, [atBottom, conversation?.unreadCount, conversationId, markRead, newestId, page?.hasNewer]);

  // ---- jump to a message (loads an ?around= window when it is not in memory) ----
  const [loadWindow] = useLazyGetMessageWindowQuery();
  const jump = useCallback(
    async (id: string) => {
      if (document.getElementById(`msg-${id}`)) {
        listRef.current?.scrollToMessage(id);
        return;
      }
      try {
        const win = await loadWindow({ conversationId, around: id }).unwrap();
        setMessagesWindow(dispatch, conversationId, win);
        setFocus({ id, token: Date.now() });
      } catch {
        toast.error(t("chat.jumpFailed"));
      }
    },
    [conversationId, dispatch, loadWindow, t]
  );
  const jumpToLatest = useCallback(async () => {
    await ensureLiveTail(dispatch, conversationId);
    requestAnimationFrame(() => listRef.current?.scrollToBottom());
  }, [conversationId, dispatch]);

  // ---- search in the whole conversation: GET /conversations/{id}/messages/search ----
  const debouncedQuery = useDebounce(searchQuery.trim(), 300);
  const { data: firstHits, isFetching: searching } = useSearchConversationMessagesQuery(
    { id: conversationId, q: debouncedQuery },
    { skip: !searchOpen || !debouncedQuery }
  );
  const [loadMoreHits, { isFetching: loadingMoreHits }] = useLazySearchConversationMessagesQuery();
  const [moreHits, setMoreHits] = useState<{
    key: string;
    items: MessageSearchHitDto[];
    next: string | null;
    hasMore: boolean;
  } | null>(null);
  const extra = moreHits?.key === debouncedQuery ? moreHits : null;
  const hits = useMemo(
    () => (debouncedQuery ? [...(firstHits?.items ?? []), ...(extra?.items ?? [])] : []),
    [debouncedQuery, firstHits, extra]
  );
  const hasMoreHits = extra ? extra.hasMore : (firstHits?.hasMore ?? false);
  const nextHitsCursor = extra ? extra.next : (firstHits?.nextCursor ?? null);
  const showMoreHits = async () => {
    if (!nextHitsCursor) return;
    const page = await loadMoreHits({ id: conversationId, q: debouncedQuery, cursor: nextHitsCursor }).unwrap();
    setMoreHits({
      key: debouncedQuery,
      items: [...(extra?.items ?? []), ...page.items],
      next: page.nextCursor,
      hasMore: page.hasMore,
    });
  };

  const searchIdx = hits.length ? ((searchRaw % hits.length) + hits.length) % hits.length : 0;
  const currentHit = hits[searchIdx];
  // The newest hit is opened as soon as results arrive; arrows / a click move to another one.
  const lastJumpedHit = useRef<string | null>(null);
  useEffect(() => {
    if (!searchOpen || !currentHit || lastJumpedHit.current === currentHit.id) return;
    lastJumpedHit.current = currentHit.id;
    void jump(currentHit.jumpTo);
  }, [currentHit, jump, searchOpen]);

  const goToHit = (index: number) => {
    if (!hits.length) return;
    setSearchRaw(index);
    const hit = hits[((index % hits.length) + hits.length) % hits.length];
    lastJumpedHit.current = hit.id;
    void jump(hit.jumpTo);
  };

  // ---- deep link: open the chat on a specific message (notifications bell) ----
  const handledFocus = useRef<string | null>(null);
  const historyReady = !msgsLoading && !!page;
  useEffect(() => {
    if (!focusMessageId || !historyReady || handledFocus.current === focusMessageId) return;
    handledFocus.current = focusMessageId;
    void jump(focusMessageId).finally(() => onFocusHandled?.());
  }, [focusMessageId, historyReady, jump, onFocusHandled]);

  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchRaw(0);
    lastJumpedHit.current = null;
  }, []);

  // ---- permissions ----
  const canEdit = useCallback(
    (m: MessageDto) =>
      !m.isDeleted &&
      m.direction === "Outbound" &&
      !!m.senderUserId &&
      (m.senderUserId === myUserId || role === "Owner" || role === "Admin") &&
      !!caps?.canEditLocal &&
      !m.id.startsWith("temp-"),
    [caps?.canEditLocal, myUserId, role]
  );

  // ---- menu ----
  const openMenu = useCallback((message: MessageDto, x: number, y: number) => {
    if (message.id.startsWith("temp-")) return;
    setMenu({ message, x, y });
  }, []);

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const exitSelection = useCallback(() => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  }, []);

  const handleAction = (action: MenuAction) => {
    const m = menu?.message;
    setMenu(null);
    if (!m) return;
    switch (action) {
      case "reply":
        setEditing(null);
        setReply(m);
        break;
      case "pin":
        void actions.setPinned(m, true);
        break;
      case "unpin":
        void actions.setPinned(m, false);
        break;
      case "copy":
        void actions.copyText(m.content);
        break;
      case "forward":
        setForwardIds([m.id]);
        break;
      case "edit":
        setReply(null);
        setEditing(m);
        break;
      case "delete":
        setDeleteIds([m.id]);
        break;
      case "report":
        setReportMsg(m);
        break;
      case "select":
        setSelectionMode(true);
        setSelectedIds(new Set([m.id]));
        break;
    }
  };

  const handleReactFromMenu = (emoji: string) => {
    const m = menu?.message;
    setMenu(null);
    if (m) void actions.react(m, emoji);
  };

  const selectedMessages = useMemo(
    () => items.filter((m) => selectedIds.has(m.id)),
    [items, selectedIds]
  );

  const deleteTargets = useMemo(
    () => (deleteIds ?? []).map((id) => byId.get(id)).filter((m): m is MessageDto => !!m),
    [deleteIds, byId]
  );
  const canDeleteEveryone =
    !!caps?.canDeleteForCustomer &&
    deleteTargets.length > 0 &&
    deleteTargets.every((m) => m.direction === "Outbound" && !m.isDeleted);

  // Esc leaves selection / search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (selectionMode) exitSelection();
      else if (searchOpen) closeSearch();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeSearch, exitSelection, searchOpen, selectionMode]);

  // ---- loading / error shells ----
  if (convLoading) {
    return <div className="flex flex-1 items-center justify-center text-sm text-text-tertiary">{t("common.loading")}</div>;
  }
  if (convError || !conversation) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <p className="text-sm text-text-secondary">{t("chat.notFound")}</p>
        <button type="button" onClick={onBack} className="rounded-lg bg-surface-elevated px-3 py-1.5 text-xs font-medium">
          {t("chat.back")}
        </button>
      </div>
    );
  }

  const name = resolveDisplayName(conversation, t("list.unknownContact"));
  const pinnedLatest = pinned?.[0];
  const lastActivityAt = presence?.lastActivityAt ?? conversation.lastInboundAt;
  const subtitle = [
    t(`channels.${CHANNEL_LABEL_KEY[conversation.channel]}`),
    conversation.username ? `@${conversation.username.replace(/^@/, "")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  // ---- per-channel header icons (each channel looks like its own app) ----
  // Instagram: phone, video, info.  Telegram: search, phone, panel, more.  WhatsApp: video, phone, search, more.
  // Customers cannot be called through these channels: the call icons keep their native place but are inert.
  const hv: "ig" | "wa" | "tg" =
    conversation.channel === "Whatsapp" ? "wa" : conversation.channel === "Telegram" ? "tg" : "ig";
  const hBtn = "flex size-7 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary";
  const callIcon = (video: boolean) => (
    <span title={t("chat.callsUnavailable")} data-testid={video ? "header-video" : "header-phone"} className="inline-flex">
      <button
        type="button"
        disabled
        aria-label={t(video ? "chat.videoCall" : "chat.voiceCall")}
        className={cn(hBtn, "cursor-not-allowed opacity-40 hover:bg-transparent")}
      >
        {video ? <Video className="size-4" /> : <Phone className="size-4" />}
      </button>
    </span>
  );
  const searchBtn = (
    <button
      type="button"
      aria-label={t("chat.searchInChat")}
      aria-pressed={searchOpen}
      onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
      className={cn(hBtn, searchOpen && "bg-surface-elevated text-text-primary")}
    >
      <Search className="size-4" />
    </button>
  );
  const menuItem = "flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated";
  const moreBtn = (
    <div ref={moreRef} className="relative">
      <button
        type="button"
        aria-label={t("chat.more")}
        aria-expanded={moreOpen}
        onClick={() => setMoreOpen((v) => !v)}
        className={hBtn}
      >
        <MoreVertical className="size-4" />
      </button>
      {moreOpen && (
        <div className="absolute top-full right-0 z-30 mt-1 w-52 overflow-hidden rounded-[10px] border border-border-subtle bg-surface py-1 shadow-lg">
          {hv === "wa" && (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                onToggleDetails();
              }}
              className={menuItem}
            >
              <Info className="size-4" />
              {t("chat.details")}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMoreOpen(false);
              void updateConversation({ id: conversationId, body: { isArchived: !conversation.isArchived } });
            }}
            className={menuItem}
          >
            {conversation.isArchived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
            {conversation.isArchived ? t("chat.unarchive") : t("chat.archive")}
          </button>
          {conversation.assignedUserId === myUserId ? (
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false);
                void updateConversation({ id: conversationId, body: { clearAssignee: true } });
              }}
              className={menuItem}
            >
              <UserX className="size-4" />
              {t("chat.unassign")}
            </button>
          ) : (
            myUserId && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void updateConversation({ id: conversationId, body: { assignedUserId: myUserId } });
                }}
                className={menuItem}
              >
                <UserCheck className="size-4" />
                {t("chat.assignToMe")}
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
  const detailsBtn = (
    <button
      type="button"
      aria-label={t("chat.details")}
      aria-pressed={detailsOpen}
      onClick={onToggleDetails}
      className={cn(hBtn, detailsOpen && "bg-surface-elevated text-text-primary")}
    >
      {hv === "ig" ? <Info className="size-4" /> : <PanelRight className="size-4" />}
    </button>
  );
  const headerActions =
    hv === "ig" ? (
      <>
        {callIcon(false)}
        {callIcon(true)}
        {searchBtn}
        {moreBtn}
        {detailsBtn}
      </>
    ) : hv === "tg" ? (
      <>
        {searchBtn}
        {callIcon(false)}
        {detailsBtn}
        {moreBtn}
      </>
    ) : (
      <>
        {callIcon(true)}
        {callIcon(false)}
        {searchBtn}
        {moreBtn}
      </>
    );

  return (
    <div
      className="flex min-w-0 flex-1 flex-col bg-background"
      data-testid="chat-panel"
      data-channel={conversation.channel}
    >
      {/* Header */}
      <header className="flex h-12 shrink-0 items-center gap-2.5 border-b border-border-subtle bg-surface px-3 md:px-4">
        <button
          type="button"
          aria-label={t("chat.back")}
          onClick={onBack}
          className="flex size-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated md:hidden"
        >
          <ArrowLeft className="size-5" />
        </button>
        <ChatAvatar name={name} src={conversation.avatarUrl} size={30} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-[14px] font-semibold text-text-primary" data-testid="chat-title">
              {name}
            </h2>
            <ChannelCode channel={conversation.channel} />
            {conversation.isVerified && <span className="text-xs text-accent-secondary">✔</span>}
          </div>
          <p className="truncate text-[11px] text-text-secondary" data-testid="chat-subtitle">
            {typingUsers.length ? (
              <span className="text-accent-secondary" data-testid="typing-indicator">
                {t("chat.typing", { name: typingUsers.join(", ") })}
              </span>
            ) : (
              <>
            {presence?.supported && presence.isOnline ? (
              <span className="text-success" data-testid="presence-online">
                {t("chat.online")}
              </span>
            ) : presence?.supported && presence.lastSeenAt ? (
              t("chat.lastSeen", { time: formatListTime(presence.lastSeenAt, locale, t("time.yesterday")) })
            ) : (
              <>
                {subtitle}
                {lastActivityAt
                  ? ` · ${t("chat.lastWrote", { time: formatListTime(lastActivityAt, locale, t("time.yesterday")) })}`
                  : ""}
              </>
            )}
              </>
            )}
          </p>
        </div>

        {headerActions}
      </header>

      {/* In-chat search (server-side, whole conversation) */}
      {searchOpen && (
        <div className="border-b border-border-subtle bg-surface" data-testid="chat-search">
          <div className="flex items-center gap-2 px-4 py-2">
            <Search className="size-4 text-text-tertiary" />
            <input
              autoFocus
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchRaw(0);
                lastJumpedHit.current = null;
                setHitsOpen(true);
              }}
              onFocus={() => setHitsOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && hits.length) {
                  e.preventDefault();
                  goToHit(e.shiftKey ? searchIdx - 1 : searchIdx + 1);
                }
              }}
              placeholder={t("chat.searchPlaceholder")}
              aria-label={t("chat.searchInChat")}
              className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-text-tertiary focus:outline-none"
            />
            {searchQuery.trim() && (
              <>
                <span className="text-xs text-text-tertiary" data-testid="search-count">
                  {searching && !hits.length ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : hits.length ? (
                    `${searchIdx + 1}/${hits.length}${hasMoreHits ? "+" : ""}`
                  ) : (
                    t("chat.noMatches")
                  )}
                </span>
                <button
                  type="button"
                  aria-label={t("chat.prev")}
                  disabled={!hits.length}
                  onClick={() => goToHit(searchIdx - 1)}
                  className="text-text-secondary disabled:opacity-40"
                >
                  <ChevronUp className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={t("chat.next")}
                  disabled={!hits.length}
                  onClick={() => goToHit(searchIdx + 1)}
                  className="text-text-secondary disabled:opacity-40"
                >
                  <ChevronDown className="size-4" />
                </button>
              </>
            )}
            <button type="button" aria-label={t("common.close")} onClick={closeSearch}>
              <X className="size-4 text-text-tertiary" />
            </button>
          </div>
          {hits.length > 0 && hitsOpen && (
            <ul
              className="max-h-56 divide-y divide-border-subtle overflow-y-auto border-t border-border-subtle"
              data-testid="search-hits"
            >
              {hits.map((h, i) => (
                <li key={h.id}>
                  <button
                    type="button"
                    data-testid="search-hit"
                    onClick={() => {
                      setHitsOpen(false);
                      goToHit(i);
                    }}
                    className={cn(
                      "flex w-full flex-col gap-0.5 px-4 py-2 text-left hover:bg-surface-elevated",
                      i === searchIdx && "bg-surface-elevated"
                    )}
                  >
                    <span className="flex items-center justify-between gap-2 text-[11px] text-text-tertiary">
                      <span className="truncate font-medium text-text-secondary">
                        {h.senderName ?? (h.direction === "Outbound" ? t("list.you") : name)}
                      </span>
                      <span className="shrink-0">{formatListTime(h.timestamp, locale, t("time.yesterday"))}</span>
                    </span>
                    <span className="line-clamp-2 text-xs text-text-primary">
                      {h.content || (h.hasAttachments ? t("chat.resultAttachment") : "")}
                    </span>
                  </button>
                </li>
              ))}
              {hasMoreHits && (
                <li>
                  <button
                    type="button"
                    disabled={loadingMoreHits}
                    onClick={() => void showMoreHits()}
                    className="w-full px-4 py-2 text-xs font-medium text-accent-secondary hover:bg-surface-elevated disabled:opacity-60"
                  >
                    {loadingMoreHits ? (
                      <Loader2 className="mx-auto size-3.5 animate-spin" />
                    ) : (
                      t("chat.loadMoreResults")
                    )}
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      )}

      {/* Pinned bar */}
      {pinnedLatest && (
        <div
          data-testid="pinned-bar"
          className="flex items-center gap-3 border-b border-border-subtle bg-surface px-4 py-1.5"
        >
          <button
            type="button"
            onClick={() => void jump(pinnedLatest.id)}
            className="flex min-w-0 flex-1 items-center gap-3 border-l-2 pl-2 text-left"
            style={{ borderColor: theme.accent }}
          >
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold" style={{ color: theme.accent }}>
                {t("chat.pinnedMessage")}
                {pinned && pinned.length > 1 ? ` · ${pinned.length}` : ""}
              </span>
              <span className="block truncate text-xs text-text-secondary">
                {pinnedLatest.content || t("message.attachment")}
              </span>
            </span>
          </button>
          <button
            type="button"
            aria-label={t("menu.unpin")}
            onClick={() => void actions.setPinned(pinnedLatest, false)}
            className="text-text-tertiary hover:text-text-primary"
          >
            <Pin className="size-4 -rotate-45" />
          </button>
        </div>
      )}

      <MessageList
        ref={listRef}
        conversationId={conversationId}
        page={page}
        isLoading={msgsLoading}
        isError={msgsError}
        onRetry={refetch}
        theme={theme}
        channel={conversation.channel}
        peerName={name}
        peerAvatarUrl={conversation.avatarUrl}
        canReply={!!caps?.canReply}
        onReply={(m) => {
          setEditing(null);
          setReply(m);
        }}
        canReact={!!caps?.canReact}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        searchQuery={searchQuery.trim()}
        focus={focus}
        onJumpTo={(id) => void jump(id)}
        onJumpToLatest={() => void jumpToLatest()}
        onAtBottomChange={setAtBottom}
        onOpenMenu={openMenu}
        onToggleSelect={toggleSelect}
        onToggleReaction={(m, e) => void actions.react(m, e)}
      />

      {/* Selection bar */}
      {selectionMode ? (
        <div
          data-testid="selection-bar"
          className="flex items-center gap-2 border-t border-border-subtle bg-surface px-4 py-3"
        >
          <button type="button" aria-label={t("common.cancel")} onClick={exitSelection}>
            <X className="size-5 text-text-secondary" />
          </button>
          <span className="flex-1 text-sm font-medium">{t("select.count", { count: selectedIds.size })}</span>
          {caps?.canForward && (
            <button
              type="button"
              disabled={!selectedIds.size}
              onClick={() => setForwardIds(selectedMessages.map((m) => m.id))}
              className="flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium hover:bg-fill disabled:opacity-40"
            >
              <CornerUpRight className="size-4" />
              {t("menu.forward")}
            </button>
          )}
          <button
            type="button"
            disabled={!selectedIds.size}
            onClick={() => {
              const text = selectedMessages.map((m) => m.content).filter(Boolean).join("\n");
              if (text) void actions.copyText(text);
            }}
            className="flex items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-xs font-medium hover:bg-fill disabled:opacity-40"
          >
            <Copy className="size-4" />
            {t("menu.copy")}
          </button>
          {(caps?.canDeleteLocal || caps?.canDeleteForCustomer) && (
            <button
              type="button"
              disabled={!selectedIds.size}
              onClick={() => setDeleteIds(selectedMessages.map((m) => m.id))}
              className="flex items-center gap-1.5 rounded-lg bg-danger-bg px-3 py-2 text-xs font-medium text-danger hover:bg-danger/25 disabled:opacity-40"
            >
              <Trash2 className="size-4" />
              {t("menu.delete")}
            </button>
          )}
        </div>
      ) : (
        <>
          {aiEnabled && conversation.canSend !== false && lastIsInbound && !page?.hasNewer && (
            <AiSuggestCard
              conversationId={conversationId}
              lastInboundId={lastInbound?.id ?? null}
              theme={theme}
              onInsert={(text) => setAiInsert({ text, token: Date.now() })}
            />
          )}
          <Composer
            conversation={conversation}
            capabilities={caps}
            theme={theme}
            replyTo={reply}
            editing={editing}
            insertText={aiInsert}
            onCancelReply={() => setReply(null)}
            onCancelEdit={() => setEditing(null)}
            onSubmitEdit={actions.edit}
          />
        </>
      )}

      {menu && (
        <MessageContextMenu
          message={menu.message}
          x={menu.x}
          y={menu.y}
          capabilities={caps}
          canEdit={canEdit(menu.message)}
          onClose={() => setMenu(null)}
          onReact={handleReactFromMenu}
          onAction={handleAction}
        />
      )}

      <ForwardDialog
        open={!!forwardIds}
        count={forwardIds?.length ?? 0}
        excludeConversationId={conversationId}
        onOpenChange={(o) => !o && setForwardIds(null)}
        onForward={async (targets) => {
          const ok = await actions.forward(forwardIds ?? [], targets);
          if (ok) exitSelection();
          return ok;
        }}
      />
      <DeleteDialog
        open={!!deleteIds}
        count={deleteIds?.length ?? 0}
        canDeleteLocal={!!caps?.canDeleteLocal}
        canDeleteForEveryone={canDeleteEveryone}
        noUnsendChannel={
          conversation.channel === "Instagram" || conversation.channel === "Whatsapp"
            ? t(`channels.${CHANNEL_LABEL_KEY[conversation.channel]}`)
            : null
        }
        onOpenChange={(o) => !o && setDeleteIds(null)}
        onDelete={async (scope) => {
          const ok = await actions.remove(deleteIds ?? [], scope);
          if (ok) exitSelection();
          return ok;
        }}
      />
      <ReportDialog
        open={!!reportMsg}
        onOpenChange={(o) => !o && setReportMsg(null)}
        onReport={(reason, block) => actions.report(reportMsg!.id, reason, block)}
      />
    </div>
  );
}
