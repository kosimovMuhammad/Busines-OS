"use client";

import { useTranslations } from "next-intl";
import { Check, Download, Kanban, MessageCircle, UserPlus, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { cn } from "@/lib/utils";
import type { DashboardHome } from "@/types/api";

/** A company with no clients and no deals yet: the dashboard has nothing to chart. */
export function isNewCompany(d: DashboardHome) {
  const deals = d.funnel.stages.reduce((s, x) => s + x.count, 0);
  return d.footer.contacts < 3 && deals === 0 && d.revenue.months.every((m) => m.revenue === 0);
}

/** Design B6d: four steps that make the dashboard come alive; done steps are struck through. */
export function HomeSetup({ data }: { data: DashboardHome }) {
  const t = useTranslations("pages.dashboard.home.setup");
  const { data: users } = useGetUsersQuery();
  const steps: { key: string; href: string; icon: LucideIcon; done: boolean }[] = [
    { key: "channel", href: "/settings/integrations", icon: MessageCircle, done: false },
    { key: "contacts", href: "/contacts/import", icon: Download, done: data.footer.contacts > 0 },
    { key: "team", href: "/settings/team", icon: UserPlus, done: (users?.length ?? 0) > 1 },
    { key: "pipeline", href: "/settings/pipelines", icon: Kanban, done: false },
  ];
  return (
    <section className="rounded-[10px] border border-border-subtle bg-surface p-5">
      <h2 className="text-[15px] font-semibold text-text-primary">{t("title")}</h2>
      <p className="mt-1 text-[13px] text-text-secondary">{t("subtitle")}</p>
      <ul className="mt-4 space-y-2">
        {steps.map(({ key, href, icon: Icon, done }) => (
          <li key={key} className="flex items-center gap-3 rounded-md border border-border-subtle px-3 py-2.5">
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-md",
                done ? "bg-success-bg text-success" : "border border-border-subtle bg-fill text-text-secondary"
              )}
            >
              {done ? <Check className="size-3.5" /> : <Icon className="size-3.5" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cn("block text-[13px] font-medium", done ? "text-text-tertiary line-through" : "text-text-primary")}>{t(`${key}.title`)}</span>
              <span className="block text-[11px] text-text-tertiary">{t(`${key}.hint`)}</span>
            </span>
            {!done && (
              <Link href={href} className="inline-flex h-7 items-center rounded-md border border-border-strong bg-surface px-2.5 text-[12px] font-medium text-text-primary hover:bg-fill">
                {t("start")}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
