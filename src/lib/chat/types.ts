// Types for the Telegram-style chat backend (docs/api/FRONTEND_HANDOFF.md).
// The swagger schema does not type the responses, so these mirror the handoff.

export type ChatChannel =
  | "Whatsapp"
  | "Email"
  | "ManualNote"
  | "PhoneCall"
  | "Telegram"
  | "Instagram"
  | "Sms";

export type MessageDirection = "Inbound" | "Outbound";

export type MessageStatus =
  | "Received"
  | "Sent"
  | "Failed"
  | "Queued"
  | "Delivered"
  | "Read";

export type ConversationDto = {
  id: string;
  channel: ChatChannel;
  channelAccountId: string;
  contactId: string | null;
  isLinked: boolean;
  displayName: string;
  username: string | null;
  avatarUrl: string | null;
  isVerified: boolean;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  lastMessageDirection: MessageDirection | null;
  lastMessageStatus: MessageStatus | null;
  lastInboundAt: string | null;
  unreadCount: number;
  isArchived: boolean;
  isBlocked?: boolean;
  assignedUserId: string | null;
  assignedUserName: string | null;
  windowExpiresAt: string | null;
  createdAt: string;
};

export type ConversationPageDto = {
  items: ConversationDto[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type ConversationsQuery = {
  channel?: ChatChannel;
  search?: string;
  assignedTo?: string;
  unreadOnly?: boolean;
  archived?: boolean;
  linked?: boolean;
  cursor?: string;
  limit?: number;
};

export type UnreadCountsDto = {
  total: number;
  totalConversations: number;
  channels: { channel: ChatChannel; unreadCount: number; unreadConversations: number }[];
};

export type MessageReactionDto = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  userIds: string[];
};

export type AttachmentType =
  | "Image"
  | "Video"
  | "Audio"
  | "Voice"
  | "File"
  | "Sticker"
  | "Link";

export type MessageAttachmentDto = {
  id: string;
  type: AttachmentType;
  mimeType: string;
  sizeBytes: number;
  fileName: string | null;
  durationSec: number | null;
  waveform: string | null;
  width: number | null;
  height: number | null;
  url: string | null;
};

export type MessageReplyDto = {
  id: string;
  senderName: string | null;
  direction: string;
  preview: string;
  isDeleted: boolean;
  hasAttachment: boolean;
};

export type MessageButtonDto = { text: string; url?: string | null; callbackData?: string | null };

export type MessageDto = {
  id: string;
  conversationId: string;
  contactId: string | null;
  channel: ChatChannel;
  direction: MessageDirection;
  content: string;
  status: MessageStatus | string;
  errorCode: string | null;
  timestamp: string;
  senderUserId: string | null;
  senderName: string | null;
  senderExternalId: string | null;
  replyTo: MessageReplyDto | null;
  forwardedFromMessageId: string | null;
  reactions: MessageReactionDto[];
  attachments: MessageAttachmentDto[];
  buttons?: MessageButtonDto[][] | null;
  subject?: string | null;
  /** Already sanitized by the backend (inbound email). */
  htmlBody?: string | null;
  isEdited: boolean;
  editedAt: string | null;
  isDeleted: boolean;
  deletedAt: string | null;
  isPinned: boolean;
  pinnedAt: string | null;
  deliveredAt: string | null;
  readAt: string | null;
};

export type MessagePageDto = {
  items: MessageDto[];
  nextBefore: string | null;
  hasMore: boolean;
};

export type ProviderSyncDto = { status: "synced" | "not_supported" | "failed" | "skipped"; code: string | null };

export type MessageActionResult = { message: MessageDto; providerSync: ProviderSyncDto };

export type ChannelCapabilitiesDto = {
  channel: ChatChannel;
  canEditLocal: boolean;
  canDeleteLocal: boolean;
  canEditForCustomer: boolean;
  canDeleteForCustomer: boolean;
  canReact: boolean;
  canReply: boolean;
  canPin: boolean;
  canForward: boolean;
  canSendSticker: boolean;
  canSendVoice: boolean;
  canSendImage: boolean;
  canSendVideo: boolean;
  canSendFile: boolean;
  maxFileSizeMb: number;
  hasMessagingWindow: boolean;
};

export type SendMessageBody = {
  text?: string;
  replyToMessageId?: string;
  templateId?: string;
  subject?: string;
  buttons?: MessageButtonDto[][];
  whatsAppTemplate?: { name: string; languageCode: string };
  attachmentIds?: string[];
  stickerId?: string;
};

export type PendingAttachmentDto = {
  id: string;
  type: AttachmentType;
  fileName: string | null;
  mimeType: string;
  sizeBytes: number;
  durationSec: number | null;
  waveform: string | null;
  width: number | null;
  height: number | null;
  url: string | null;
  expiresAt: string;
};

export type StickerDto = {
  id: string;
  pack: string;
  emoji: string;
  name: string;
  url: string;
  mimeType: string;
  width: number;
  height: number;
};

export type StickerPackDto = { id: string; name: string; stickers: StickerDto[] };

export type SuggestReplyResponse = { conversationId: string; suggestions: string[] };

export type MessagePinnedEvent = {
  conversationId: string;
  messageId: string;
  isPinned: boolean;
  pinnedAt: string | null;
  pinnedByUserId: string | null;
  message: MessageDto;
};

export type ReactionChangedEvent = {
  conversationId: string;
  messageId: string;
  reactions: MessageReactionDto[];
};

export type ConversationUpdatedEvent = { conversationId: string } & Partial<ConversationDto>;

// Coded error body: { statusCode, error, message: string | { code, message } | string[] }
export type ApiErrorBody = {
  statusCode?: number;
  error?: string;
  message?: string | string[] | { code?: string; message?: string };
};
