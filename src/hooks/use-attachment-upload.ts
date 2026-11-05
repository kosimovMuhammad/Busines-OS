"use client";

import { useCallback } from "react";
import {
  useConfirmMessageAttachmentMutation,
  usePresignMessageAttachmentMutation,
} from "@/lib/api/messageAttachments.api";
import { putToS3 } from "@/lib/hooks/useFileUpload";
import type { PendingAttachmentDto } from "@/lib/chat/types";

export type UploadOptions = {
  conversationId: string;
  kind?: "voice" | "sticker" | "file";
  durationSec?: number;
  waveform?: string;
  width?: number;
  height?: number;
  onProgress?: (percent: number) => void;
};

// presign (purpose=message-attachment) -> PUT bytes -> POST /files -> PendingAttachmentDto.
// Errors keep their RTK shape (status + coded body) so callers can translate them.
export function useAttachmentUpload() {
  const [presign] = usePresignMessageAttachmentMutation();
  const [confirm] = useConfirmMessageAttachmentMutation();

  return useCallback(
    async (file: Blob, fileName: string, opts: UploadOptions): Promise<PendingAttachmentDto> => {
      const mimeType = (file.type || "application/octet-stream").split(";")[0];
      const { uploadUrl, s3Key } = await presign({
        filename: fileName,
        mimeType,
        purpose: "message-attachment",
        conversationId: opts.conversationId,
        sizeBytes: file.size,
        kind: opts.kind,
      }).unwrap();

      await putToS3(uploadUrl, new File([file], fileName, { type: mimeType }), (p) =>
        opts.onProgress?.(p)
      );

      return confirm({
        s3Key,
        filename: fileName,
        mimeType,
        sizeBytes: file.size,
        purpose: "message-attachment",
        conversationId: opts.conversationId,
        kind: opts.kind,
        durationSec: opts.durationSec,
        waveform: opts.waveform,
        width: opts.width,
        height: opts.height,
      }).unwrap();
    },
    [confirm, presign]
  );
}
