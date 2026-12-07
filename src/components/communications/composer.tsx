"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Clock,
  FileText,
  ImageIcon,
  Loader2,
  Mic,
  Pencil,
  Send,
  Reply,
  Smile,
  Paperclip,
  Plus,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useSendMessageMutation } from "@/lib/api/messages.api";
import { useUpdateConversationMutation } from "@/lib/api/conversations.api";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectUserId, selectUserRole } from "@/store/authSelectors";
import { ensureLiveTail, removeMessages, upsertMessage } from "@/lib/chat/cache";
import { chatErrorInfo } from "@/lib/chat/errors";
import type { ChannelTheme } from "@/lib/chat/channels";
import { formatDuration, formatFileSize } from "@/lib/chat/format";
import type {
  ChannelCapabilitiesDto,
  ConversationDto,
  MessageDto,
  PendingAttachmentDto,
  SendMessageBody,
} from "@/lib/chat/types";
import type { Template } from "@/types/api";
import { useAttachmentUpload } from "@/hooks/use-attachment-upload";
import { useVoiceRecorder } from "@/hooks/use-voice-recorder";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { invokeHub } from "@/lib/chat/connection";
import { cn } from "@/lib/utils";
import { ChatPicker } from "./chat-picker";
import { TemplatesPanel, type PickedWhatsAppTemplate } from "./templates-popover";
import { useCan } from "@/lib/hooks/usePermissions";

type PendingFile = {
  localId: string;
  file: File;
  previewUrl: string | null;
  progress: number;
  status: "uploading" | "ready" | "error";
  kind?: "file";
  attachment?: PendingAttachmentDto;
};

type OpenPanel = "emoji" | "stickers" | "attach" | "templates" | null;

export type ComposerHandle = { focus: () => void };

export function Composer({
  conversation,
  capabilities,
  theme,
  replyTo,
  editing,
  insertText,
  onCancelReply,
  onCancelEdit,
  onSubmitEdit,
}: {
  conversation: ConversationDto;
  capabilities: ChannelCapabilitiesDto | undefined;
  theme: ChannelTheme;
  replyTo: MessageDto | null;
  editing: MessageDto | null;
  /** Text pushed in from outside (AI suggestion "Insert"); a new token re-applies it. */
  insertText: { text: string; token: number } | null;
  onCancelReply: () => void;
  onCancelEdit: () => void;
  onSubmitEdit: (message: MessageDto, text: string) => Promise<boolean>;
}) {
  const t = useTranslations("chat");
  const dispatch = useAppDispatch();
  const myUserId = useAppSelector(selectUserId);
  const role = useAppSelector(selectUserRole);
  const [sendMessage] = useSendMessageMutation();
  const [updateConversation] = useUpdateConversationMutation();
  const upload = useAttachmentUpload();
  const recorder = useVoiceRecorder();

  const channel = conversation.channel;
  const conversationId = conversation.id;
  const caps = capabilities;

  const [text, setText] = useState("");
  const [subject, setSubject] = useState("");
  const [panel, setPanel] = useState<OpenPanel>(null);
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [template, setTemplate] = useState<Template | null>(null);
  const [waTemplate, setWaTemplate] = useState<PickedWhatsAppTemplate | null>(null);
  const [sending, setSending] = useState(false);
  const [voiceUploading, setVoiceUploading] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const taRef = useRef<HTMLTextAreaElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const dragStartX = useRef(0);
  const lastTypingSent = useRef(0);

  useOutsideClick(wrapRef, panel !== null, () => setPanel(null));

  // ---- 24h window (WhatsApp) ----
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!caps?.hasMessagingWindow) return;
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [caps?.hasMessagingWindow]);

  const windowExpires = conversation.windowExpiresAt ? new Date(conversation.windowExpiresAt).getTime() : null;
  // windowExpiresAt is filled for WhatsApp only (handoff §1), so only WhatsApp gets the 24h gate.
  const hasWindow = !!caps?.hasMessagingWindow && channel === "Whatsapp";
  const windowClosed = hasWindow && (windowExpires === null || windowExpires <= now);
  const remainingMs = windowExpires ? Math.max(0, windowExpires - now) : 0;
  const remainingLabel = `${Math.floor(remainingMs / 3_600_000)}${t("composer.hoursShort")} ${Math.floor(
    (remainingMs % 3_600_000) / 60_000
  )}${t("composer.minutesShort")}`;

  const blocked = !!conversation.isBlocked;
  // Replying needs communications.create; a role without it reads the chat but gets no composer.
  const canWrite = useCan("communications", "create");
  const readOnly = conversation.canSend === false || !canWrite;
  const canUnblock = role === "Owner" || role === "Admin";

  // ---- text helpers ----
  const resize = useCallback(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 192)}px`;
  }, []);
  useEffect(resize, [text, resize]);

  const insertAtCursor = useCallback((chunk: string) => {
    const el = taRef.current;
    setText((prev) => {
      if (!el) return prev + chunk;
      const start = el.selectionStart ?? prev.length;
      const end = el.selectionEnd ?? prev.length;
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + chunk.length, start + chunk.length);
      });
      return prev.slice(0, start) + chunk + prev.slice(end);
    });
  }, []);

  // Entering edit mode / receiving AI text seeds the input (state adjusted during render).
  const [seenEditId, setSeenEditId] = useState<string | null>(null);
  if ((editing?.id ?? null) !== seenEditId) {
    setSeenEditId(editing?.id ?? null);
    if (editing) setText(editing.content);
  }
  useEffect(() => {
    if (editing) taRef.current?.focus();
  }, [editing]);

  useEffect(() => {
    if (replyTo) taRef.current?.focus();
  }, [replyTo]);

  const [seenInsertToken, setSeenInsertToken] = useState<number | null>(null);
  if ((insertText?.token ?? null) !== seenInsertToken) {
    setSeenInsertToken(insertText?.token ?? null);
    if (insertText) setText(insertText.text);
  }
  useEffect(() => {
    if (insertText) taRef.current?.focus();
  }, [insertText]);

  const toastError = useCallback(
    (err: unknown) => {
      const { key } = chatErrorInfo(err);
      toast.error(t(`errors.${key}`));
    },
    [t]
  );

  // ---- sending ----
  const sendOne = useCallback(
    async (body: SendMessageBody, optimistic?: Partial<MessageDto>): Promise<boolean> => {
      const tempId = `temp-${crypto.randomUUID()}`;
      // A jumped (search) window is not the live tail: go back before the new message appears.
      await ensureLiveTail(dispatch, conversationId);
      if (optimistic) {
        upsertMessage(dispatch, {
          id: tempId,
          conversationId,
          contactId: conversation.contactId,
          channel,
          direction: "Outbound",
          content: "",
          status: "Queued",
          errorCode: null,
          timestamp: new Date().toISOString(),
          senderUserId: myUserId,
          senderName: null,
          senderExternalId: null,
          replyTo: replyTo
            ? {
                id: replyTo.id,
                senderName: replyTo.senderName,
                direction: replyTo.direction,
                preview: replyTo.content,
                isDeleted: replyTo.isDeleted,
                hasAttachment: replyTo.attachments.length > 0,
              }
            : null,
          forwardedFromMessageId: null,
          reactions: [],
          attachments: [],
          isEdited: false,
          editedAt: null,
          isDeleted: false,
          deletedAt: null,
          isPinned: false,
          pinnedAt: null,
          deliveredAt: null,
          readAt: null,
          ...optimistic,
        });
      }
      try {
        const res = await sendMessage({ conversationId, body }).unwrap();
        upsertMessage(dispatch, res, optimistic ? [tempId] : []);
        // The provider refused it (e.g. the 24h window): say why in a toast; the bubble only turns red.
        if (res.status === "Failed") {
          const reason = res.errorCode && t.has(`errors.${res.errorCode}`) ? t(`errors.${res.errorCode}`) : undefined;
          toast.error(t("message.failed"), reason ? { description: reason } : undefined);
        }
        return true;
      } catch (err) {
        // Drop the temp bubble: the draft goes back to the input.
        if (optimistic) removeMessages(dispatch, conversationId, [tempId]);
        const info = chatErrorInfo(err);
        toast.error(t(`errors.${info.key}`));
        return false;
      }
    },
    [channel, conversation.contactId, conversationId, dispatch, myUserId, replyTo, sendMessage, t]
  );

  const readyFiles = files.filter((f) => f.status === "ready" && f.attachment);
  const uploadingFiles = files.some((f) => f.status === "uploading");
  const trimmed = text.trim();
  const hasPayload = !!trimmed || readyFiles.length > 0 || !!template || !!waTemplate;
  const canSend = hasPayload && !uploadingFiles && !sending && !blocked && !readOnly && !(windowClosed && !waTemplate);

  const handleSend = useCallback(async () => {
    if (editing) {
      if (!trimmed) return;
      setSending(true);
      const ok = await onSubmitEdit(editing, trimmed);
      setSending(false);
      if (ok) {
        setText("");
        onCancelEdit();
      }
      return;
    }
    if (!canSend) return;

    const snapshot = { text, files, template, waTemplate, subject, reply: replyTo };
    setSending(true);
    setText("");
    setTemplate(null);
    setWaTemplate(null);
    setFiles([]);
    onCancelReply();

    const base: SendMessageBody = {
      ...(snapshot.reply ? { replyToMessageId: snapshot.reply.id } : {}),
      ...(channel === "Email" && snapshot.subject.trim() ? { subject: snapshot.subject.trim() } : {}),
    };

    let ok = true;
    const ready = snapshot.files.filter((f) => f.status === "ready" && f.attachment);
    if (ready.length) {
      // One attachment per message: the caption rides on the first one.
      for (let i = 0; i < ready.length; i++) {
        const sent = await sendOne({
          ...(i === 0 ? base : {}),
          ...(i === 0 && trimmed ? { text: trimmed } : {}),
          attachmentIds: [ready[i].attachment!.id],
        });
        ok = ok && sent;
      }
    } else if (snapshot.waTemplate) {
      ok = await sendOne(
        { ...base, whatsAppTemplate: snapshot.waTemplate.ref },
        { content: snapshot.waTemplate.preview || `[${snapshot.waTemplate.ref.name}]` }
      );
    } else if (snapshot.template) {
      ok = await sendOne({ ...base, templateId: snapshot.template.id }, { content: snapshot.template.content ?? "" });
    } else {
      ok = await sendOne({ ...base, text: trimmed }, { content: trimmed });
    }

    if (!ok) {
      // Give the user their draft back.
      setText(snapshot.text);
      setTemplate(snapshot.template);
      setWaTemplate(snapshot.waTemplate);
      setFiles(snapshot.files);
    } else {
      snapshot.files.forEach((f) => f.previewUrl && URL.revokeObjectURL(f.previewUrl));
    }
    setSending(false);
    requestAnimationFrame(() => taRef.current?.focus());
  }, [
    canSend,
    channel,
    editing,
    onCancelEdit,
    onCancelReply,
    onSubmitEdit,
    replyTo,
    sendOne,
    subject,
    template,
    text,
    trimmed,
    waTemplate,
    files,
  ]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void handleSend();
    } else if (e.key === "Escape") {
      if (editing) onCancelEdit();
      else if (replyTo) onCancelReply();
    }
  };

  // ---- attachments ----
  const addFiles = useCallback(
    (list: FileList | null, asFile: boolean) => {
      if (!list?.length) return;
      for (const file of Array.from(list)) {
        const mb = file.size / (1024 * 1024);
        if (caps?.maxFileSizeMb && mb > caps.maxFileSizeMb) {
          toast.error(t("errors.attachment_too_large"));
          continue;
        }
        const localId = crypto.randomUUID();
        const isImage = file.type.startsWith("image/") && !asFile;
        const pf: PendingFile = {
          localId,
          file,
          previewUrl: isImage ? URL.createObjectURL(file) : null,
          progress: 0,
          status: "uploading",
          kind: asFile ? "file" : undefined,
        };
        setFiles((prev) => [...prev, pf]);
        upload(file, file.name, {
          conversationId,
          kind: asFile ? "file" : undefined,
          onProgress: (p) =>
            setFiles((prev) => prev.map((f) => (f.localId === localId ? { ...f, progress: p } : f))),
        })
          .then((attachment) =>
            setFiles((prev) =>
              prev.map((f) => (f.localId === localId ? { ...f, status: "ready", progress: 100, attachment } : f))
            )
          )
          .catch((err) => {
            setFiles((prev) => prev.map((f) => (f.localId === localId ? { ...f, status: "error" } : f)));
            toastError(err);
          });
      }
      setPanel(null);
    },
    [caps, conversationId, t, toastError, upload]
  );

  const removeFile = (localId: string) =>
    setFiles((prev) => {
      const f = prev.find((x) => x.localId === localId);
      if (f?.previewUrl) URL.revokeObjectURL(f.previewUrl);
      return prev.filter((x) => x.localId !== localId);
    });

  const onPaste = (e: React.ClipboardEvent) => {
    const imgs = Array.from(e.clipboardData.files).filter((f) => f.type.startsWith("image/"));
    if (imgs.length && caps?.canSendImage) {
      e.preventDefault();
      const dt = new DataTransfer();
      imgs.forEach((f) => dt.items.add(f));
      addFiles(dt.files, false);
    }
  };

  // ---- voice ----
  const startVoice = async (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStartX.current = e.clientX;
    setCancelling(false);
    const ok = await recorder.start();
    if (!ok) toast.error(t(recorder.error === "unsupported" ? "voice.unsupported" : "voice.denied"));
  };
  const moveVoice = (e: React.PointerEvent) => {
    if (recorder.isRecording) setCancelling(dragStartX.current - e.clientX > 80);
  };
  const endVoice = async (cancel: boolean) => {
    if (!recorder.isRecording) return;
    const res = await recorder.stop(cancel || cancelling);
    setCancelling(false);
    if (!res) return;
    setVoiceUploading(true);
    try {
      const att = await upload(res.blob, res.fileName, {
        conversationId,
        kind: "voice",
        durationSec: res.durationSec,
        waveform: res.waveform,
      });
      await sendOne({ attachmentIds: [att.id], ...(replyTo ? { replyToMessageId: replyTo.id } : {}) });
      onCancelReply();
    } catch (err) {
      toastError(err);
    } finally {
      setVoiceUploading(false);
    }
  };

  const sendSticker = async (stickerId: string) => {
    setPanel(null);
    await sendOne({ stickerId, ...(replyTo ? { replyToMessageId: replyTo.id } : {}) });
    onCancelReply();
  };

  const sendGif = async (mp4Url: string) => {
    setPanel(null);
    await sendOne({ gifUrl: mp4Url, ...(replyTo ? { replyToMessageId: replyTo.id } : {}) });
    onCancelReply();
  };

  const showMic = !trimmed && files.length === 0 && !template && !waTemplate && !editing && !!caps?.canSendVoice;
  const showSend = !!trimmed || files.length > 0 || !!template || !!waTemplate || !!editing;
  const sendDisabled = editing ? !trimmed || sending : !canSend;

  const placeholder = windowClosed ? t("composer.templatesOnly") : t("composer.placeholder");

  // ---- per-channel composer look ----
  const variant: "ig" | "wa" | "tg" = channel === "Whatsapp" ? "wa" : channel === "Telegram" ? "tg" : "ig";
  const iconBtn =
    "flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary";
  const tgIcon = "flex size-8 shrink-0 items-center justify-center rounded-md text-text-secondary hover:bg-fill hover:text-text-primary";
  const lookCls = variant === "tg" ? tgIcon : iconBtn;
  const attachToggle = () => setPanel(panel === "attach" ? null : "attach");
  const emojiBtn = (
    <button
      type="button"
      aria-label={t("composer.emoji")}
      aria-expanded={panel === "emoji"}
      onClick={() => setPanel(panel === "emoji" ? null : "emoji")}
      className={cn(lookCls, panel === "emoji" && "bg-fill")}
    >
      <Smile className="size-4" />
    </button>
  );
  // WhatsApp: the smiley opens emoji / stickers / GIFs in one picker
  const stickerFaceBtn = emojiBtn;
  const plusBtn = !editing && (
    <button
      type="button"
      aria-label={t("composer.attach")}
      aria-expanded={panel === "attach"}
      onClick={attachToggle}
      className={cn(lookCls, panel === "attach" && "bg-fill")}
    >
      <Plus className="size-4" />
    </button>
  );
  const clipBtn = !editing && (
    <button
      type="button"
      aria-label={t("composer.attach")}
      aria-expanded={panel === "attach"}
      onClick={attachToggle}
      className={cn(lookCls, "text-text-secondary", panel === "attach" && "text-text-primary")}
    >
      <Paperclip className="size-4" />
    </button>
  );
  const imageBtn = (
    <button
      type="button"
      aria-label={t("composer.attach")}
      title={t("composer.photo")}
      aria-expanded={panel === "attach"}
      onClick={attachToggle}
      className={cn(lookCls, panel === "attach" && "bg-fill")}
    >
      <ImageIcon className="size-4" />
    </button>
  );
  const stickerBtn = (
    <button
      type="button"
      aria-label={t("composer.sticker")}
      title={t("composer.sticker")}
      aria-expanded={panel === "stickers"}
      onClick={() => setPanel(panel === "stickers" ? null : "stickers")}
      className={cn(lookCls, panel === "stickers" && "bg-fill")}
    >
      <StickyNote className="size-4" />
    </button>
  );
  const micBtn = (
    <button
      type="button"
      aria-label={t("voice.hold")}
      title={t("voice.hold")}
      disabled={voiceUploading}
      onPointerDown={startVoice}
      onPointerMove={moveVoice}
      onPointerUp={() => void endVoice(false)}
      onPointerCancel={() => void endVoice(true)}
      className={cn(lookCls, "touch-none disabled:opacity-60")}
    >
      {voiceUploading ? <Loader2 className="size-5 animate-spin" /> : <Mic className="size-4" />}
    </button>
  );
  const sendBtn = (
    <button
      type="button"
      aria-label={t("common.send")}
      data-testid="send-button"
      disabled={sendDisabled}
      onClick={() => void handleSend()}
      className={cn(
        "flex shrink-0 items-center justify-center transition-opacity disabled:opacity-40",
        "h-8 w-10 rounded-md bg-accent-primary text-primary-foreground hover:bg-accent-hover"
      )}
    >
      {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
    </button>
  );

  if (blocked) {
    return (
      <div className="flex items-center justify-between gap-3 border-t border-border-subtle bg-surface px-4 py-3 text-sm text-text-secondary">
        <span>{t("composer.blocked")}</span>
        {canUnblock && (
          <button
            type="button"
            onClick={() => updateConversation({ id: conversationId, body: { isBlocked: false } })}
            className="rounded-md bg-surface-elevated px-3 py-1.5 text-xs font-medium text-text-primary hover:bg-border-subtle"
          >
            {t("composer.unblock")}
          </button>
        )}
      </div>
    );
  }

  // Read-only legacy thread (canSend=false): history stays readable, nothing can be sent.
  if (readOnly) {
    const reasonKey = canWrite ? conversation.readOnlyReason : "no_permission";
    const reason =
      reasonKey && t.has(`composer.readOnlyReason.${reasonKey}`) ? t(`composer.readOnlyReason.${reasonKey}`) : null;
    return (
      <div
        data-testid="composer-readonly"
        className="border-t border-border-subtle bg-surface px-4 py-3 text-sm text-text-secondary"
      >
        <p>{t("composer.readOnly")}</p>
        {reason && <p className="mt-0.5 text-xs text-text-tertiary">{reason}</p>}
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="relative border-t border-border-subtle bg-surface" data-testid="composer">
      {/* WhatsApp 24h window banner */}
      {hasWindow && (
        <div
          data-testid="window-banner"
          className={cn(
            "flex items-center gap-2 border-b px-4 py-1.5 text-[12px]",
            windowClosed
              ? "border-border-subtle bg-warning-bg text-warning"
              : "border-border-subtle bg-fill text-text-secondary"
          )}
        >
          <Clock className="size-3.5 shrink-0" />
          <span className="min-w-0 flex-1">
            {windowClosed ? t("composer.windowClosed") : t("composer.windowOpen", { time: remainingLabel })}
          </span>
          <button
            type="button"
            onClick={() => setPanel(panel === "templates" ? null : "templates")}
            className="shrink-0 rounded-md border border-border-strong bg-surface px-2 py-0.5 font-medium text-text-primary hover:bg-fill"
          >
            {t("composer.useTemplate")}
          </button>
        </div>
      )}

      {/* Reply / edit bar */}
      {(replyTo || editing) && (
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-2">
          {editing ? <Pencil className="size-4 shrink-0" style={{ color: theme.accent }} /> : <Reply className="size-4 shrink-0" style={{ color: theme.accent }} />}
          <div className="min-w-0 flex-1 border-l-2 pl-2" style={{ borderColor: theme.accent }}>
            <div className="text-xs font-semibold" style={{ color: theme.accent }}>
              {editing
                ? t("composer.editing")
                : t("composer.replyingTo", {
                    name:
                      replyTo?.senderName ??
                      (replyTo?.direction === "Outbound" ? t("list.you") : t("message.customer")),
                  })}
            </div>
            <div className="truncate text-xs text-text-secondary">
              {(editing ?? replyTo)?.content || t("message.attachment")}
            </div>
          </div>
          <button
            type="button"
            aria-label={t("common.cancel")}
            onClick={editing ? onCancelEdit : onCancelReply}
            className="text-text-tertiary hover:text-text-primary"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* Pending template chip */}
      {(template || waTemplate) && (
        <div className="flex items-center gap-2 border-b border-border-subtle px-4 py-2 text-xs">
          <FileText className="size-4 shrink-0 text-text-tertiary" />
          <span className="min-w-0 flex-1 truncate text-text-secondary">
            {template ? `${template.name}: ${template.content}` : t("templates.chip", { name: waTemplate?.ref.name ?? "", lang: waTemplate?.ref.languageCode ?? "" })}
          </span>
          <button
            type="button"
            aria-label={t("common.cancel")}
            onClick={() => {
              setTemplate(null);
              setWaTemplate(null);
            }}
          >
            <X className="size-4 text-text-tertiary hover:text-text-primary" />
          </button>
        </div>
      )}

      {/* Pending attachments */}
      {files.length > 0 && (
        <div className="flex gap-2 overflow-x-auto border-b border-border-subtle px-4 py-2">
          {files.map((f) => (
            <div
              key={f.localId}
              data-testid="pending-file"
              className="relative flex w-40 shrink-0 items-center gap-2 rounded-lg bg-surface-elevated p-1.5 pr-6"
            >
              {f.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.previewUrl} alt="" className="size-10 rounded-md object-cover" />
              ) : (
                <span className="flex size-10 items-center justify-center rounded-md bg-surface">
                  <FileText className="size-5 text-text-tertiary" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-medium">{f.file.name}</span>
                <span className="block text-[10px] text-text-tertiary">
                  {f.status === "error" ? t("composer.uploadFailed") : formatFileSize(f.file.size)}
                </span>
              </span>
              {f.status === "uploading" && (
                <span className="absolute inset-x-1.5 bottom-0.5 h-0.5 overflow-hidden rounded bg-border-subtle">
                  <span className="block h-full" style={{ width: `${f.progress}%`, background: theme.accent }} />
                </span>
              )}
              <button
                type="button"
                aria-label={t("common.cancel")}
                onClick={() => removeFile(f.localId)}
                className="absolute top-1 right-1 text-text-tertiary hover:text-text-primary"
              >
                <X className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {channel === "Email" && (
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder={t("composer.subject")}
          className="w-full border-b border-border-subtle bg-transparent px-4 py-2 text-sm placeholder:text-text-tertiary focus:outline-none"
        />
      )}

      {/* Floating panels */}
      {(panel === "emoji" || panel === "stickers") && (
        <div className={cn("absolute bottom-full z-30 mb-2", variant === "tg" ? "right-2" : "left-2")}>
          <ChatPicker
            key={panel}
            initialTab={panel === "stickers" ? (caps?.canSendSticker ? "stickers" : "gifs") : "emoji"}
            canSendSticker={!!caps?.canSendSticker}
            onEmoji={(c) => insertAtCursor(c)}
            onSticker={sendSticker}
            canSendGif={!!caps?.canSendGif}
            onGif={sendGif}
          />
        </div>
      )}
      {panel === "attach" && (
        <div className={cn("absolute bottom-full z-30 mb-2 w-48 overflow-hidden rounded-[10px] border border-border-subtle bg-surface py-1 shadow-lg", variant === "ig" ? "right-14" : "left-3")}>
          {(caps?.canSendImage || caps?.canSendVideo) && (
            <button
              type="button"
              onClick={() => photoInput.current?.click()}
              className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated"
            >
              <ImageIcon className="size-4 text-text-tertiary" />
              {t("composer.photoVideo")}
            </button>
          )}
          <button
            type="button"
            aria-label={t("composer.templates")}
            onClick={() => setPanel("templates")}
            className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated"
          >
            <FileText className="size-4 text-text-tertiary" />
            {t("composer.templates")}
          </button>
          {caps?.canSendFile && (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex w-full items-center gap-3 px-3 py-2 text-sm hover:bg-surface-elevated"
            >
              <FileText className="size-4 text-text-tertiary" />
              {t("composer.file")}
            </button>
          )}
        </div>
      )}
      {panel === "templates" && (
        <div className="absolute right-2 bottom-full z-30 mb-2">
          <TemplatesPanel
            channel={channel}
            accountId={conversation.channelAccountId}
            whatsAppWindowClosed={windowClosed}
            onPickCrmTemplate={(tpl) => {
              setTemplate(tpl);
              setWaTemplate(null);
              setPanel(null);
            }}
            onPickWhatsApp={(picked) => {
              setWaTemplate(picked);
              setTemplate(null);
              setPanel(null);
            }}
          />
        </div>
      )}

      <input
        ref={photoInput}
        type="file"
        hidden
        multiple
        accept={[caps?.canSendImage && "image/*", caps?.canSendVideo && "video/*"].filter(Boolean).join(",") || "image/*"}
        onChange={(e) => {
          addFiles(e.target.files, false);
          e.target.value = "";
        }}
      />
      <input
        ref={fileInput}
        type="file"
        hidden
        multiple
        onChange={(e) => {
          addFiles(e.target.files, true);
          e.target.value = "";
        }}
      />

      {/* Recording bar replaces the input row while recording */}
      {recorder.isRecording ? (
        <div className="flex items-center gap-3 px-4 py-3" data-testid="recording-bar">
          <span className="size-2.5 animate-pulse rounded-full bg-red-500" />
          <span className="w-10 text-sm tabular-nums">{formatDuration(recorder.elapsed)}</span>
          <div className="flex h-8 min-w-0 flex-1 items-center gap-[2px] overflow-hidden">
            {recorder.levels.map((l, i) => (
              <span
                key={i}
                className="w-[3px] shrink-0 rounded-full"
                style={{ height: `${Math.max(10, l * 100)}%`, background: theme.accent }}
              />
            ))}
          </div>
          <span className={cn("flex items-center gap-1 text-xs", cancelling ? "text-danger" : "text-text-tertiary")}>
            {cancelling ? <Trash2 className="size-4" /> : null}
            {cancelling ? t("voice.releaseToCancel") : `‹ ${t("voice.slideToCancel")}`}
          </span>
          <button
            type="button"
            onPointerMove={moveVoice}
            onPointerUp={() => void endVoice(false)}
            onPointerCancel={() => void endVoice(true)}
            aria-label={t("voice.recording")}
            className="flex size-10 shrink-0 touch-none items-center justify-center rounded-full text-white"
            style={{ background: cancelling ? "var(--danger)" : theme.sendBg }}
          >
            <Mic className="size-5" />
          </button>
        </div>
      ) : (
        <div className="px-3 py-2.5 md:px-4">
          {/* Each channel's composer looks like its own app:
              Instagram: pill, emoji left / mic, image, sticker right.
              WhatsApp : pill, "+" and smiley left / mic (green send) right.
              Telegram : flat bar, paperclip left / smiley, mic (blue send) right. */}
          <div
            className={cn(
              // design C10a: the text on top, the tools in a row under it, sending on the right
              "flex flex-wrap items-center gap-1",
              "rounded-[10px] border border-border-strong bg-surface p-1 focus-within:border-accent-primary focus-within:ring-2 focus-within:ring-ring"
            )}
            data-testid="composer-pill"
            data-variant={variant}
          >
            {variant === "wa" && plusBtn}
            {variant === "tg" && clipBtn}
            {(variant === "ig" || variant === "wa") && (variant === "ig" ? emojiBtn : stickerFaceBtn)}

            <textarea
              ref={taRef}
              value={text}
              rows={1}
              disabled={windowClosed && !waTemplate && !editing}
              onChange={(e) => {
                setText(e.target.value);
                // Typing signal for colleagues viewing this chat, at most every 3 s.
                const nowTs = Date.now();
                if (e.target.value && nowTs - lastTypingSent.current > 3000) {
                  lastTypingSent.current = nowTs;
                  void invokeHub("Typing", conversationId).catch(() => undefined);
                }
              }}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              placeholder={placeholder}
              aria-label={t("composer.placeholder")}
              className="order-first max-h-48 min-h-12 w-full basis-full resize-none bg-transparent px-2 py-2 text-[13px] leading-5 text-text-primary [scrollbar-width:none] placeholder:text-text-secondary focus:outline-none disabled:cursor-not-allowed disabled:opacity-60 [&::-webkit-scrollbar]:hidden"
            />

            {variant === "tg" && emojiBtn}
            <span className="ml-auto flex items-center gap-1">
              {showSend ? (
                sendBtn
              ) : (
                <>
                  {showMic && micBtn}
                  {variant === "ig" && !editing && imageBtn}
                  {variant === "ig" && !editing && (caps?.canSendSticker || caps?.canSendGif) && stickerBtn}
                </>
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
