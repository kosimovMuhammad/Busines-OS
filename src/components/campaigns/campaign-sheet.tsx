"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  AlertTriangle,
  Loader2,
  Mail,
  MessageCircle,
  MessageSquareText,
  Send,
  Users,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  smsParts,
  useCreateCampaignMutation,
  usePreviewCampaignQuery,
} from "@/lib/api/marketing.api";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useGetBranchesQuery } from "@/lib/api/branches.api";
import { useGetClientCompaniesQuery } from "@/lib/api/clientCompanies.api";
import type { CampaignAudience, CampaignChannel } from "@/types/api";

const inputClass =
  "w-full rounded-md border border-border-strong bg-surface px-2.5 py-1.5 text-[13px] text-text-primary placeholder:text-text-tertiary focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none";

export const CHANNELS: { id: CampaignChannel; icon: typeof Send }[] = [
  { id: "Sms", icon: MessageSquareText },
  { id: "Whatsapp", icon: MessageCircle },
  { id: "Telegram", icon: Send },
  { id: "Email", icon: Mail },
];

const PLACEHOLDERS = [
  "contact.firstName",
  "contact.name",
  "contact.company",
] as const;

/** Wait until the value has been still for a moment (the audience preview is a server call). */
function useDebounced<T>(value: T, ms = 400) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      {children}
      {hint && <span className="block text-xs text-text-tertiary">{hint}</span>}
    </label>
  );
}

/** New campaign: channel, who gets it (with a live count of who can be reached), the text, then send. */
function StepLabel({ n, label }: { n: number; label: string }) {
  return (
    <p className="flex items-center gap-2 border-b border-border-soft pb-1.5 text-[12px] font-medium text-text-secondary">
      <span className="flex size-5 items-center justify-center rounded-full bg-selected text-[11px] font-semibold text-selected-ink">{n}</span>
      {label}
    </p>
  );
}

export function CampaignSheet({
  open,
  onOpenChange,
  onCreated,
  presetContactIds,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (id: string) => void;
  /** Send to exactly these contacts (e.g. the clients picked on the lost-clients list); the filters are hidden. */
  presetContactIds?: string[];
}) {
  const t = useTranslations("campaigns.new");
  const [name, setName] = useState("");
  const [channel, setChannel] = useState<CampaignChannel>("Sms");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [tags, setTags] = useState("");
  const [branchId, setBranchId] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [clientCompanyId, setClientCompanyId] = useState("");
  const [confirming, setConfirming] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName("");
      setChannel("Sms");
      setSubject("");
      setText("");
      setTags("");
      setBranchId("");
      setOwnerId("");
      setClientCompanyId("");
      setConfirming(false);
    }
  }

  const { data: users = [] } = useGetUsersQuery(undefined, { skip: !open });
  const { data: branches = [] } = useGetBranchesQuery(undefined, {
    skip: !open,
  });
  const { data: companies } = useGetClientCompaniesQuery(
    { limit: 100 },
    { skip: !open },
  );
  const [create, { isLoading }] = useCreateCampaignMutation();

  const preset = presetContactIds && presetContactIds.length > 0;
  const audience: CampaignAudience = preset
    ? { contactIds: presetContactIds }
    : {
        tags: tags
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        branchId: branchId || undefined,
        ownerId: ownerId || undefined,
        clientCompanyId: clientCompanyId || undefined,
      };
  const previewArgs = useDebounced({ channel, audience });
  const { data: preview, isFetching: previewing } = usePreviewCampaignQuery(
    previewArgs,
    { skip: !open },
  );

  const parts = channel === "Sms" ? smsParts(text) : 0;
  const problem = !name.trim()
    ? "name"
    : !text.trim()
      ? "text"
      : channel === "Email" && !subject.trim()
        ? "subject"
        : null;
  const blocked = !!preview?.channelProblem || (preview?.reachable ?? 0) === 0;
  const sample = preview?.sample[0];
  const example = sample
    ? text
        .replace(/\{\{\s*contact\.firstName\s*\}\}/gi, sample.split(" ")[0])
        .replace(/\{\{\s*contact\.name\s*\}\}/gi, sample)
        .replace(/\{\{\s*contact\.company\s*\}\}/gi, "…")
    : null;

  const insert = (token: string) => {
    const el = textRef.current;
    const tag = `{{${token}}}`;
    if (!el) return setText((x) => x + tag);
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    setText(text.slice(0, start) + tag + text.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + tag.length, start + tag.length);
    });
  };

  const send = async () => {
    try {
      const c = await create({
        name: name.trim(),
        channel,
        subject: channel === "Email" ? subject.trim() : undefined,
        text: text.trim(),
        audience,
      }).unwrap();
      toast.success(t("started", { count: c.total - c.skipped }));
      onOpenChange(false);
      onCreated(c.id);
    } catch {
      setConfirming(false);
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="center" className="flex flex-col gap-0 w-full sm:max-w-3xl">
        <SheetHeader className="border-b border-border-subtle">
          <SheetTitle>{t("title")}</SheetTitle>
        </SheetHeader>
        {/* design E21b: the steps on the left, the message as the client will see it on the right */}
        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto p-4">
          <StepLabel n={1} label={t("steps.channel")} />
          <Field label={t("name")} hint={t("nameHint")}>
            <input
              aria-label={t("name")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={200}
              placeholder={t("namePlaceholder")}
              className={inputClass}
            />
          </Field>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-text-secondary">
              {t("channel")}
            </span>
            <div
              className="grid grid-cols-4 gap-2"
              role="radiogroup"
              aria-label={t("channel")}
            >
              {CHANNELS.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={channel === id}
                  onClick={() => setChannel(id)}
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-[12px] transition-colors",
                    channel === id
                      ? "border-acc-300 bg-selected text-selected-ink"
                      : "border-border-subtle text-text-secondary hover:bg-fill",
                  )}
                >
                  <Icon className="size-4" />
                  {t(`channels.${id}`)}
                </button>
              ))}
            </div>
            <p className="text-xs text-text-tertiary">
              {t(`channelHints.${channel}`)}
            </p>
          </div>

          <StepLabel n={2} label={t("steps.audience")} />
          <fieldset className="space-y-3 rounded-[10px] border border-border-subtle p-3">
            <legend className="px-1 text-xs font-medium text-text-secondary">
              {t("audience")}
            </legend>
            {preset ? (
              <p className="text-sm text-text-primary">
                {t("presetAudience", { count: presetContactIds.length })}
              </p>
            ) : (
              <>
                <Field label={t("tags")} hint={t("tagsHint")}>
                  <input
                    aria-label={t("tags")}
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="vip, site"
                    className={inputClass}
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label={t("owner")}>
                    <select
                      aria-label={t("owner")}
                      value={ownerId}
                      onChange={(e) => setOwnerId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">{t("anyone")}</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label={t("branch")}>
                    <select
                      aria-label={t("branch")}
                      value={branchId}
                      onChange={(e) => setBranchId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">{t("anyBranch")}</option>
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
                <Field label={t("company")}>
                  <select
                    aria-label={t("company")}
                    value={clientCompanyId}
                    onChange={(e) => setClientCompanyId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">{t("anyCompany")}</option>
                    {(companies?.data ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </Field>
              </>
            )}
            <div
              className="flex items-center gap-2 rounded-md bg-fill px-3 py-2 text-[13px]"
              aria-live="polite"
            >
              {previewing ? (
                <Loader2 className="size-4 animate-spin text-text-tertiary" />
              ) : (
                <Users className="size-4 text-text-tertiary" />
              )}
              {preview ? (
                <span className="text-text-primary">
                  {t("reach", {
                    reachable: preview.reachable,
                    matched: preview.matched,
                  })}
                  {preview.unreachable > 0 && (
                    <span className="text-text-tertiary">
                      {" "}
                      ·{" "}
                      {t(`unreachable.${channel}`, {
                        count: preview.unreachable,
                      })}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-text-tertiary">…</span>
              )}
            </div>
            {preview?.channelProblem && (
              <p className="flex items-start gap-1.5 text-xs text-danger">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                {t(`problems.${preview.channelProblem}`)}
              </p>
            )}
          </fieldset>

          <StepLabel n={3} label={t("steps.message")} />
          {channel === "Email" && (
            <Field label={t("subject")}>
              <input
                aria-label={t("subject")}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                maxLength={300}
                className={inputClass}
              />
            </Field>
          )}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-text-secondary">
                {t("text")}
              </span>
              <span className="text-[11px] text-text-tertiary tabular-nums">
                {text.length}
                {channel === "Sms" &&
                  parts > 0 &&
                  ` · ${t("smsParts", { count: parts })}`}
              </span>
            </div>
            <textarea
              ref={textRef}
              aria-label={t("text")}
              rows={5}
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={4000}
              placeholder={t("textPlaceholder", {
                name: "{{contact.firstName}}",
              })}
              className={inputClass}
            />
            <div className="flex flex-wrap gap-1.5">
              {PLACEHOLDERS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => insert(p)}
                  className="rounded-md border border-border-subtle px-2 py-0.5 text-[11px] text-text-secondary hover:bg-fill"
                >
                  + {t(`placeholders.${p.split(".")[1]}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
        <aside className="border-t border-border-subtle bg-fill/60 p-4 lg:border-t-0 lg:border-l">
          <p className="text-[11px] text-text-tertiary">
            {t("previewTitle")}
            {sample ? ` · ${sample}` : ""}
          </p>
          <div className="mt-3 rounded-[10px] rounded-tl-sm border border-border-subtle bg-surface px-3 py-2 text-[13px] whitespace-pre-wrap text-text-primary">
            {channel === "Email" && subject.trim() && <p className="mb-1 font-semibold">{subject}</p>}
            {(example ?? text).trim() || <span className="text-text-tertiary">{t("previewEmpty")}</span>}
          </div>
        </aside>
        </div>

        <div className="space-y-2 border-t border-border-subtle p-4">
          {problem && (
            <p className="text-xs text-text-tertiary">
              {t(`errors.${problem}`)}
            </p>
          )}
          {confirming ? (
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm text-text-primary">
                {t("confirm", { count: preview?.reachable ?? 0 })}
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirming(false)}
                >
                  {t("back")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={send}
                  disabled={isLoading}
                >
                  {isLoading && <Loader2 className="size-3.5 animate-spin" />}
                  {t("confirmSend")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                {t("cancel")}
              </Button>
              <Button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={!!problem || blocked || previewing}
              >
                <Send className="size-3.5" />
                {t("send")}
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
