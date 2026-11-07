"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

// Microsoft Fluent Emoji 3D (MIT) via the @lobehub/fluent-emoji-3d npm package,
// served by jsDelivr. Files are named by lower-case hex code points joined by "-".
const FLUENT_BASE = "https://cdn.jsdelivr.net/npm/@lobehub/fluent-emoji-3d@1.1.0/assets";

export function emojiCodepoints(char: string, keepVariation = true): string {
  return Array.from(char)
    .map((c) => c.codePointAt(0)!)
    .filter((cp) => keepVariation || cp !== 0xfe0f)
    .map((cp) => cp.toString(16))
    .join("-");
}

export function Emoji({
  char,
  size = 22,
  className,
  onMissing,
}: {
  char: string;
  size?: number;
  className?: string;
  /** Called when no Fluent asset exists for this emoji (newer than the asset pack). */
  onMissing?: (char: string) => void;
}) {
  // 0 = with fe0f, 1 = without fe0f, 2 = native glyph fallback
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (attempt >= 2) onMissing?.(char);
  }, [attempt, char, onMissing]);

  // The picker removes emoji without an asset instead of showing the OS glyph (often a tofu box).
  if (attempt >= 2 && onMissing) return null;

  if (attempt >= 2) {
    return (
      <span
        className={cn("inline-block leading-none", className)}
        style={{ fontSize: size * 0.9, width: size, height: size, lineHeight: `${size}px` }}
        aria-label={char}
      >
        {char}
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`${FLUENT_BASE}/${emojiCodepoints(char, attempt === 0)}.webp`}
      alt={char}
      width={size}
      height={size}
      loading="lazy"
      draggable={false}
      onError={() => setAttempt((a) => (a === 0 && char.includes("️") ? 1 : 2))}
      className={cn("inline-block select-none", className)}
      style={{ width: size, height: size }}
    />
  );
}
