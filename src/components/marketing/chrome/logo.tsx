import { cn } from "@/lib/utils";

/** Wordmark: a ledger square crossed by the thread, ending in a "paid" dot. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0" fill="none">
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" className="stroke-mk-border-strong" />
        <path d="M2.5 15.5H9l3-7 3 7h2.5" className="stroke-mk-accent-text" strokeWidth="1.5" strokeLinejoin="round" />
        <circle cx="19" cy="15.5" r="1.75" className="fill-mk-money" />
      </svg>
      <span className="mk-display whitespace-nowrap text-[15px] font-semibold text-mk-text">Business OS</span>
    </span>
  );
}
