import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/enums";

const STATUS_CLASSES: Record<InvoiceStatus, string> = {
  Draft: "bg-surface-elevated text-text-secondary",
  Sent: "bg-[color-mix(in_oklab,var(--fin-cat-2)_12%,transparent)] text-[color:var(--fin-cat-2)]",
  Paid: "bg-success/10 text-success",
  Overdue: "bg-danger/10 text-danger",
  Cancelled: "bg-surface-elevated text-text-tertiary",
};

/** A status pill: a dot plus the word, so the state never rests on colour alone. */
export function InvoiceStatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  const t = useTranslations("enums.invoiceStatus");

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap",
        STATUS_CLASSES[status],
        className
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {t(status)}
    </span>
  );
}
