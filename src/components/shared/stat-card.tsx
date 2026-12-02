import type { LucideIcon } from "lucide-react";

/**
 * One cell of a Nexus OS KPI strip: small label, value, optional note. Put cells in a
 * `grid gap-px rounded-[10px] border bg-border-subtle` container so they read as one strip.
 * `icon` / `accent` are kept for callers but not drawn (the design has no icon badges on KPIs).
 */
export function StatCard({
  label,
  value,
  hint,
}: {
  icon?: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  accent?: "primary" | "secondary" | "success" | "warning" | "danger";
}) {
  return (
    <div className="min-w-0 bg-surface px-4 py-3">
      <p className="truncate text-[11px] text-text-tertiary">{label}</p>
      <p className="mt-0.5 truncate text-[15px] font-semibold text-text-primary tabular-nums">{value}</p>
      {hint && <p className="mt-0.5 truncate text-[11px] text-text-tertiary">{hint}</p>}
    </div>
  );
}
