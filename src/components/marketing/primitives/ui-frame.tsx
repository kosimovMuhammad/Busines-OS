import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Wrapper for a coded product fragment: the visual is aria-hidden and the
 * figcaption gives screen readers the same information as text.
 */
export function UiFrame({
  summary,
  children,
  className,
  frameClassName,
}: {
  summary: string;
  children: ReactNode;
  className?: string;
  frameClassName?: string;
}) {
  return (
    <figure className={cn("relative", className)}>
      <figcaption className="sr-only">{summary}</figcaption>
      <div
        aria-hidden
        className={cn(
          "overflow-hidden rounded-2xl border border-mk-border bg-mk-s1 text-[13px] shadow-[0_24px_80px_-40px_rgba(0,0,0,0.5)]",
          frameClassName,
        )}
      >
        {children}
      </div>
    </figure>
  );
}

/** Brand dot for a messaging channel (colour only, no logo). */
export const channelColor = {
  telegram: "#2AABEE",
  instagram: "#E1306C",
  whatsapp: "#25D366",
} as const;

export function ChannelDot({
  channel,
  className,
}: {
  channel: keyof typeof channelColor;
  className?: string;
}) {
  return (
    <span
      className={cn("inline-block size-1.5 shrink-0 rounded-full", className)}
      style={{ backgroundColor: channelColor[channel] }}
    />
  );
}

/** Small mono pill for a stage or status. */
export function Pill({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: "neutral" | "accent" | "money" | "warm" | "danger";
  className?: string;
}) {
  const tones = {
    neutral: "border-mk-border-strong text-mk-muted",
    accent: "border-mk-accent/40 text-mk-accent-text",
    money: "border-mk-money/40 text-mk-money",
    warm: "border-mk-warm/40 text-mk-warm",
    danger: "border-mk-danger/40 text-mk-danger",
  };
  return (
    <span
      className={cn(
        "mk-ledger inline-flex h-5 items-center whitespace-nowrap rounded border px-1.5 text-[10.5px]",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
