"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Copy,
  CornerUpLeft,
  CornerUpRight,
  Pencil,
  Pin,
  PinOff,
  Trash2,
} from "lucide-react";
import type { ChannelCapabilitiesDto, MessageDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";
import { Emoji } from "./emoji";
import { EmojiPicker } from "./emoji-picker";
import { useCan } from "@/lib/hooks/usePermissions";

// Quick reactions, exactly as in the design reference.
export const QUICK_REACTIONS = ["❤️", "😁", "👍", "👎", "🔥", "🥰"];

export type MenuAction =
  | "reply"
  | "pin"
  | "unpin"
  | "copy"
  | "forward"
  | "edit"
  | "delete"
  | "report"
  | "select";

export function MessageContextMenu({
  message,
  x,
  y,
  capabilities,
  canEdit,
  onClose,
  onReact,
  onAction,
}: {
  message: MessageDto;
  x: number;
  y: number;
  capabilities: ChannelCapabilitiesDto | undefined;
  canEdit: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onAction: (action: MenuAction) => void;
}) {
  const t = useTranslations("chat.menu");
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });
  const [pickerOpen, setPickerOpen] = useState(false);

  const deleted = message.isDeleted;
  const inbound = message.direction === "Inbound";
  const caps = capabilities;

  // Only actions the API would accept for this user (communications.* permissions) are offered.
  const canWrite = useCan("communications", "create");
  const canChange = useCan("communications", "update");
  const canRemove = useCan("communications", "delete");

  const showReactions = !deleted && !!caps?.canReact && canWrite;

  const items: { action: MenuAction; label: string; Icon: typeof Pin; danger?: boolean }[] = [];
  if (!deleted && caps?.canReply && canWrite) items.push({ action: "reply", label: t("reply"), Icon: CornerUpLeft });
  if (!deleted && caps?.canPin && canWrite)
    items.push(
      message.isPinned
        ? { action: "unpin", label: t("unpin"), Icon: PinOff }
        : { action: "pin", label: t("pin"), Icon: Pin }
    );
  if (!deleted && message.content) items.push({ action: "copy", label: t("copy"), Icon: Copy });
  if (!deleted && caps?.canForward && canWrite) items.push({ action: "forward", label: t("forward"), Icon: CornerUpRight });
  if (!deleted && canEdit && canChange) items.push({ action: "edit", label: t("edit"), Icon: Pencil });
  if ((caps?.canDeleteLocal || caps?.canDeleteForCustomer) && canRemove)
    items.push({ action: "delete", label: t("delete"), Icon: Trash2 });
  if (!deleted && inbound && canWrite) items.push({ action: "report", label: t("report"), Icon: CircleAlert });
  items.push({ action: "select", label: t("select"), Icon: CircleCheck });

  // Keep the menu inside the viewport.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const pad = 8;
    setPos({
      left: Math.max(pad, Math.min(x, window.innerWidth - width - pad)),
      top: Math.max(pad, Math.min(y, window.innerHeight - height - pad)),
    });
  }, [x, y, pickerOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose]);

  const myReaction = message.reactions.find((r) => r.reactedByMe)?.emoji;

  return createPortal(
    <div
      ref={ref}
      role="menu"
      data-testid="message-context-menu"
      style={{ left: pos.left, top: pos.top }}
      className="fixed z-[90] w-[min(280px,calc(100vw-16px))] space-y-1.5"
      onContextMenu={(e) => e.preventDefault()}
    >
      {showReactions && (
        <div
          data-testid="reaction-bar"
          className="flex items-center justify-between rounded-full bg-[#1c2833]/95 px-2.5 py-1.5 shadow-2xl ring-1 ring-white/5 backdrop-blur"
        >
          {QUICK_REACTIONS.map((e) => (
            <button
              key={e}
              type="button"
              aria-label={e}
              onClick={() => onReact(e)}
              className={cn(
                "flex size-9 items-center justify-center rounded-full transition-transform hover:scale-125",
                myReaction === e && "bg-white/15"
              )}
            >
              <Emoji char={e} size={26} />
            </button>
          ))}
          <button
            type="button"
            aria-label={t("moreReactions")}
            aria-expanded={pickerOpen}
            onClick={() => setPickerOpen((v) => !v)}
            className="flex size-8 items-center justify-center rounded-full bg-white/10 text-white/80 hover:bg-white/20"
          >
            <ChevronDown className={cn("size-4 transition-transform", pickerOpen && "rotate-180")} />
          </button>
        </div>
      )}

      {pickerOpen ? (
        <div className="h-[340px] overflow-hidden rounded-xl bg-surface shadow-2xl ring-1 ring-border-subtle">
          <EmojiPicker onPick={onReact} />
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl bg-[#17212b]/95 py-1.5 text-white shadow-2xl ring-1 ring-white/5 backdrop-blur">
          {items.map(({ action, label, Icon, danger }) => (
            <button
              key={action}
              type="button"
              role="menuitem"
              data-action={action}
              onClick={() => onAction(action)}
              className={cn(
                "flex w-full items-center gap-4 px-4 py-2.5 text-left text-[13px] transition-colors hover:bg-white/10",
                danger && "text-red-400"
              )}
            >
              <Icon className="size-5 shrink-0 text-white/80" strokeWidth={1.6} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}
