"use client";

import { useCallback } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  useAddReactionMutation,
  useBulkDeleteMessagesMutation,
  useDeleteMessageMutation,
  useEditMessageMutation,
  useForwardMessagesMutation,
  usePinMessageMutation,
  useRemoveReactionMutation,
  useReportMessageMutation,
  useUnpinMessageMutation,
  type DeleteScope,
} from "@/lib/api/messages.api";
import { messagesApi } from "@/lib/api/messages.api";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectUserId } from "@/store/authSelectors";
import { patchMessage, removeMessages } from "@/lib/chat/cache";
import { chatErrorInfo, providerSyncKey } from "@/lib/chat/errors";
import type { MessageDto, MessageReactionDto, ProviderSyncDto } from "@/lib/chat/types";

/** Applies "my reaction is `emoji`" (or none) to a reactions array, one reaction per user. */
export function withMyReaction(
  reactions: MessageReactionDto[],
  emoji: string | null,
  myUserId: string | null
): MessageReactionDto[] {
  const me = myUserId ?? "__me__";
  const stripped = reactions
    .map((r) =>
      r.reactedByMe
        ? { ...r, count: r.count - 1, reactedByMe: false, userIds: r.userIds.filter((u) => u !== me) }
        : r
    )
    .filter((r) => r.count > 0);
  if (!emoji) return stripped;
  const existing = stripped.find((r) => r.emoji === emoji);
  if (existing) {
    return stripped.map((r) =>
      r.emoji === emoji
        ? { ...r, count: r.count + 1, reactedByMe: true, userIds: [...r.userIds, me] }
        : r
    );
  }
  return [...stripped, { emoji, count: 1, reactedByMe: true, userIds: [me] }];
}

// All message actions with optimistic cache updates, rollback on failure and
// translated, code-specific error toasts (422 channel_feature_not_supported, 403, 429, ...).
export function useMessageActions(conversationId: string) {
  const t = useTranslations("chat");
  const dispatch = useAppDispatch();
  const myUserId = useAppSelector(selectUserId);

  const [addReaction] = useAddReactionMutation();
  const [removeReaction] = useRemoveReactionMutation();
  const [editMessage] = useEditMessageMutation();
  const [deleteMessage] = useDeleteMessageMutation();
  const [bulkDelete] = useBulkDeleteMessagesMutation();
  const [pinMessage] = usePinMessageMutation();
  const [unpinMessage] = useUnpinMessageMutation();
  const [forwardMessages] = useForwardMessagesMutation();
  const [reportMessage] = useReportMessageMutation();

  const toastError = useCallback(
    (err: unknown) => {
      const { key } = chatErrorInfo(err);
      toast.error(t(`errors.${key}`));
    },
    [t]
  );

  // The CRM change applied but the provider may not have followed.
  const toastSync = useCallback(
    (sync: ProviderSyncDto | undefined) => {
      if (!sync) return;
      if (sync.status === "not_supported") toast.info(t("sync.notSupported"));
      else if (sync.status === "failed") toast.warning(t(`errors.${providerSyncKey(sync.code)}`));
    },
    [t]
  );

  const react = useCallback(
    async (message: MessageDto, emoji: string) => {
      const mine = message.reactions.find((r) => r.reactedByMe)?.emoji;
      const removing = mine === emoji;
      const undo = patchMessage(dispatch, conversationId, message.id, (m) => {
        m.reactions = withMyReaction(m.reactions, removing ? null : emoji, myUserId);
      });
      try {
        const res = removing
          ? await removeReaction({ id: message.id, emoji }).unwrap()
          : await addReaction({ id: message.id, emoji }).unwrap();
        toastSync(res.providerSync);
      } catch (err) {
        undo.undo();
        toastError(err);
      }
    },
    [addReaction, conversationId, dispatch, myUserId, removeReaction, toastError, toastSync]
  );

  const edit = useCallback(
    async (message: MessageDto, text: string) => {
      const undo = patchMessage(dispatch, conversationId, message.id, {
        content: text,
        isEdited: true,
        editedAt: new Date().toISOString(),
      });
      try {
        const res = await editMessage({ id: message.id, text }).unwrap();
        patchMessage(dispatch, conversationId, message.id, res.message);
        toastSync(res.providerSync);
        return true;
      } catch (err) {
        undo.undo();
        toastError(err);
        return false;
      }
    },
    [conversationId, dispatch, editMessage, toastError, toastSync]
  );

  const remove = useCallback(
    async (ids: string[], scope: DeleteScope) => {
      const undo =
        scope === "local"
          ? removeMessages(dispatch, conversationId, ids)
          : dispatch(
              messagesApi.util.updateQueryData("getMessages", { conversationId }, (draft) => {
                for (const m of draft.items) {
                  if (ids.includes(m.id)) {
                    m.isDeleted = true;
                    m.content = "";
                    m.attachments = [];
                    m.reactions = [];
                    m.buttons = null;
                  }
                }
              })
            );
      try {
        if (ids.length === 1) {
          const res = await deleteMessage({ id: ids[0], scope }).unwrap();
          toastSync(res.providerSync);
        } else {
          const res = await bulkDelete({ ids, scope }).unwrap();
          const failed = res.items.filter((i) => !i.ok);
          if (failed.length) {
            toast.warning(t("select.partialDelete", { count: failed.length }));
          }
        }
        dispatch(messagesApi.util.invalidateTags([{ type: "Pinned", id: conversationId }]));
        return true;
      } catch (err) {
        undo.undo();
        toastError(err);
        return false;
      }
    },
    [bulkDelete, conversationId, deleteMessage, dispatch, t, toastError, toastSync]
  );

  const setPinned = useCallback(
    async (message: MessageDto, pinned: boolean) => {
      const undo = patchMessage(dispatch, conversationId, message.id, {
        isPinned: pinned,
        pinnedAt: pinned ? new Date().toISOString() : null,
      });
      try {
        const res = pinned
          ? await pinMessage(message.id).unwrap()
          : await unpinMessage(message.id).unwrap();
        patchMessage(dispatch, conversationId, message.id, {
          isPinned: res.message.isPinned,
          pinnedAt: res.message.pinnedAt,
        });
        dispatch(messagesApi.util.invalidateTags([{ type: "Pinned", id: conversationId }]));
        toastSync(res.providerSync);
      } catch (err) {
        undo.undo();
        toastError(err);
      }
    },
    [conversationId, dispatch, pinMessage, toastError, toastSync, unpinMessage]
  );

  const forward = useCallback(
    async (messageIds: string[], targetConversationIds: string[]) => {
      try {
        const res = await forwardMessages({ messageIds, targetConversationIds }).unwrap();
        if (res.failures?.length) {
          const first = res.failures[0];
          const key = chatErrorInfo({ status: 422, data: { message: { code: first.code } } }).key;
          toast.warning(
            t("forward.partial", { failed: res.failures.length, ok: res.messages?.length ?? 0 }) +
              ` — ${t(`errors.${key}`)}`
          );
        } else {
          toast.success(t("forward.done"));
        }
        return true;
      } catch (err) {
        toastError(err);
        return false;
      }
    },
    [forwardMessages, t, toastError]
  );

  const report = useCallback(
    async (id: string, reason: string, blockSender: boolean) => {
      try {
        await reportMessage({ id, reason, blockSender }).unwrap();
        toast.success(t("report.done"));
        return true;
      } catch (err) {
        toastError(err);
        return false;
      }
    },
    [reportMessage, t, toastError]
  );

  const copyText = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(t("menu.copied"));
      } catch {
        toast.error(t("errors.generic"));
      }
    },
    [t]
  );

  return { react, edit, remove, setPinned, forward, report, copyText, toastError, toastSync };
}
