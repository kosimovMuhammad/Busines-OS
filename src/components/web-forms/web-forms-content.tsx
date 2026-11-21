"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Code2,
  Copy,
  ExternalLink,
  FileInput,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useRole } from "@/lib/hooks/useRole";
import {
  useGetWebFormsQuery,
  useRemoveWebFormMutation,
} from "@/lib/api/marketing.api";
import type { WebForm } from "@/types/api";
import { WebFormSheet } from "./web-form-sheet";
import { PageHeader } from "@/components/layout/page-header";

/** Public address of a form and the snippet to paste into a website. */
export function embedCode(origin: string, locale: string, key: string) {
  const url = `${origin}/${locale}/f/${key}`;
  const iframe = `<iframe src="${url}" style="width:100%;max-width:480px;height:560px;border:0" title="Form" loading="lazy"></iframe>`;
  return { url, iframe };
}

function CopyField({ label, value }: { label: string; value: string }) {
  const t = useTranslations("webForms.embed");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("copied"));
    } catch {
      toast.error(t("copyFailed"));
    }
  };
  return (
    <div className="min-w-0 space-y-1.5">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      <div className="flex min-w-0 gap-2">
        <code className="min-w-0 flex-1 overflow-x-auto rounded-lg bg-surface-elevated px-3 py-2 font-mono text-xs whitespace-nowrap text-text-primary">
          {value}
        </code>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          onClick={copy}
          aria-label={t("copy", { what: label })}
        >
          <Copy className="size-3.5" />
        </Button>
      </div>
    </div>
  );
}

/** Website forms: each one turns a visitor's answer into a contact, a deal and a call-back task. */
export function WebFormsContent() {
  const t = useTranslations("webForms");
  const locale = useLocale();
  const { role } = useRole();
  const canEdit = role === "Owner" || role === "Admin" || role === "Manager";
  const { data: forms, isLoading } = useGetWebFormsQuery();
  const [remove] = useRemoveWebFormMutation();
  const [editing, setEditing] = useState<WebForm | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [embedFor, setEmbedFor] = useState<WebForm | null>(null);
  const [deleting, setDeleting] = useState<WebForm | null>(null);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const date = (v: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(v));

  const doDelete = async () => {
    if (!deleting) return;
    try {
      await remove(deleting.id).unwrap();
      toast.success(t("deleted"));
      setDeleting(null);
    } catch {
      // surfaced by errorToastMiddleware
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            {canEdit && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setEditing(null);
                  setSheetOpen(true);
                }}
              >
                <Plus className="size-3.5" />
                {t("create")}
              </Button>
            )}
          </>
        }
      />

      {isLoading ? (
        <Skeleton className="h-40 w-full rounded-2xl" />
      ) : !forms || forms.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-subtle px-6 py-12 text-center">
          <FileInput className="size-7 text-text-tertiary" />
          <p className="max-w-md text-sm text-text-secondary">{t("empty")}</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {forms.map((f) => {
            const { url } = embedCode(origin, locale, f.publicKey);
            return (
              <div
                key={f.id}
                className={cn(
                  "flex flex-col gap-3 rounded-2xl border border-border-subtle bg-surface p-4",
                  !f.isActive && "opacity-60",
                )}
              >
                <div className="flex items-start gap-3">
                  <span
                    className="mt-0.5 size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: f.color }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-text-primary">
                      {f.name}
                    </p>
                    <p className="truncate text-xs text-text-tertiary">
                      {f.title}
                    </p>
                  </div>
                  {!f.isActive && (
                    <span className="rounded-md bg-surface-elevated px-1.5 py-0.5 text-xs text-text-secondary">
                      {t("inactive")}
                    </span>
                  )}
                </div>
                <p className="text-sm text-text-secondary">
                  {t("submissions", { count: f.submissions })}
                  {f.lastSubmissionAt && (
                    <span className="text-text-tertiary">
                      {" "}
                      · {t("last", { date: date(f.lastSubmissionAt) })}
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setEmbedFor(f)}
                  >
                    <Code2 className="size-3.5" />
                    {t("embedButton")}
                  </Button>
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-subtle px-3 text-sm text-text-primary hover:bg-surface-elevated"
                  >
                    <ExternalLink className="size-3.5" />
                    {t("open")}
                  </a>
                  {canEdit && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(f);
                          setSheetOpen(true);
                        }}
                        aria-label={t("edit", { name: f.name })}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDeleting(f)}
                        aria-label={t("delete", { name: f.name })}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <WebFormSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        form={editing}
      />

      <Dialog open={!!embedFor} onOpenChange={(o) => !o && setEmbedFor(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("embed.title")}</DialogTitle>
            <DialogDescription>{t("embed.subtitle")}</DialogDescription>
          </DialogHeader>
          {embedFor && (
            <div className="min-w-0 space-y-4">
              <CopyField
                label={t("embed.link")}
                value={embedCode(origin, locale, embedFor.publicKey).url}
              />
              <CopyField
                label={t("embed.iframe")}
                value={embedCode(origin, locale, embedFor.publicKey).iframe}
              />
              <p className="text-xs text-text-tertiary">{t("embed.utmHint")}</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {t("deleteTitle", { name: deleting?.name ?? "" })}
            </DialogTitle>
            <DialogDescription>{t("deleteText")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleting(null)}
            >
              {t("cancel")}
            </Button>
            <Button type="button" variant="destructive" onClick={doDelete}>
              {t("confirmDelete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
