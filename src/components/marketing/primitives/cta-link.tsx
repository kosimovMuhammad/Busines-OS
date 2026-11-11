import type { ComponentProps } from "react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const base =
  "inline-flex h-11 shrink-0 items-center whitespace-nowrap justify-center gap-2 rounded-lg px-5 text-sm font-medium transition-[background-color,border-color,color] duration-150 ease-out";

const variants = {
  primary: "bg-mk-accent text-mk-on-accent hover:bg-[color-mix(in_srgb,var(--mk-accent)_88%,#fff)]",
  ghost:
    "border border-mk-border-strong text-mk-text hover:border-mk-text/30 hover:bg-mk-s2",
  quiet: "h-auto px-0 text-mk-muted hover:text-mk-text",
} as const;

type Variant = keyof typeof variants;

/** Locale-aware link styled as a call to action (app routes like /register). */
export function CtaLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={cn(base, variants[variant], className)} {...props} />;
}

/** Same look for in-page anchors (#pricing), which must not go through the i18n Link. */
export function CtaAnchor({
  variant = "primary",
  className,
  ...props
}: ComponentProps<"a"> & { variant?: Variant }) {
  return <a className={cn(base, variants[variant], className)} {...props} />;
}
