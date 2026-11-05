"use client";

import { useState } from "react";
import { avatarColorFor, CHANNEL_THEME, initialsOf } from "@/lib/chat/channels";
import type { ChatChannel } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { ChannelIcon } from "./channel-icons";

// Real avatar when the backend has one (short-lived signed URL), otherwise
// coloured initials. WhatsApp has no avatar API, so initials are normal there.
export function ChatAvatar({
  name,
  src,
  size = 40,
  channel,
  className,
}: {
  name: string;
  src?: string | null;
  size?: number;
  channel?: ChatChannel;
  className?: string;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = !!src && failedSrc !== src;

  return (
    <div className={cn("relative shrink-0", className)} style={{ width: size, height: size }}>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          onError={() => setFailedSrc(src)}
          className="size-full rounded-full object-cover"
        />
      ) : (
        <div
          className="flex size-full items-center justify-center rounded-full font-semibold text-white"
          style={{ background: avatarColorFor(name), fontSize: size * 0.36 }}
        >
          {initialsOf(name)}
        </div>
      )}
      {channel && (
        <span
          className="absolute -right-0.5 -bottom-0.5 flex items-center justify-center rounded-full border-2 border-surface bg-surface"
          style={{
            width: Math.max(14, size * 0.4),
            height: Math.max(14, size * 0.4),
            color: CHANNEL_THEME[channel].color,
          }}
        >
          <ChannelIcon channel={channel} size={Math.max(8, size * 0.24)} />
        </span>
      )}
    </div>
  );
}
