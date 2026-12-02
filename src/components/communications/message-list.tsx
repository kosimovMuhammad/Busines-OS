"use client";

import {
  Fragment,
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, Loader2 } from "lucide-react";
import { useLazyGetMessagesQuery } from "@/lib/api/messages.api";
import type { ChannelTheme } from "@/lib/chat/channels";
import { dayKey, formatGroupTime, formatShortAgo } from "@/lib/chat/format";
import type { ChatChannel, MessageDto, MessagePageDto } from "@/lib/chat/types";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { MessageBubble } from "./message-bubble";

const GROUP_GAP_MS = 5 * 60 * 1000;
// Instagram shows a centered time between conversation bursts, not a pill per day.
const TIME_SEPARATOR_GAP_MS = 30 * 60 * 1000;

function needsSeparator(prev: MessageDto | undefined, m: MessageDto): boolean {
  if (!prev) return true;
  return (
    dayKey(prev.timestamp) !== dayKey(m.timestamp) ||
    new Date(m.timestamp).getTime() - new Date(prev.timestamp).getTime() >= TIME_SEPARATOR_GAP_MS
  );
}

function sameGroup(a: MessageDto, b: MessageDto): boolean {
  return (
    a.direction === b.direction &&
    a.senderUserId === b.senderUserId &&
    dayKey(a.timestamp) === dayKey(b.timestamp) &&
    Math.abs(new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()) < GROUP_GAP_MS
  );
}

export type MessageListHandle = {
  /** Scrolls a loaded message into view and flashes it. */
  scrollToMessage: (id: string) => void;
  scrollToBottom: () => void;
};

type MessageListProps = {
  conversationId: string;
  page: MessagePageDto | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  theme: ChannelTheme;
  channel: ChatChannel;
  peerName: string;
  peerAvatarUrl: string | null;
  canReact: boolean;
  canReply: boolean;
  onReply: (message: MessageDto) => void;
  selectionMode: boolean;
  selectedIds: Set<string>;
  searchQuery: string;
  /** Scroll to + flash this message once rendered (a new token re-triggers it). */
  focus?: { id: string; token: number } | null;
  /** Reply quotes / pinned bar: the parent loads the message window when it is not rendered. */
  onJumpTo: (id: string) => void;
  onJumpToLatest: () => void;
  onAtBottomChange: (atBottom: boolean) => void;
  onOpenMenu: (message: MessageDto, x: number, y: number) => void;
  onToggleSelect: (id: string) => void;
  onToggleReaction: (message: MessageDto, emoji: string) => void;
};

// Mounted once per conversation (the parent is keyed by conversation id), so all
// per-conversation state (scroll position, flash) starts fresh.
export const MessageList = forwardRef<MessageListHandle, MessageListProps>(function MessageList(
  {
    conversationId,
    page,
    isLoading,
    isError,
    onRetry,
    theme,
    channel,
    peerName,
    peerAvatarUrl,
    canReact,
    canReply,
    onReply,
    selectionMode,
    selectedIds,
    searchQuery,
    focus,
    onJumpTo,
    onJumpToLatest,
    onAtBottomChange,
    onOpenMenu,
    onToggleSelect,
    onToggleReaction,
  },
  ref
) {
  const t = useTranslations("chat");
  const locale = useLocale();
  const items = useMemo(() => page?.items ?? [], [page]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const prevHeightRef = useRef<number | null>(null);
  const initialScrollDone = useRef(false);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);

  const [loadOlder, { isFetching: loadingOlder }] = useLazyGetMessagesQuery();
  const [loadNewer, { isFetching: loadingNewer }] = useLazyGetMessagesQuery();

  const lastId = items[items.length - 1]?.id;
  const lastDirection = items[items.length - 1]?.direction;

  useImperativeHandle(
    ref,
    () => ({
      scrollToMessage: (id: string) => {
        const node = document.getElementById(`msg-${id}`);
        if (!node) return;
        node.scrollIntoView({ block: "center", behavior: "smooth" });
        setFlashId(id);
        if (flashTimer.current) clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setFlashId(null), 1600);
      },
      scrollToBottom: () => {
        const el = scrollRef.current;
        if (el) el.scrollTo({ top: el.scrollHeight });
      },
    }),
    []
  );

  // A jump (search hit / pinned / reply quote) that loaded a new window: centre the target.
  useEffect(() => {
    if (!focus) return;
    const raf = requestAnimationFrame(() => {
      const node = document.getElementById(`msg-${focus.id}`);
      if (!node) return;
      node.scrollIntoView({ block: "center" });
      setFlashId(focus.id);
      if (flashTimer.current) clearTimeout(flashTimer.current);
      flashTimer.current = setTimeout(() => setFlashId(null), 1600);
    });
    return () => cancelAnimationFrame(raf);
  }, [focus]);

  useEffect(
    () => () => {
      if (flashTimer.current) clearTimeout(flashTimer.current);
    },
    []
  );

  // Initial position: bottom of the conversation.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || !items.length || initialScrollDone.current) return;
    el.scrollTop = el.scrollHeight;
    initialScrollDone.current = true;
  }, [items.length]);

  // Restore position after older messages were prepended.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && prevHeightRef.current !== null) {
      el.scrollTop += el.scrollHeight - prevHeightRef.current;
      prevHeightRef.current = null;
    }
  }, [items.length]);

  // A new message at the bottom: follow it if the user was already there (or sent it).
  const prevLastId = useRef<string | undefined>(undefined);
  const wasWindowed = useRef(false);
  const windowed = !!page?.hasNewer;
  useEffect(() => {
    // Paging through / leaving a jumped window must not drag the view to the bottom.
    const skip = windowed || wasWindowed.current;
    wasWindowed.current = windowed;
    if (!skip && prevLastId.current && lastId && prevLastId.current !== lastId) {
      const el = scrollRef.current;
      if (el && (atBottomRef.current || lastDirection === "Outbound")) {
        el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      }
    }
    prevLastId.current = lastId;
  }, [lastId, lastDirection, windowed]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    if (nearBottom !== atBottomRef.current) {
      atBottomRef.current = nearBottom;
      setAtBottom(nearBottom);
      onAtBottomChange(nearBottom);
    }
    if (el.scrollTop < 120 && page?.hasMore && page.nextBefore && !loadingOlder) {
      prevHeightRef.current = el.scrollHeight;
      loadOlder({ conversationId, before: page.nextBefore });
    }
    if (nearBottom && page?.hasNewer && page.nextAfter && !loadingNewer) {
      loadNewer({ conversationId, after: page.nextAfter });
    }
  }, [conversationId, loadNewer, loadOlder, loadingNewer, loadingOlder, onAtBottomChange, page]);

  // "Seen just now" / "Delivered" under the newest outgoing message.
  const lastOutbound = useMemo(() => {
    for (let i = items.length - 1; i >= 0; i--) if (items[i].direction === "Outbound" && !items[i].isDeleted) return items[i];
    return null;
  }, [items]);
  const statusFor = (m: MessageDto): string | null => {
    if (!lastOutbound || m.id !== lastOutbound.id) return null;
    if (m.status === "Read") {
      const ago = formatShortAgo(m.readAt, {
        now: t("list.ago.now"),
        min: t("list.ago.min"),
        hour: t("list.ago.hour"),
        day: t("list.ago.day"),
        week: t("list.ago.week"),
      });
      return ago === t("list.ago.now") || !ago ? t("message.seenNow") : t("message.seen", { time: ago });
    }
    if (m.status === "Delivered") return t("message.delivered");
    if (m.status === "Sent") return t("message.sentStatus");
    if (m.status === "Queued") return t("message.sending");
    return null;
  };

  const labels = useMemo(
    () => ({ today: t("time.today"), yesterday: t("time.yesterday") }),
    [t]
  );

  if (isLoading) {
    return (
      <div className="flex-1 space-y-3 overflow-hidden p-6">
        {[60, 40, 70, 30, 55].map((w, i) => (
          <div key={i} className={cn("flex", i % 2 ? "justify-end" : "justify-start")}>
            <Skeleton className="h-9 rounded-[10px]" style={{ width: `${w}%`, maxWidth: 380 }} />
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-sm text-text-secondary">{t("chat.loadError")}</p>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-surface-elevated px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-border-subtle"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="chat-wallpaper-frame relative isolate min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        data-testid="message-scroll"
        className="chat-wallpaper h-full overflow-y-auto overscroll-contain py-3 [scrollbar-width:thin] [scrollbar-color:var(--border-subtle)_transparent]"
      >
        {loadingOlder && (
          <div className="flex justify-center py-2">
            <Loader2 className="size-4 animate-spin text-text-tertiary" />
          </div>
        )}
        {items.length === 0 && (
          <p className="py-16 text-center text-sm text-text-tertiary">{t("chat.noMessages")}</p>
        )}
        {items.map((m, i) => {
          const prev = items[i - 1];
          const next = items[i + 1];
          const newSep = needsSeparator(prev, m);
          return (
            <Fragment key={m.id}>
              {newSep && (
                <div className="my-4 flex justify-center">
                  <span className="text-xs font-medium text-text-secondary" data-testid="time-separator">
                    {formatGroupTime(m.timestamp, locale, labels)}
                  </span>
                </div>
              )}
              <MessageBubble
                message={m}
                theme={theme}
                channel={channel}
                peerName={peerName}
                peerAvatarUrl={peerAvatarUrl}
                isFirstInGroup={!prev || newSep || !sameGroup(prev, m)}
                isLastInGroup={!next || needsSeparator(m, next) || !sameGroup(m, next)}
                selectionMode={selectionMode}
                selected={selectedIds.has(m.id)}
                canReact={canReact}
                canReply={canReply}
                flash={flashId === m.id}
                searchQuery={searchQuery}
                statusLine={statusFor(m)}
                onOpenMenu={onOpenMenu}
                onToggleSelect={onToggleSelect}
                onToggleReaction={onToggleReaction}
                onReply={onReply}
                onJumpTo={onJumpTo}
              />
            </Fragment>
          );
        })}
      </div>

      {(!atBottom || windowed) && (
        <button
          type="button"
          aria-label={t(windowed ? "chat.jumpToLatest" : "chat.scrollToBottom")}
          data-testid="scroll-bottom"
          onClick={() =>
            windowed
              ? onJumpToLatest()
              : scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" })
          }
          className="absolute right-4 bottom-4 flex size-9 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-text-secondary shadow-lg hover:text-text-primary"
        >
          <ArrowDown className="size-4" />
        </button>
      )}
    </div>
  );
});
