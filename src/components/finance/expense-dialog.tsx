"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { useAppSelector } from "@/store/hooks";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useCreateExpenseMutation, useUpdateExpenseMutation } from "@/lib/api/expenses.api";
import { cn } from "@/lib/utils";
import type { Expense } from "@/types/api";
import { CURRENCIES, Field, inputClass, isoDay, triggerClass } from "./finance-ui";

const NONE = "__none__";
const NEW = "__new__";

/** Add or edit a company expense (centred dialog, like the deal form). */
export function ExpenseDialog({
  open,
  onOpenChange,
  expense,
  categories,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Expense | null;
  /** categories already in use plus the suggested ones */
  categories: string[];
}) {
  const t = useTranslations("pages.finance.expenseForm");
  const isEdit = !!expense;
  const me = useAppSelector((s) => s.auth.user?.id) ?? "";
  const { data: users } = useGetUsersQuery(undefined, { skip: !open });
  const { data: branches } = useGetBranchesQuery(undefined, { skip: !open });
  const [createExpense, { isLoading: creating }] = useCreateExpenseMutation();
  const [updateExpense, { isLoading: updating }] = useUpdateExpenseMutation();
  const busy = creating || updating;

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("TJS");
  const [category, setCategory] = useState("");
  const [customCategory, setCustomCategory] = useState(false);
  const [date, setDate] = useState("");
  const [paidById, setPaidById] = useState("");
  const [branchId, setBranchId] = useState("");
  const [receiptFileId, setReceiptFileId] = useState("");
  const [tried, setTried] = useState(false);

  // reset the fields each time the dialog opens
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDescription(expense?.description ?? "");
      setAmount(expense ? String(Number(expense.amount)) : "");
      setCurrency(expense?.currency ?? "TJS");
      setCategory(expense?.category ?? "");
      setCustomCategory(false);
      setDate(expense?.date?.slice(0, 10) ?? isoDay(new Date()));
      setPaidById(expense?.paidById ?? me);
      setBranchId(expense?.branchId ?? "");
      setReceiptFileId(expense?.receiptFileId ?? "");
      setTried(false);
    }
  }

  const errors = {
    description: !description.trim(),
    amount: !(Number(amount) > 0),
    category: !category.trim(),
    date: !date,
    paidBy: !paidById,
  };
  const valid = !Object.values(errors).some(Boolean);
  const options = Array.from(new Set([...categories, ...(category && !customCategory ? [category] : [])]));

  const submit = async () => {
    setTried(true);
    if (!valid) return;
    const body = {
      description: description.trim(),
      amount: Number(amount),
      currency,
      category: category.trim(),
      date: new Date(`${date}T12:00:00`).toISOString(),
      paidById,
      branchId: branchId || undefined,
      receiptFileId: receiptFileId.trim() || undefined,
    };
    try {
      if (expense) await updateExpense({ id: expense.id, body }).unwrap();
      else await createExpense(body).unwrap();
      onOpenChange(false);
    } catch {
      // errorToastMiddleware already shows why
    }
  };

  const req = t("required");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="no-scrollbar max-h-[92vh] gap-0 overflow-y-auto rounded-3xl bg-background p-0 sm:max-w-2xl">
        <DialogHeader className="px-7 pt-7">
          <DialogTitle className="text-xl font-semibold text-text-primary">{isEdit ? t("editTitle") : t("createTitle")}</DialogTitle>
          <DialogDescription>{t("subtitle")}</DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex flex-col gap-4 px-7 pt-5"
        >
          <Field label={t("description")} htmlFor="expense-description" required error={tried && errors.description ? req : undefined}>
            <input
              id="expense-description"
              autoFocus
              className={inputClass}
              placeholder={t("descriptionPlaceholder")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("amount")} htmlFor="expense-amount" required error={tried && errors.amount ? req : undefined}>
              <input
                id="expense-amount"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                className={cn(inputClass, "tabular-nums")}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </Field>
            <Field label={t("currency")}>
              <Select value={currency} onValueChange={(v) => v && setCurrency(v)}>
                <SelectTrigger className={triggerClass} aria-label={t("currency")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from(new Set([...CURRENCIES, currency])).map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("category")} htmlFor="expense-category" required error={tried && errors.category ? req : undefined}>
              {customCategory ? (
                <input
                  id="expense-category"
                  autoFocus
                  className={inputClass}
                  placeholder={t("newCategory")}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              ) : (
                <Select
                  value={category || null}
                  onValueChange={(v) => {
                    if (v === NEW) {
                      setCustomCategory(true);
                      setCategory("");
                    } else if (v) setCategory(v);
                  }}
                >
                  <SelectTrigger id="expense-category" className={triggerClass}>
                    <SelectValue>{(v: string | null) => v || <span className="text-text-tertiary">{t("categoryPlaceholder")}</span>}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {options.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                    <SelectItem value={NEW} className="text-accent-text">
                      + {t("newCategory")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              )}
            </Field>
            <Field label={t("date")} htmlFor="expense-date" required error={tried && errors.date ? req : undefined}>
              <input id="expense-date" type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={t("paidBy")} required error={tried && errors.paidBy ? req : undefined}>
              <Select value={paidById || null} onValueChange={(v) => v && setPaidById(v)}>
                <SelectTrigger className={triggerClass} aria-label={t("paidBy")}>
                  <SelectValue>
                    {(v: string | null) => users?.find((u) => u.id === v)?.name ?? <span className="text-text-tertiary">{t("paidBy")}</span>}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {users?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("branch")}>
              <Select value={branchId || NONE} onValueChange={(v) => setBranchId(!v || v === NONE ? "" : v)}>
                <SelectTrigger className={triggerClass} aria-label={t("branch")}>
                  <SelectValue>{(v: string) => (v === NONE ? t("noBranch") : (branches?.find((b) => b.id === v)?.name ?? t("noBranch")))}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t("noBranch")}</SelectItem>
                  {branches?.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field label={t("receipt")} htmlFor="expense-receipt">
            <input
              id="expense-receipt"
              className={inputClass}
              placeholder={t("optional")}
              value={receiptFileId}
              onChange={(e) => setReceiptFileId(e.target.value)}
            />
          </Field>
          <button type="submit" hidden />
        </form>

        <div className="flex items-center justify-end gap-2 px-7 pt-6 pb-7">
          <Button type="button" variant="outline" className="h-11 rounded-full px-5" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="button" className="h-11 rounded-full px-6" onClick={submit} disabled={busy}>
            {busy && <Loader2 className="size-4 animate-spin" />}
            {isEdit ? t("save") : t("create")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
