import { chatBaseApi } from "./chatBase";
import type { PendingAttachmentDto } from "@/lib/chat/types";

export type PresignMessageAttachmentBody = {
  filename: string;
  mimeType: string;
  purpose: "message-attachment";
  conversationId: string;
  sizeBytes?: number;
  kind?: "voice" | "sticker" | "file";
};

export type ConfirmMessageAttachmentBody = {
  s3Key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  purpose: "message-attachment";
  conversationId: string;
  kind?: "voice" | "sticker" | "file";
  durationSec?: number;
  width?: number;
  height?: number;
  waveform?: string;
};

export const messageAttachmentsApi = chatBaseApi.injectEndpoints({
  endpoints: (builder) => ({
    presignMessageAttachment: builder.mutation<
      { uploadUrl: string; s3Key: string },
      PresignMessageAttachmentBody
    >({
      query: (body) => ({ url: "/files/presign", method: "POST", body }),
    }),
    confirmMessageAttachment: builder.mutation<PendingAttachmentDto, ConfirmMessageAttachmentBody>({
      query: (body) => ({ url: "/files", method: "POST", body }),
    }),
  }),
});

export const { usePresignMessageAttachmentMutation, useConfirmMessageAttachmentMutation } =
  messageAttachmentsApi;
