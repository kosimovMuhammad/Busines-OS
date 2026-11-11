import { cn } from "@/lib/utils";

/**
 * The 1px "thread" running down the page (message → deal → invoice → paid).
 * Drawn by CSS scroll-driven animation (marketing.css); no JavaScript.
 * Place once inside a `relative` container that spans the page sections.
 */
export function ThreadLine() {
  return (
    <div aria-hidden className="mk-thread hidden md:block">
      <div className="mk-thread-ink" />
    </div>
  );
}

export type ThreadKind = "message" | "deal" | "invoice" | "paid";

/**
 * A stop on the thread, placed inside a `relative` section. Lights up as it scrolls
 * into view. The visible label is decorative; sections carry their own headings.
 */
export function ThreadStation({
  kind,
  label,
  className,
}: {
  kind: ThreadKind;
  label: string;
  className?: string;
}) {
  return (
    <div
      aria-hidden
      data-kind={kind}
      className={cn("mk-station top-24 hidden md:block", className)}
    >
      <span className="mk-station-dot" />
      <span className="mk-station-label mk-ledger hidden text-[11px] uppercase tracking-[0.14em] text-mk-muted 2xl:block">
        {label}
      </span>
    </div>
  );
}
