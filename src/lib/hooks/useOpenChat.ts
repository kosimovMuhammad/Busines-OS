"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { useOpenConversationMutation } from "@/lib/api/conversations.api";
import { chatErrorInfo } from "@/lib/chat/errors";
import type { ChatChannel } from "@/lib/chat/types";

/** The inbox URL that opens one chat on its channel tab. */
export const chatHref = (channel: ChatChannel, conversationId: string) =>
  `/communications?channel=${channel}&c=${encodeURIComponent(conversationId)}`;

/**
 * Opens a contact's chat inside the CRM inbox, from anywhere in the app: straight to the chat when its id is
 * known, otherwise the chat is opened (or reopened after a delete) on that channel first.
 */
export function useOpenChat() {
  const router = useRouter();
  const t = useTranslations("chat");
  const tErr = useTranslations("chat.errors");
  const [openConversation, { isLoading }] = useOpenConversationMutation();

  const open = async (contactId: string, channel: ChatChannel, conversationId?: string | null) => {
    if (conversationId) {
      router.push(chatHref(channel, conversationId));
      return;
    }
    try {
      const c = await openConversation({ contactId, channel }).unwrap();
      router.push(chatHref(channel, c.id));
    } catch (err) {
      const { key } = chatErrorInfo(err);
      toast.error(key === "generic" ? t("list.newFailed") : tErr(key));
    }
  };

  return { open, opening: isLoading };
}
