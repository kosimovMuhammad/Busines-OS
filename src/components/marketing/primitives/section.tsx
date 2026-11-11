import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A full-width landing section with the shared container and vertical rhythm. */
export function Section({
  id,
  labelledBy,
  className,
  containerClassName,
  children,
}: {
  id?: string;
  /** id of the section heading, for the region landmark name */
  labelledBy?: string;
  className?: string;
  containerClassName?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      className={cn("relative scroll-mt-20 py-20 md:py-28", className)}
    >
      <div className={cn("mk-container", containerClassName)}>{children}</div>
    </section>
  );
}

/** Small mono label above a heading, e.g. "02 — Входящие". */
export function Eyebrow({
  index,
  children,
  className,
}: {
  index?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "mk-ledger flex items-center gap-3 text-xs uppercase tracking-[0.14em] text-mk-muted",
        className,
      )}
    >
      {index && <span className="text-mk-accent-text">{index}</span>}
      {index && <span aria-hidden className="h-px w-6 bg-mk-border-strong" />}
      <span>{children}</span>
    </p>
  );
}

/** Eyebrow + heading + lead, left-aligned by default (centred only when asked). */
export function SectionHeader({
  id,
  index,
  eyebrow,
  title,
  lead,
  align = "start",
  as: Heading = "h2",
  className,
}: {
  /** id placed on the heading, pair it with Section's labelledBy */
  id?: string;
  index?: string;
  eyebrow?: ReactNode;
  title: ReactNode;
  lead?: ReactNode;
  align?: "start" | "center";
  as?: "h1" | "h2" | "h3";
  className?: string;
}) {
  return (
    <header
      className={cn(
        "flex max-w-2xl flex-col gap-4",
        align === "center" && "mx-auto items-center text-center",
        className,
      )}
    >
      {eyebrow && <Eyebrow index={index}>{eyebrow}</Eyebrow>}
      <Heading
        id={id}
        className="mk-display text-3xl font-semibold leading-[1.1] text-mk-text md:text-[2.75rem]"
      >
        {title}
      </Heading>
      {lead && (
        <p className="text-base leading-relaxed text-mk-muted md:text-lg">{lead}</p>
      )}
    </header>
  );
}
