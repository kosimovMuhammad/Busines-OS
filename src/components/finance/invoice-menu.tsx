"use client";

import { useTranslations } from "next-intl";
import { Bell, Check, ChevronsUpDown, CreditCard, FileText, MoreHorizontal, Pencil, Trash2, Truck } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCanMutate } from "@/lib/hooks/usePermissions";
import type { Invoice } from "@/types/api";
import type { InvoiceStatus } from "@/types/enums";

export const INVOICE_STATUSES: InvoiceStatus[] = ["Draft", "Sent", "Paid", "Overdue", "Cancelled"];

/** Everything a row (or the side panel) can do with an invoice; the Finance page owns the dialogs behind them. */
export type InvoiceActions = {
  open: (invoice: Invoice) => void;
  edit: (invoice: Invoice) => void;
  pay: (invoice: Invoice) => void;
  remind: (invoice: Invoice) => void;
  ship: (invoice: Invoice) => void;
  remove: (invoice: Invoice) => void;
  setStatus: (invoice: Invoice, status: InvoiceStatus) => void;
};

/** Can money still come in / a reminder still go out for this invoice? */
export const isPayable = (s: InvoiceStatus) => s === "Sent" || s === "Overdue" || s === "Draft";
export const isRemindable = (s: InvoiceStatus) => s === "Sent" || s === "Overdue";

export function InvoiceMenu({ invoice, actions }: { invoice: Invoice; actions: InvoiceActions }) {
  const t = useTranslations("pages.finance.menu");
  const tStatus = useTranslations("enums.invoiceStatus");
  const canUpdate = useCanMutate("invoices", "update");
  const canDelete = useCanMutate("invoices", "delete");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("label")}
        onClick={(e) => e.stopPropagation()}
        className="inline-flex size-8 items-center justify-center rounded-lg text-text-secondary hover:bg-surface-elevated hover:text-text-primary"
      >
        <MoreHorizontal className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 rounded-[10px] p-1.5" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem className="gap-2.5 rounded-lg px-2.5 py-2" onClick={() => actions.open(invoice)}>
          <FileText /> {t("open")}
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2.5 rounded-lg px-2.5 py-2" disabled={!canUpdate} onClick={() => actions.edit(invoice)}>
          <Pencil /> {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="gap-2.5 rounded-lg px-2.5 py-2" disabled={!canUpdate}>
            <ChevronsUpDown className="size-4" /> {t("status")}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-44 rounded-xl p-1.5">
            {INVOICE_STATUSES.map((s) => (
              <DropdownMenuItem
                key={s}
                className="rounded-lg px-2.5 py-2"
                onClick={() => s !== invoice.status && actions.setStatus(invoice, s)}
              >
                <span className="flex-1">{tStatus(s)}</span>
                {s === invoice.status && <Check className="size-4" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem
          className="gap-2.5 rounded-lg px-2.5 py-2"
          disabled={!canUpdate || !isPayable(invoice.status)}
          onClick={() => actions.pay(invoice)}
        >
          <CreditCard /> {t("pay")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2.5 rounded-lg px-2.5 py-2"
          disabled={!canUpdate || !isRemindable(invoice.status)}
          onClick={() => actions.remind(invoice)}
        >
          <Bell /> {t("remind")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2.5 rounded-lg px-2.5 py-2"
          disabled={!canUpdate || invoice.status === "Cancelled"}
          onClick={() => actions.ship(invoice)}
        >
          <Truck /> {t("ship")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="gap-2.5 rounded-lg px-2.5 py-2"
          disabled={!canDelete || invoice.status !== "Draft"}
          onClick={() => actions.remove(invoice)}
        >
          <Trash2 /> {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
