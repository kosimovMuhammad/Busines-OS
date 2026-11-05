"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { useGetStickerPacksQuery } from "@/lib/api/stickers.api";
import { cn } from "@/lib/utils";
import { EmojiPicker } from "./emoji-picker";

function StickerPanel({ onPick }: { onPick: (stickerId: string) => void }) {
  const t = useTranslations("chat.picker");
  const { data: packs, isLoading, isError } = useGetStickerPacksQuery();
  const [packId, setPackId] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="size-4 animate-spin text-text-tertiary" />
      </div>
    );
  }
  if (isError || !packs?.length) {
    return <p className="px-4 py-10 text-center text-xs text-text-tertiary">{t("noStickers")}</p>;
  }

  const current = packs.find((p) => p.id === packId) ?? packs[0];
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        <div className="grid grid-cols-4 gap-1.5">
          {current.stickers.map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.name}
              // Sticker ids are namespaced by pack: "business/heart".
              onClick={() => onPick(s.id.includes("/") ? s.id : `${s.pack}/${s.id}`)}
              className="flex aspect-square items-center justify-center rounded-lg p-1 hover:bg-surface-elevated"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.url} alt={s.emoji} loading="lazy" className="size-full object-contain" />
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-1 overflow-x-auto border-t border-border-subtle px-2 py-1">
        {packs.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPackId(p.id)}
            className={cn(
              "shrink-0 rounded-md px-2.5 py-1 text-xs font-medium capitalize",
              p.id === current.id
                ? "bg-surface-elevated text-text-primary"
                : "text-text-tertiary hover:text-text-primary"
            )}
          >
            {p.name}
          </button>
        ))}
      </div>
    </div>
  );
}

// Emoji / Stickers picker (Telegram Desktop style). The GIFs tab is not shown:
// there is no GIF endpoint yet (docs/BACKEND_REQUESTS.md #6).
export function ChatPicker({
  canSendSticker,
  onEmoji,
  onSticker,
}: {
  canSendSticker: boolean;
  onEmoji: (char: string) => void;
  onSticker: (stickerId: string) => void;
}) {
  const t = useTranslations("chat.picker");
  const [tab, setTab] = useState<"emoji" | "stickers">("emoji");

  return (
    <div
      className="flex h-[360px] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-2xl"
      data-testid="chat-picker"
    >
      {canSendSticker && (
        <div className="flex border-b border-border-subtle" role="tablist">
          {(["emoji", "stickers"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={cn(
                "flex-1 py-2 text-xs font-semibold transition-colors",
                tab === k
                  ? "border-b-2 border-accent-primary text-text-primary"
                  : "text-text-tertiary hover:text-text-secondary"
              )}
            >
              {t(`tabs.${k}`)}
            </button>
          ))}
        </div>
      )}
      <div className="min-h-0 flex-1">
        {tab === "emoji" || !canSendSticker ? (
          <EmojiPicker onPick={onEmoji} />
        ) : (
          <StickerPanel onPick={onSticker} />
        )}
      </div>
    </div>
  );
}
