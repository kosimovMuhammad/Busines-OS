"use client";

import { useLocale, useTranslations } from "next-intl";
import { Phone, Video } from "lucide-react";
import { useGetUsersPresenceQuery } from "@/lib/api/conversations.api";
import { useCall } from "@/lib/calls/call-store";
import { formatListTime } from "@/lib/chat/format";
import { useAppSelector } from "@/store/hooks";
import { selectUserId } from "@/store/authSelectors";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

/** Live presence of one colleague (GET /presence/users, kept fresh by the PresenceChanged hub event). */
export function useColleaguePresence(userId: string) {
  const { data } = useGetUsersPresenceQuery();
  const p = data?.find((u) => u.userId === userId);
  return { known: !!p, isOnline: !!p?.isOnline, lastSeenAt: p?.lastSeenAt ?? null };
}

/**
 * Phone / video buttons for ONE colleague (their profile, the team list, a colleague chat header).
 * Online -> the call starts; offline -> both buttons are disabled with an "Offline · last seen ..." tooltip
 * and no call is started. You cannot call yourself.
 */
export function CallButtons({
  userId,
  name,
  size = 32,
  className,
}: {
  userId: string;
  name: string;
  size?: number;
  className?: string;
}) {
  const t = useTranslations("chat.calls");
  const locale = useLocale();
  const call = useCall();
  const myId = useAppSelector(selectUserId);
  const { isOnline, lastSeenAt } = useColleaguePresence(userId);
  if (!call || userId === myId) return null;

  const busy = call.state.phase !== "idle";
  const disabled = !isOnline || busy;
  const offlineText = lastSeenAt
    ? t("offlineSince", { time: formatListTime(lastSeenAt, locale, "—") })
    : t("offline");

  const btn = (video: boolean) => {
    const label = t(video ? "callVideo" : "callVoice");
    const button = (
      <button
        type="button"
        aria-label={`${label}: ${name}`}
        data-testid={video ? `call-video-${userId}` : `call-voice-${userId}`}
        disabled={disabled}
        onClick={() => void call.startCall(userId, name, video)}
        style={{ width: size, height: size }}
        className={cn(
          "flex items-center justify-center rounded-full bg-surface-elevated text-text-primary transition-colors hover:bg-border-subtle disabled:cursor-not-allowed disabled:opacity-40",
          isOnline && !busy && "text-emerald-500"
        )}
      >
        {video ? <Video className="size-4" /> : <Phone className="size-4" />}
      </button>
    );
    // A disabled button gets no pointer events: the tooltip hangs on a wrapper.
    return isOnline ? (
      button
    ) : (
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex" data-testid="call-offline-hint" />}>{button}</TooltipTrigger>
        <TooltipContent>{offlineText}</TooltipContent>
      </Tooltip>
    );
  };

  return (
    <div className={cn("flex items-center gap-1.5", className)} data-testid={`call-buttons-${userId}`} data-online={isOnline}>
      {btn(false)}
      {btn(true)}
    </div>
  );
}
