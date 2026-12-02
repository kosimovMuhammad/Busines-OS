"use client";

import { useLocale, useTranslations } from "next-intl";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { describeEvent } from "@/lib/tasks/activity";
import { describeContactChange, describeDealChange, eventKind, parseDiff, type ContactLine, type DealLine } from "@/lib/deals/activity";
import { useTaskActivityText } from "@/components/tasks/use-task-activity-text";
import { formatCurrency } from "@/lib/utils";
import type { TaskTimelineEvent } from "@/types/api";
import { intlLocale } from "@/lib/chat/format";

/**
 * Readable text for one entry of the deal feed: deal and contact changes, the deal's tasks, and messages.
 * Returns null for an entry that only touched bookkeeping fields, so the feed can drop it.
 */
export function useDealActivityText(currency: string) {
  const t = useTranslations("pages.deals.detail.activity.log");
  const locale = useLocale();
  const { data: users } = useGetUsersQuery();
  const taskText = useTaskActivityText();
  const date = new Intl.DateTimeFormat(intlLocale(locale), { dateStyle: "medium" });
  const money = (v: number | null) => (v == null ? "—" : formatCurrency(v, currency, locale));

  const dealLine = (l: DealLine): string => {
    switch (l.kind) {
      case "created":
        return t("created", { title: l.title });
      case "title":
        return t("title", { to: l.to });
      case "value":
        return t("value", { from: money(l.from), to: money(l.to) });
      case "probability":
        return t("probability", { from: l.from ?? 0, to: l.to ?? 0 });
      case "closeDate":
        return l.to ? t("closeDate", { date: date.format(new Date(l.to)) }) : t("closeDateCleared");
      case "owner": {
        const name = users?.find((u) => u.id === l.userId)?.name;
        return name ? t("owner", { name }) : t("ownerCleared");
      }
      case "client":
        return t("client");
      case "lostReason":
        return l.to ? t("lostReason", { reason: l.to }) : t("lostReasonCleared");
      case "archived":
        return l.archived ? t("archived") : t("restored");
    }
  };

  const contactLine = (l: ContactLine): string =>
    l.kind === "contactCreated"
      ? t("contactCreated", { name: l.name })
      : t("contactFields", { fields: l.fields.map((f) => t(`fields.${f}`)).join(", ") });

  return (e: TaskTimelineEvent): string | null => {
    const kind = eventKind(e);
    if (e.source !== "ActivityLog") return e.description || null;

    if (kind === "task") {
      const lines = describeEvent(e);
      return lines.length ? t("task", { text: lines.map(taskText).join("; ") }) : null;
    }

    const diff = parseDiff(e.description);
    if (!diff) return e.description || null;
    const lines = kind === "deal" ? describeDealChange(diff).map(dealLine) : kind === "contact" ? describeContactChange(diff).map(contactLine) : [];
    return lines.length ? lines.join("; ") : null;
  };
}
