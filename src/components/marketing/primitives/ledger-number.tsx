import { cn } from "@/lib/utils";
import { intlLocale } from "@/lib/marketing/site";

/** A tabular, mono amount such as "12 400 TJS". Formatting follows the page locale. */
export function LedgerNumber({
  value,
  locale,
  currency,
  className,
}: {
  value: number;
  locale: string;
  /** shown as a code after the number (TJS), not as a symbol */
  currency?: string;
  className?: string;
}) {
  const formatted = new Intl.NumberFormat(intlLocale(locale), {
    maximumFractionDigits: 2,
  }).format(value);
  return (
    <span className={cn("mk-ledger whitespace-nowrap", className)}>
      {formatted}
      {currency && <span className="ms-1 text-[0.8em] text-mk-muted">{currency}</span>}
    </span>
  );
}
