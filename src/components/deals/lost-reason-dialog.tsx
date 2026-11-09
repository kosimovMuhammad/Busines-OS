"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export const LOST_REASON_MAX = 500;

// Asked when a deal is dropped on a stage of type "Lost". The server rejects a
// move to a Lost stage without a reason, so confirm stays disabled until one is typed.
export function LostReasonDialog({
  open,
  dealTitle,
  stageName,
  isSubmitting,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  dealTitle: string;
  stageName: string;
  isSubmitting?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && !isSubmitting && onCancel()}>
      <DialogContent>
        {/* The form owns the typed reason; it unmounts with the dialog, so it starts empty every time. */}
        <LostReasonForm
          dealTitle={dealTitle}
          stageName={stageName}
          isSubmitting={isSubmitting}
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </DialogContent>
    </Dialog>
  );
}

function LostReasonForm({
  dealTitle,
  stageName,
  isSubmitting,
  onConfirm,
  onCancel,
}: {
  dealTitle: string;
  stageName: string;
  isSubmitting?: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("pages.deals.lostDialog");
  const [reason, setReason] = useState("");
  const trimmed = reason.trim();

  return (
    <>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("description", { title: dealTitle, stage: stageName })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <label htmlFor="lost-reason" className="text-xs font-medium text-text-tertiary uppercase">
            {t("reasonLabel")}
          </label>
          <textarea
            id="lost-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={LOST_REASON_MAX}
            rows={3}
            autoFocus
            placeholder={t("reasonPlaceholder")}
            className="w-full resize-none rounded-xl border border-border-subtle bg-background px-3.5 py-2 text-sm text-text-primary placeholder:text-text-tertiary focus:border-transparent focus:ring-2 focus:ring-border-glow focus:outline-none"
          />
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            {t("cancel")}
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => onConfirm(trimmed)}
            disabled={!trimmed || isSubmitting}
          >
            {isSubmitting && <Loader2 className="size-4 animate-spin" />}
            {t("confirm")}
          </Button>
        </DialogFooter>
    </>
  );
}
