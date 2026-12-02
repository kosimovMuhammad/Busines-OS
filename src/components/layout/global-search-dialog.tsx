"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  CircleCheck,
  Contact,
  FileText,
  Gem,
  Mail,
  MessageCircle,
  Search,
  User,
  type LucideIcon,
} from "lucide-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useGlobalSearchQuery } from "@/lib/api/search.api";
import type { SearchResultType } from "@/types/api";

const TYPE_ICONS: Record<SearchResultType, LucideIcon> = {
  contacts: Contact,
  deals: Gem,
  tasks: CircleCheck,
  users: User,
  files: FileText,
  emails: Mail,
  messages: MessageCircle,
};

export function GlobalSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("topbar.search");
  const tType = useTranslations("search.groups");
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<SearchResultType | "all">("all");
  const debouncedQuery = useDebounce(query, 250);
  const trimmed = debouncedQuery.trim();

  const { data, isFetching } = useGlobalSearchQuery(
    { q: trimmed, limit: 5 },
    { skip: trimmed.length < 2 }
  );

  const found = (data?.groups ?? []).filter((g) => g.allowed && g.items.length > 0);
  const groups = found.filter((g) => scope === "all" || g.type === scope);

  const goTo = (link: string) => {
    router.push(link);
    onOpenChange(false);
    setQuery("");
  };

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) setQuery("");
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-24 max-w-xl translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
      >
        <div className="flex items-center gap-3 border-b border-border-subtle px-4 py-2.5">
          <Search className="size-4 shrink-0 text-text-tertiary" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("placeholder")}
            className="w-full bg-transparent text-[14px] text-text-primary placeholder:text-text-tertiary focus:outline-none"
          />
          {found.length > 1 && (
            <div className="flex shrink-0 rounded-md bg-fill p-0.5">
              {(["all", ...found.map((g) => g.type)] as (SearchResultType | "all")[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setScope(k)}
                  className={
                    "h-6 rounded-[5px] px-2 text-[11px] " +
                    (scope === k ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary")
                  }
                >
                  {k === "all" ? t("all") : tType(k)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto p-2">
          {trimmed.length < 2 ? (
            <p className="px-3 py-8 text-center text-sm text-text-tertiary">{t("hint")}</p>
          ) : isFetching && !data ? (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          ) : groups.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-text-tertiary">{t("empty")}</p>
          ) : (
            groups.map((group) => {
              const Icon = TYPE_ICONS[group.type];
              return (
                <div key={group.type} className="mb-1">
                  <p className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-text-tertiary">
                    {tType(group.type)}
                  </p>
                  {group.items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goTo(item.link)}
                      className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-selected focus-visible:bg-selected focus-visible:outline-none"
                    >
                      <Icon className="size-3.5 shrink-0 text-text-tertiary" />
                      <span className="min-w-0 truncate text-[13px] text-text-primary">{item.title}</span>
                      {item.subtitle && <span className="min-w-0 truncate text-[12px] text-text-tertiary">{item.subtitle}</span>}
                    </button>
                  ))}
                </div>
              );
            })
          )}
        </div>

        {trimmed.length >= 2 && (
          <button
            type="button"
            onClick={() => goTo(`/search?q=${encodeURIComponent(trimmed)}`)}
            className="border-t border-border-subtle px-4 py-2 text-left text-[12px] text-accent-text hover:underline"
          >
            {t("viewAll", { query: trimmed })}
          </button>
        )}
      </DialogContent>
    </Dialog>
  );
}
