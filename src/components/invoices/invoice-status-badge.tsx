import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/types/enums";

const STATUS_CLASSES: Record<InvoiceStatus, string> = {
  Draft: "bg-fill text-text-secondary",
  Sent: "bg-info-bg text-info",
  Paid: "bg-success-bg text-success",
  Overdue: "bg-danger-bg text-danger",
  Cancelled: "border border-border-strong text-text-secondary",
};

/** A status pill: a dot plus the word, so the state never rests on colour alone. */
export function InvoiceStatusBadge({ status, className }: { status: InvoiceStatus; className?: string }) {
  const t = useTranslations("enums.invoiceStatus");

  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium whitespace-nowrap",
        STATUS_CLASSES[status],
        className
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {t(status)}
    </span>
  );
}
