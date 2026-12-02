"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2, Search } from "lucide-react";
import { useGetStickerPacksQuery } from "@/lib/api/stickers.api";
import { useSearchGifsQuery, useTrendingGifsQuery } from "@/lib/api/gifs.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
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

function GifPanel({ onPick }: { onPick: (mp4Url: string) => void }) {
  const t = useTranslations("chat.picker");
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query.trim(), 350);
  const searching = debounced.length > 0;
  const search = useSearchGifsQuery({ q: debounced }, { skip: !searching });
  const trending = useTrendingGifsQuery(undefined, { skip: searching });
  const { data, isLoading, isError, isFetching } = searching ? search : trending;

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="gif-panel">
      <div className="relative border-b border-border-subtle p-2">
        <Search className="absolute top-1/2 left-4 size-3.5 -translate-y-1/2 text-text-tertiary" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchGif")}
          aria-label={t("searchGif")}
          className="w-full rounded-md border border-border-strong bg-surface py-1.5 pr-2 pl-7 text-xs focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {isLoading || isFetching ? (
          <div className="flex justify-center py-10">
            <Loader2 className="size-4 animate-spin text-text-tertiary" />
          </div>
        ) : isError ? (
          <p className="px-4 py-10 text-center text-xs text-text-tertiary">{t("gifsError")}</p>
        ) : !data?.items.length ? (
          <p className="px-4 py-10 text-center text-xs text-text-tertiary">{t("noGifs")}</p>
        ) : (
          <div className="columns-2 gap-1.5">
            {data.items.map((g) => (
              <button
                key={g.id}
                type="button"
                data-testid="gif-item"
                onClick={() => onPick(g.mp4Url)}
                className="mb-1.5 block w-full overflow-hidden rounded-lg bg-surface-elevated hover:opacity-90"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.previewUrl} alt="" loading="lazy" className="w-full" style={{ aspectRatio: g.width && g.height ? `${g.width}/${g.height}` : undefined }} />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type PickerTab = "emoji" | "stickers" | "gifs";

// Emoji / Stickers / GIFs picker (Telegram Desktop style). The GIFs tab is hidden unless the
// channel capabilities say canSendGif (needs GIPHY_API_KEY on the server).
export function ChatPicker({
  canSendSticker,
  canSendGif = false,
  onEmoji,
  onSticker,
  onGif,
  initialTab = "emoji",
}: {
  initialTab?: PickerTab;
  canSendSticker: boolean;
  canSendGif?: boolean;
  onEmoji: (char: string) => void;
  onSticker: (stickerId: string) => void;
  onGif?: (mp4Url: string) => void;
}) {
  const t = useTranslations("chat.picker");
  const [tab, setTab] = useState<PickerTab>(initialTab);
  const tabs: PickerTab[] = ["emoji", ...(canSendSticker ? (["stickers"] as const) : []), ...(canSendGif ? (["gifs"] as const) : [])];
  const active = tabs.includes(tab) ? tab : "emoji";

  return (
    <div
      className="flex h-[360px] w-[min(340px,calc(100vw-24px))] flex-col overflow-hidden rounded-xl border border-border-subtle bg-surface shadow-2xl"
      data-testid="chat-picker"
    >
      {tabs.length > 1 && (
        <div className="flex border-b border-border-subtle" role="tablist">
          {tabs.map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={active === k}
              onClick={() => setTab(k)}
              className={cn(
                "flex-1 py-2 text-xs font-semibold transition-colors",
                active === k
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
        {active === "emoji" && <EmojiPicker onPick={onEmoji} />}
        {active === "stickers" && <StickerPanel onPick={onSticker} />}
        {active === "gifs" && onGif && <GifPanel onPick={onGif} />}
      </div>
    </div>
  );
}
