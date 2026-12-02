"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Loader2, Search } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { resolveDisplayName } from "@/lib/chat/channels";
import type { DeleteScope } from "@/lib/api/messages.api";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./chat-avatar";

// ---------- Forward ----------

export function ForwardDialog({
  open,
  count,
  excludeConversationId,
  onOpenChange,
  onForward,
}: {
  open: boolean;
  count: number;
  excludeConversationId?: string;
  onOpenChange: (open: boolean) => void;
  onForward: (targetIds: string[]) => Promise<boolean>;
}) {
  const t = useTranslations("chat");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const debounced = useDebounce(search.trim(), 300);

  const { data, isLoading } = useGetConversationsQuery(
    { search: debounced || undefined, limit: 50 },
    { skip: !open }
  );
  const items = (data?.items ?? []).filter((c) => !c.isBlocked);

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const submit = async () => {
    setBusy(true);
    const ok = await onForward(picked);
    setBusy(false);
    if (ok) {
      setPicked([]);
      setSearch("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("forward.title", { count })}</DialogTitle>
          <DialogDescription>{t("forward.description")}</DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-text-tertiary" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("list.search")}
            className="w-full rounded-md border border-border-strong bg-surface py-1.5 pr-3 pl-9 text-[13px] focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
          />
        </div>
        <div className="max-h-[300px] min-h-[120px] overflow-y-auto rounded-lg border border-border-subtle">
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-4 animate-spin text-text-tertiary" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-8 text-center text-sm text-text-tertiary">{t("list.noResults")}</p>
          ) : (
            items.map((c) => {
              const name = resolveDisplayName(c, t("list.unknownContact"));
              const on = picked.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  data-testid="forward-row"
                  data-conversation-id={c.id}
                  onClick={() => toggle(c.id)}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-surface-elevated"
                >
                  <ChatAvatar name={name} src={c.avatarUrl} size={34} channel={c.channel} />
                  <span className="min-w-0 flex-1 truncate text-sm">{name}</span>
                  {c.id === excludeConversationId && (
                    <span className="text-[11px] text-text-tertiary">{t("forward.current")}</span>
                  )}
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full border-2",
                      on ? "border-accent-primary bg-accent-primary text-primary-foreground" : "border-text-tertiary"
                    )}
                  >
                    {on && <Check className="size-3" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button onClick={submit} disabled={!picked.length || busy} data-testid="forward-send">
            {busy && <Loader2 className="size-4 animate-spin" />}
            {t("forward.send", { count: picked.length })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Delete ----------

export function DeleteDialog({
  open,
  count,
  canDeleteLocal,
  canDeleteForEveryone,
  noUnsendChannel,
  onOpenChange,
  onDelete,
}: {
  open: boolean;
  count: number;
  canDeleteLocal: boolean;
  /** Second option only when the channel capabilities allow it. */
  canDeleteForEveryone: boolean;
  /** Set when the channel cannot unsend (e.g. Instagram): its name, to explain that only the CRM copy goes. */
  noUnsendChannel?: string | null;
  onOpenChange: (open: boolean) => void;
  onDelete: (scope: DeleteScope) => Promise<boolean>;
}) {
  const t = useTranslations("chat");
  const [busy, setBusy] = useState<DeleteScope | null>(null);

  const run = async (scope: DeleteScope) => {
    setBusy(scope);
    const ok = await onDelete(scope);
    setBusy(null);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("delete.title", { count })}</DialogTitle>
          <DialogDescription>{t("delete.description")}</DialogDescription>
        </DialogHeader>
        {!canDeleteForEveryone && noUnsendChannel && (
          <p className="rounded-lg bg-warning-bg px-3 py-2 text-xs leading-relaxed text-text-secondary" data-testid="delete-no-unsend">
            {t("delete.noUnsend", { channel: noUnsendChannel })}
          </p>
        )}
        <div className="flex flex-col gap-2">
          {canDeleteLocal && (
            <Button variant="outline" disabled={!!busy} onClick={() => run("local")} data-testid="delete-local">
              {busy === "local" && <Loader2 className="size-4 animate-spin" />}
              {t("delete.forMe")}
            </Button>
          )}
          {canDeleteForEveryone && (
            <Button
              variant="destructive"
              disabled={!!busy}
              onClick={() => run("everyone")}
              data-testid="delete-everyone"
            >
              {busy === "everyone" && <Loader2 className="size-4 animate-spin" />}
              {t("delete.forEveryone")}
            </Button>
          )}
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------- Report ----------

const REASONS = ["spam", "abuse", "inappropriate", "fraud", "other"] as const;

export function ReportDialog({
  open,
  onOpenChange,
  onReport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReport: (reason: string, blockSender: boolean) => Promise<boolean>;
}) {
  const t = useTranslations("chat");
  const [reason, setReason] = useState<(typeof REASONS)[number]>("spam");
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    // Stored server-side as plain text: send the English key so reports stay consistent across locales.
    const ok = await onReport(reason, block);
    setBusy(false);
    if (ok) {
      setBlock(false);
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t("report.title")}</DialogTitle>
          <DialogDescription>{t("report.description")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1" role="radiogroup">
          {REASONS.map((r) => (
            <label
              key={r}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-surface-elevated",
                reason === r && "bg-surface-elevated"
              )}
            >
              <input
                type="radio"
                name="report-reason"
                checked={reason === r}
                onChange={() => setReason(r)}
                className="accent-[var(--accent-primary)]"
              />
              {t(`report.reasons.${r}`)}
            </label>
          ))}
        </div>
        <label className="flex cursor-pointer items-center gap-2 px-1 text-sm text-text-secondary">
          <input
            type="checkbox"
            checked={block}
            onChange={(e) => setBlock(e.target.checked)}
            className="accent-[var(--accent-primary)]"
          />
          {t("report.blockSender")}
        </label>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="destructive" onClick={submit} disabled={busy} data-testid="report-submit">
            {busy && <Loader2 className="size-4 animate-spin" />}
            {t("report.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
