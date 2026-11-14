"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { MessagesSquare } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useGetUnreadCountsQuery } from "@/lib/api/conversations.api";
import { TAB_CHANNELS } from "@/lib/chat/channels";
import type { ChatChannel } from "@/lib/chat/types";
import { EmailComposeSheet } from "@/components/email/email-compose-sheet";
import { cn } from "@/lib/utils";
import { ChannelTabs } from "./channel-tabs";
import { ChatPanel } from "./chat-panel";
import { DetailsPanel } from "./details-panel";
import { useGetConversationQuery } from "@/lib/api/conversations.api";
import { onChatDeleted } from "@/lib/chat/deleted-chats";
import { ConversationList } from "./conversation-list";

const ALL_CHANNELS: ChatChannel[] = [...TAB_CHANNELS, "Sms"];

function isChannel(v: string | null): v is ChatChannel {
  return !!v && (ALL_CHANNELS as string[]).includes(v);
}

export function CommunicationsContent() {
  const t = useTranslations("chat");
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  // AI email drafts link here with ?subject=&body=&contactId= to open the composer.
  const prefillContactId = searchParams.get("contactId") ?? "";
  const prefillSubject = searchParams.get("subject") ?? "";
  const prefillBody = searchParams.get("body") ?? "";
  const hasEmailPrefill = !!(prefillSubject || prefillBody);
  const [emailSheetOpen, setEmailSheetOpen] = useState(hasEmailPrefill);

  const urlChannel = searchParams.get("channel");
  const activeId = searchParams.get("c");
  // Notification deep link: ?c=<conversation>&message=<id> opens the chat scrolled to that message.
  const focusMessageId = searchParams.get("message");
  // AI Hub smart reply: ?c=<conversation>&draft=<text> puts the reply into the composer.
  const draft = searchParams.get("draft");

  const { data: counts, isError: countsFailed } = useGetUnreadCountsQuery();

  const channel: ChatChannel | null = isChannel(urlChannel) ? urlChannel : null;

  const setParams = useCallback(
    (next: { channel?: ChatChannel; c?: string | null }) => {
      const params = new URLSearchParams(searchParams.toString());
      ["subject", "body", "contactId", "message", "draft"].forEach((k) => params.delete(k));
      if (next.channel) params.set("channel", next.channel);
      if (next.c === null) params.delete("c");
      else if (next.c) params.set("c", next.c);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

  const handleChannelChange = useCallback(
    (ch: ChatChannel) => setParams({ channel: ch, c: null }),
    [setParams]
  );
  const handleSelect = useCallback(
    (id: string) => setParams({ channel: channel ?? undefined, c: id }),
    [channel, setParams]
  );

  useEffect(() => {
    if (hasEmailPrefill) setParams({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // No ?channel= yet: open the first tab that has unread messages (else Instagram,
  // the first tab of the design) and keep it in the URL.
  useEffect(() => {
    if (channel) return;
    if (counts) {
      const withUnread = TAB_CHANNELS.find(
        (ch) => (counts.channels.find((c) => c.channel === ch)?.unreadCount ?? 0) > 0
      );
      setParams({ channel: withUnread ?? TAB_CHANNELS[0] });
    } else if (countsFailed) {
      setParams({ channel: TAB_CHANNELS[0] });
    }
  }, [channel, counts, countsFailed, setParams]);

  const themeKey = channel ?? "none";
  const [detailsOverlay, setDetailsOverlay] = useState(false);
  const [detailsCollapsed, setDetailsCollapsed] = useState(false);
  const { data: activeConversation } = useGetConversationQuery(activeId ?? "", { skip: !activeId });

  // The open chat was deleted (by us or a colleague): close it instead of showing / refetching a dead chat.
  useEffect(
    () =>
      onChatDeleted((deletedId) => {
        if (deletedId === activeId) setParams({ channel: channel ?? undefined, c: null });
      }),
    [activeId, channel, setParams]
  );
  const toggleDetails = () => {
    if (window.matchMedia("(min-width: 1280px)").matches) setDetailsCollapsed((v) => !v);
    else setDetailsOverlay((v) => !v);
  };

  return (
    <div
      className="-m-4 flex h-[calc(100vh-4.5rem)] min-h-[560px] flex-col overflow-hidden bg-surface md:-m-8"
      data-channel={themeKey}
    >
      {channel ? (
        <ChannelTabs active={channel} onChange={handleChannelChange} />
      ) : (
        <div className="h-[49px] border-b border-border-subtle" />
      )}

      <div className="relative flex min-h-0 flex-1 divide-x divide-border-subtle">
        {channel && (
          <div
            className={cn(
              "min-h-0 w-full shrink-0 md:w-[300px] xl:w-[320px]",
              activeId ? "hidden md:block" : "block"
            )}
          >
            <ConversationList
              channel={channel}
              activeId={activeId}
              onSelect={handleSelect}
              onActiveDeleted={() => setParams({ channel: channel ?? undefined, c: null })}
            />
          </div>
        )}

        <div className={cn("min-w-0 flex-1 bg-background", activeId ? "flex" : "hidden md:flex")}>
          {activeId ? (
            <ChatPanel
              key={activeId}
              conversationId={activeId}
              focusMessageId={focusMessageId}
              initialDraft={draft}
              onFocusHandled={() => setParams({})}
              onBack={() => setParams({ c: null })}
              onToggleDetails={toggleDetails}
              detailsOpen={detailsOverlay || !detailsCollapsed}
            />
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-surface-elevated text-text-tertiary">
                <MessagesSquare className="size-6" />
              </div>
              <p className="text-sm text-text-secondary">{t("chat.selectConversation")}</p>
            </div>
          )}
        </div>
        {activeId && activeConversation && (
          <div
            className={cn(
              "min-h-0 border-l border-border-subtle bg-surface",
              detailsOverlay ? "absolute inset-y-0 right-0 z-20 block w-full md:w-[360px]" : "hidden",
              detailsCollapsed ? "xl:hidden" : "xl:static xl:z-auto xl:block xl:w-[320px] xl:shrink-0"
            )}
          >
            <DetailsPanel
              conversation={activeConversation}
              onClose={() => (window.matchMedia("(min-width: 1280px)").matches ? setDetailsCollapsed(true) : setDetailsOverlay(false))}
            />
          </div>
        )}
      </div>

      <EmailComposeSheet
        open={emailSheetOpen}
        onOpenChange={setEmailSheetOpen}
        defaultContactId={prefillContactId || undefined}
        defaultSubject={prefillSubject || undefined}
        defaultBody={prefillBody || undefined}
      />
    </div>
  );
}
