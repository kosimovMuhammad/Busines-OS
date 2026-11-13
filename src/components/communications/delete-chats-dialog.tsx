"use client";

import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useDeleteConversationsMutation } from "@/lib/api/conversations.api";

// Confirms deleting one or more chats (they leave the CRM for everyone; the customer keeps their copy).
// `ids` null = closed. onDeleted gets the ids that were really deleted.
export function DeleteChatsDialog({
  ids,
  onOpenChange,
  onDeleted,
}: {
  ids: string[] | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: (deletedIds: string[]) => void;
}) {
  const t = useTranslations("chat.list");
  const [deleteConversations, { isLoading }] = useDeleteConversationsMutation();
  const count = ids?.length ?? 0;

  const confirm = async () => {
    if (!ids || ids.length === 0) return;
    try {
      const result = await deleteConversations(ids).unwrap();
      const failed = new Set(result.failed);
      const deleted = ids.filter((id) => !failed.has(id));
      if (deleted.length > 0) toast.success(t("deleted", { count: deleted.length }));
      if (failed.size > 0) toast.error(t("deletePartial", { failed: failed.size }));
      onDeleted(deleted);
      onOpenChange(false);
    } catch {
      // errorToastMiddleware already shows the server's message
    }
  };

  return (
    <Dialog open={!!ids} onOpenChange={onOpenChange}>
      <DialogContent data-testid="delete-chats-dialog">
        <DialogHeader>
          <DialogTitle>{t("deleteTitle", { count })}</DialogTitle>
          <DialogDescription>{t("deleteDescription")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>{t("cancelSelect")}</DialogClose>
          <Button variant="destructive" onClick={confirm} disabled={isLoading} data-testid="confirm-delete-chats">
            {isLoading && <Loader2 className="size-4 animate-spin" />}
            {t("deleteConfirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
