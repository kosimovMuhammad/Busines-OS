"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { intlLocale } from "@/lib/chat/format";

// Small building blocks shared by the AI Hub screens (cards, labels, chips, buttons, numbers).

export function AiCard({ className, children, glow }: { className?: string; children: ReactNode; glow?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-[10px] p-5",
        glow ? "ai-gradient-border" : "border border-border-subtle bg-surface",
        className
      )}
    >
      {children}
    </div>
  );
}

export function AiLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-[12px] font-medium text-text-secondary", className)}>{children}</p>
  );
}

export function AiChip({
  active,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      {...props}
      className={cn(
        "rounded-full border px-3.5 py-1.5 text-sm transition-colors disabled:opacity-50",
        active
          ? "border-accent-primary bg-selected font-medium text-text-primary"
          : "border-border-subtle text-text-secondary hover:border-border-glow hover:text-text-primary",
        className
      )}
    />
  );
}

/** Violet action button with the sparkle mark (Сформировать, Написать, Ответы...). */
export function AiPrimaryButton({
  loading,
  icon,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || loading}
      className={cn(
        "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent-primary px-5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
        className
      )}
    >
      {loading ? <Loader2 className="size-4 animate-spin" /> : (icon ?? <Sparkles className="size-4 opacity-80" />)}
      {children}
    </button>
  );
}

export function AiOutlineButton({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border-strong bg-surface px-2.5 text-sm font-semibold text-text-primary transition-colors hover:bg-surface-elevated disabled:opacity-50",
        className
      )}
    />
  );
}

export function AiSegmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex rounded-xl border border-border-subtle bg-surface p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "rounded-lg px-3.5 py-1.5 text-sm transition-colors",
            value === o.value
              ? "bg-surface-elevated font-semibold text-text-primary"
              : "text-text-secondary hover:text-text-primary"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Big tabular number with a small unit, e.g. "412 800 TJS". */
export function AiBigNumber({ value, unit, className }: { value: string; unit?: string; className?: string }) {
  return (
    <p className={cn("flex items-baseline gap-2 font-mono font-bold tracking-tight text-text-primary", className)}>
      <span className="text-2xl">{value}</span>
      {unit && <span className="text-lg font-semibold text-text-tertiary sm:text-xl">{unit}</span>}
    </p>
  );
}

export function AiAvatar({ name, badge }: { name: string; badge?: ReactNode }) {
  // First letter/digit of the first two words; emoji-only or symbol names fall back to "?".
  const initials =
    name
      .split(/\s+/)
      .map((word) => word.match(/[\p{L}\p{N}]/u)?.[0])
      .filter(Boolean)
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?";
  return (
    <span className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-border-subtle bg-surface-elevated text-xs font-semibold text-text-secondary">
      {initials}
      {badge && (
        <span className="absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full bg-surface text-ai-teal">
          {badge}
        </span>
      )}
    </span>
  );
}

export function AiError({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-danger/30 bg-danger-bg px-4 py-3 text-sm text-danger">
      <span>{children}</span>
      {action}
    </div>
  );
}

export const aiInputClass =
  "h-9 w-full rounded-md border border-border-strong bg-surface px-2.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

/** "1 240" style grouping for plain numbers. */
export function groupNumber(value: number, locale: string, maximumFractionDigits = 0) {
  return new Intl.NumberFormat(intlLocale(locale), { maximumFractionDigits }).format(value);
}

export const aiSelectClass =
  "h-9 w-full appearance-none rounded-md border border-border-strong bg-surface bg-[length:16px] bg-[right_14px_center] bg-no-repeat px-4 pr-8 text-[13px] font-medium text-text-primary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";
export const aiSelectChevron = {
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
};
