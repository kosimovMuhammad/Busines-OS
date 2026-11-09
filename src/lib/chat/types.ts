// Types for the Telegram-style chat backend (docs/api/FRONTEND_HANDOFF.md).
// Mirrors docs/api/swagger.json (response schemas) + FRONTEND_HANDOFF.md. The swagger types enums
// as plain strings; the unions below are narrowed to the documented values.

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
  /** false for read-only legacy threads (handoff §14); treat a missing value as true. */
  canSend?: boolean;
  /** no_telegram_chat | no_phone_number | no_instagram_recipient | no_email_address */
  readOnlyReason?: string | null;
  assignedUserId: string | null;
  assignedUserName: string | null;
  windowExpiresAt: string | null;
  createdAt: string;
  /** Always null: the Instagram folder is not exposed by the API (BACKEND_REQUESTS #1 closed). */
  folder?: string | null;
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
  /** Only the conversations of this contact (all channels). */
  contactId?: string;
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
  /** Older messages exist (`?before=`). */
  hasMore: boolean;
  /** Newer messages exist (`?after=`), set on `?around=` / `?after=` windows. */
  nextAfter?: string | null;
  hasNewer?: boolean;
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
  canSendGif?: boolean;
};

export type SendMessageBody = {
  text?: string;
  replyToMessageId?: string;
  templateId?: string;
  subject?: string;
  buttons?: MessageButtonDto[][];
  whatsAppTemplate?: WhatsAppTemplateRef;
  /** Send the item's `mp4Url` (GIPHY CDN only). */
  gifUrl?: string;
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
  /** 429 from the AI endpoints: seconds until the model quota resets. */
  retryAfter?: number;
};

export type WhatsAppTemplateRef = {
  name: string;
  languageCode: string;
  variables?: string[];
  headerVariables?: string[];
  headerMediaUrl?: string;
};

export type WhatsAppTemplateButtonDto = { type: string; text: string | null; url: string | null };

export type WhatsAppTemplateDto = {
  name: string;
  languageCode: string;
  category: string;
  status: string;
  bodyText: string;
  /** Body placeholders in order: ["1","2"] (positional) or ["first_name"] (named). */
  variables: string[];
  variableFormat: "positional" | "named" | string;
  headerFormat: string | null;
  headerText: string | null;
  headerVariables: string[];
  footerText: string | null;
  buttons: WhatsAppTemplateButtonDto[];
};

export type GifItemDto = {
  id: string;
  previewUrl: string;
  url: string;
  mp4Url: string;
  width: number;
  height: number;
};

export type GifPageDto = { items: GifItemDto[]; next: string | null };

export type ConversationPresenceDto = {
  conversationId: string;
  channel: ChatChannel;
  /** false for every channel today: show the channel name instead of online/last seen. */
  supported: boolean;
  isOnline: boolean;
  lastSeenAt: string | null;
  /** Time of the customer's last inbound message ("last wrote ..."). */
  lastActivityAt: string | null;
};

export type UserPresenceDto = {
  userId: string;
  name: string;
  isOnline: boolean;
  lastSeenAt: string | null;
};

export type PresenceChangedEvent = { userId: string; isOnline: boolean; lastSeenAt: string | null };

export type MessageSearchHitDto = {
  id: string;
  conversationId: string;
  timestamp: string;
  content: string;
  direction: MessageDirection;
  senderName: string | null;
  hasAttachments: boolean;
  /** Value for `?around=`. */
  jumpTo: string;
};

export type MessageSearchPageDto = {
  items: MessageSearchHitDto[];
  nextCursor: string | null;
  hasMore: boolean;
};

export type CreateConversationContactBody = {
  firstName: string;
  lastName?: string;
  phone?: string;
  email?: string;
};
