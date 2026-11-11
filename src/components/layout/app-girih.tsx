"use client";

import type { CSSProperties } from "react";
import { GirihPattern } from "@/components/marketing/decor/girih-pattern";
import { girihColors, useGirihPrefs } from "@/lib/appearance/girih-prefs";
import { cn } from "@/lib/utils";

/**
 * The girih pattern in the app chrome (sidebar, top bar). Follows the user's
 * appearance setting (Settings → Preferences): hidden when turned off, and drawn
 * in the chosen colour, separately tuned for light and dark themes.
 */
export function AppGirih({
  id,
  mask,
  size = 96,
  className,
}: {
  id: string;
  /** CSS mask-image: where the pattern shows (keep it off the text) */
  mask: string;
  size?: number;
  className?: string;
}) {
  const { enabled, hue } = useGirihPrefs();
  if (!enabled) return null;
  const { light, dark } = girihColors(hue);

  return (
    <GirihPattern
      id={id}
      size={size}
      className={cn("text-(--girih-light) dark:text-(--girih-dark)", className)}
      style={{ "--girih-light": light, "--girih-dark": dark, maskImage: mask } as CSSProperties}
    />
  );
}
