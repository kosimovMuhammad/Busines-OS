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
  MoreVertical,
  PanelRight,
  Pin,
  Search,
  Trash2,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import {
  useGetConversationQuery,
  useMarkConversationReadMutation,
  useUpdateConversationMutation,
} from "@/lib/api/conversations.api";
import { useGetMessagesQuery, useGetPinnedMessagesQuery } from "@/lib/api/messages.api";
import { useGetChannelCapabilitiesQuery } from "@/lib/api/capabilities.api";
import { useAiFeatureEnabled } from "@/lib/hooks/useAiFeatureEnabled";
import { useAppSelector } from "@/store/hooks";
import { selectUserId, selectUserRole } from "@/store/authSelectors";
import { CHANNEL_LABEL_KEY, CHANNEL_THEME, resolveDisplayName } from "@/lib/chat/channels";
import { formatListTime } from "@/lib/chat/format";
import type { MessageDto } from "@/lib/chat/types";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { joinChatConversation } from "@/lib/chat/connection";
import { useTypingUsers } from "@/lib/chat/typing";
import { cn } from "@/lib/utils";
import { AiSuggestCard } from "./ai-suggest-card";
import { CallButton } from "./call-ui";
import { ChatAvatar } from "./chat-avatar";
import { Composer } from "./composer";
import { MessageContextMenu, type MenuAction } from "./message-context-menu";
import { DeleteDialog, ForwardDialog, ReportDialog } from "./message-dialogs";
import { MessageList, type MessageListHandle } from "./message-list";
import { useMessageActions } from "./use-message-actions";

export function ChatPanel({
  conversationId,
  onBack,
  onToggleDetails,
  detailsOpen,
}: {
  conversationId: string;
  onBack: () => void;
  onToggleDetails: () => void;
  detailsOpen: boolean;
}) {
  const t = useTranslations("chat");
  const locale = useLocale();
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
  const [aiInsert, setAiInsert] = useState<{ text: string; token: number } | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  // null = the last (newest) match; otherwise an index that wraps around.
  const [searchRaw, setSearchRaw] = useState<number | null>(null);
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
    if (!newestId || !atBottom || (conversation?.unreadCount ?? 0) <= 0) return;
    if (document.visibilityState !== "visible") return;
    if (markedFor.current === newestId) return;
    markedFor.current = newestId;
    void markRead({ id: conversationId, messageId: newestId });
  }, [atBottom, conversation?.unreadCount, conversationId, markRead, newestId]);

  // ---- search in loaded messages ----
  const matches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return items.filter((m) => !m.isDeleted && m.content.toLowerCase().includes(q)).map((m) => m.id);
  }, [items, searchQuery]);

  const jump = useCallback((id: string) => listRef.current?.scrollToMessage(id), []);

  const searchIdx = matches.length
    ? searchRaw === null
      ? matches.length - 1
      : ((searchRaw % matches.length) + matches.length) % matches.length
    : 0;
  const currentMatch = matches[searchIdx];
  useEffect(() => {
    if (currentMatch) jump(currentMatch);
  }, [currentMatch, jump]);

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
      else if (searchOpen) {
        setSearchOpen(false);
        setSearchQuery("");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exitSelection, searchOpen, selectionMode]);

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
  const subtitle = [
    t(`channels.${CHANNEL_LABEL_KEY[conversation.channel]}`),
    conversation.username ? `@${conversation.username.replace(/^@/, "")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div
      className="flex min-w-0 flex-1 flex-col bg-background"
      data-testid="chat-panel"
      data-channel={conversation.channel}
    >
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-border-subtle bg-surface px-3 py-2.5 md:px-4">
        <button
          type="button"
          aria-label={t("chat.back")}
          onClick={onBack}
          className="flex size-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated md:hidden"
        >
          <ArrowLeft className="size-5" />
        </button>
        <ChatAvatar name={name} src={conversation.avatarUrl} size={38} channel={conversation.channel} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h2 className="truncate text-sm font-semibold text-text-primary" data-testid="chat-title">
              {name}
            </h2>
            {conversation.isVerified && <span className="text-xs text-accent-secondary">✔</span>}
          </div>
          <p className="truncate text-xs text-text-tertiary" data-testid="chat-subtitle">
            {typingUsers.length ? (
              <span className="text-accent-secondary" data-testid="typing-indicator">
                {t("chat.typing", { name: typingUsers.join(", ") })}
              </span>
            ) : (
              <>
            {subtitle}
            {conversation.lastInboundAt
              ? ` · ${t("chat.lastActive", { time: formatListTime(conversation.lastInboundAt, locale, t("time.yesterday")) })}`
              : ""}
              </>
            )}
          </p>
        </div>

        <CallButton />
        <button
          type="button"
          aria-label={t("chat.searchInChat")}
          aria-pressed={searchOpen}
          onClick={() => {
            setSearchOpen((v) => !v);
            setSearchQuery("");
          }}
          className={cn(
            "flex size-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated",
            searchOpen && "bg-surface-elevated text-text-primary"
          )}
        >
          <Search className="size-[18px]" />
        </button>

        <div ref={moreRef} className="relative">
          <button
            type="button"
            aria-label={t("chat.more")}
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((v) => !v)}
            className="flex size-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated"
          >
            <MoreVertical className="size-[18px]" />
          </button>
          {moreOpen && (
            <div className="absolute top-full right-0 z-30 mt-1 w-52 overflow-hidden rounded-xl border border-border-subtle bg-surface py-1 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void updateConversation({
                    id: conversationId,
                    body: { isArchived: !conversation.isArchived },
                  });
                }}
                className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated"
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
                  className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated"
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
                    className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated"
                  >
                    <UserCheck className="size-4" />
                    {t("chat.assignToMe")}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={t("chat.details")}
          aria-pressed={detailsOpen}
          onClick={onToggleDetails}
          className={cn(
            "flex size-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated",
            detailsOpen && "bg-surface-elevated text-text-primary"
          )}
        >
          <PanelRight className="size-[18px]" />
        </button>
      </header>

      {/* In-chat search */}
      {searchOpen && (
        <div className="flex items-center gap-2 border-b border-border-subtle bg-surface px-4 py-2">
          <Search className="size-4 text-text-tertiary" />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchRaw(null);
            }}
            placeholder={t("chat.searchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-text-tertiary focus:outline-none"
          />
          {searchQuery.trim() && (
            <>
              <span className="text-xs text-text-tertiary">
                {matches.length ? `${searchIdx + 1}/${matches.length}` : t("chat.noMatches")}
              </span>
              <button
                type="button"
                aria-label="previous"
                disabled={!matches.length}
                onClick={() => setSearchRaw(searchIdx - 1)}
                className="text-text-secondary disabled:opacity-40"
              >
                <ChevronUp className="size-4" />
              </button>
              <button
                type="button"
                aria-label="next"
                disabled={!matches.length}
                onClick={() => setSearchRaw(searchIdx + 1)}
                className="text-text-secondary disabled:opacity-40"
              >
                <ChevronDown className="size-4" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-label={t("common.close")}
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery("");
            }}
          >
            <X className="size-4 text-text-tertiary" />
          </button>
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
            onClick={() => jump(pinnedLatest.id)}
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
        canReact={!!caps?.canReact}
        selectionMode={selectionMode}
        selectedIds={selectedIds}
        searchQuery={searchQuery.trim()}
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
              className="flex items-center gap-1.5 rounded-lg bg-surface-elevated px-3 py-2 text-xs font-medium hover:bg-border-subtle disabled:opacity-40"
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
            className="flex items-center gap-1.5 rounded-lg bg-surface-elevated px-3 py-2 text-xs font-medium hover:bg-border-subtle disabled:opacity-40"
          >
            <Copy className="size-4" />
            {t("menu.copy")}
          </button>
          {(caps?.canDeleteLocal || caps?.canDeleteForCustomer) && (
            <button
              type="button"
              disabled={!selectedIds.size}
              onClick={() => setDeleteIds(selectedMessages.map((m) => m.id))}
              className="flex items-center gap-1.5 rounded-lg bg-danger/15 px-3 py-2 text-xs font-medium text-danger hover:bg-danger/25 disabled:opacity-40"
            >
              <Trash2 className="size-4" />
              {t("menu.delete")}
            </button>
          )}
        </div>
      ) : (
        <>
          {aiEnabled && lastIsInbound && (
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
