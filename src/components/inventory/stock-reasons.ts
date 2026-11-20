"use client";

import { useTranslations } from "next-intl";

/** Movement reasons the API writes or the stock dialogs offer; anything else is shown as typed. */
export const STOCK_IN_REASONS = ["purchase", "return", "correction"] as const;
export const STOCK_OUT_REASONS = ["write_off", "sale", "correction"] as const;
const KNOWN = new Set<string>([
  ...STOCK_IN_REASONS,
  ...STOCK_OUT_REASONS,
  "transfer_in",
  "transfer_out",
  "purchase_order_received",
  "stock_in",
  "stock_out",
  "manual_adjustment",
  "initial_stock",
]);

export function useStockReason() {
  const t = useTranslations("pages.inventory.reasons");
  return (reason: string) => (KNOWN.has(reason) ? t(reason) : reason);
}
