"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Clock,
  Flag,
  Hand,
  Heart,
  Lightbulb,
  PawPrint,
  Plane,
  Search,
  Smile,
  Trophy,
  Utensils,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Emoji } from "./emoji";

type CompactEmoji = { unicode: string; label: string; group?: number; tags?: string[]; order?: number };

// emojibase group ids: 0 smileys, 1 people, 3 animals, 4 food, 5 travel,
// 6 activities, 7 objects, 8 symbols, 9 flags (2 = skin-tone components, skipped).
const GROUPS = [
  { id: 0, key: "smileys", Icon: Smile },
  { id: 1, key: "people", Icon: Hand },
  { id: 3, key: "animals", Icon: PawPrint },
  { id: 4, key: "food", Icon: Utensils },
  { id: 5, key: "travel", Icon: Plane },
  { id: 6, key: "activities", Icon: Trophy },
  { id: 7, key: "objects", Icon: Lightbulb },
  { id: 8, key: "symbols", Icon: Heart },
  { id: 9, key: "flags", Icon: Flag },
] as const;

const RECENT_KEY = "chat.recentEmoji";

export function loadRecentEmoji(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function rememberEmoji(char: string) {
  try {
    const next = [char, ...loadRecentEmoji().filter((c) => c !== char)].slice(0, 24);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: recents are a convenience only */
  }
}

let datasetPromise: Promise<CompactEmoji[]> | null = null;
function loadDataset(): Promise<CompactEmoji[]> {
  datasetPromise ??= import("emojibase-data/en/compact.json").then(
    (m) => (m.default as unknown as CompactEmoji[]).filter((e) => e.group !== 2 && e.group !== undefined)
  );
  return datasetPromise;
}

export function EmojiPicker({
  onPick,
  className,
}: {
  onPick: (char: string) => void;
  className?: string;
}) {
  const t = useTranslations("chat.picker");
  const [data, setData] = useState<CompactEmoji[] | null>(null);
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>(() => loadRecentEmoji());
  const [active, setActive] = useState<string>("recent");
  // Emoji newer than the Fluent asset pack: dropped from the grid (see Emoji.onMissing).
  const [missing, setMissing] = useState<Set<string>>(() => new Set());
  const markMissing = useCallback((char: string) => {
    setMissing((prev) => (prev.has(char) ? prev : new Set(prev).add(char)));
  }, []);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadDataset().then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, []);

  const byGroup = useMemo(() => {
    const map = new Map<number, CompactEmoji[]>();
    for (const e of data ?? []) {
      const list = map.get(e.group!) ?? [];
      list.push(e);
      map.set(e.group!, list);
    }
    return map;
  }, [data]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !data) return null;
    return data
      .filter((e) => e.label.toLowerCase().includes(q) || e.tags?.some((tg) => tg.includes(q)))
      .slice(0, 120);
  }, [data, query]);

  const pick = (char: string) => {
    rememberEmoji(char);
    setRecent(loadRecentEmoji());
    onPick(char);
  };

  const scrollTo = (key: string) => {
    setActive(key);
    scrollRef.current
      ?.querySelector<HTMLElement>(`[data-section="${key}"]`)
      ?.scrollIntoView({ block: "start" });
  };

  const grid = (list: { unicode: string; label?: string }[]) => (
    <div className="grid grid-cols-8 gap-0.5">
      {list.filter((e) => !missing.has(e.unicode)).map((e) => (
        <button
          key={e.unicode}
          type="button"
          title={e.label}
          onClick={() => pick(e.unicode)}
          className="flex size-9 items-center justify-center rounded-lg transition-colors hover:bg-surface-elevated"
        >
          <Emoji char={e.unicode} size={26} onMissing={markMissing} />
        </button>
      ))}
    </div>
  );

  return (
    <div className={cn("flex h-full min-h-0 flex-col", className)} data-testid="emoji-picker">
      <div className="relative px-2 pt-2">
        <Search className="absolute top-1/2 left-4.5 mt-1 size-3.5 -translate-y-1/2 text-text-tertiary" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("searchEmoji")}
          className="w-full rounded-lg bg-surface-elevated py-1.5 pr-2 pl-8 text-sm text-text-primary placeholder:text-text-tertiary focus:outline-none"
        />
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        {!data ? (
          <p className="py-8 text-center text-xs text-text-tertiary">{t("loading")}</p>
        ) : results ? (
          results.length ? (
            grid(results)
          ) : (
            <p className="py-8 text-center text-xs text-text-tertiary">{t("nothingFound")}</p>
          )
        ) : (
          <>
            {recent.length > 0 && (
              <section data-section="recent" className="mb-2">
                <h4 className="mb-1 text-[11px] font-semibold tracking-wide text-text-tertiary uppercase">
                  {t("groups.recent")}
                </h4>
                {grid(recent.map((u) => ({ unicode: u })))}
              </section>
            )}
            {GROUPS.map((g) => (
              <section key={g.id} data-section={g.key} className="mb-2">
                <h4 className="mb-1 text-[11px] font-semibold tracking-wide text-text-tertiary uppercase">
                  {t(`groups.${g.key}`)}
                </h4>
                {grid(byGroup.get(g.id) ?? [])}
              </section>
            ))}
          </>
        )}
      </div>

      {!results && (
        <div className="flex items-center justify-between border-t border-border-subtle px-2 py-1">
          {[{ key: "recent", Icon: Clock }, ...GROUPS.map((g) => ({ key: g.key, Icon: g.Icon }))].map(
            ({ key, Icon }) => (
              <button
                key={key}
                type="button"
                title={t(`groups.${key}`)}
                onClick={() => scrollTo(key)}
                className={cn(
                  "flex size-7 items-center justify-center rounded-md text-text-tertiary hover:text-text-primary",
                  active === key && "bg-surface-elevated text-text-primary"
                )}
              >
                <Icon className="size-4" />
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
