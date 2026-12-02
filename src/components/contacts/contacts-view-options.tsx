"use client";

import { useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Check, Columns3, RotateCcw } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { DEFAULT_CONTACT_COLUMNS, type ContactColumns } from "./contacts-table";

export type Density = "comfortable" | "compact";
type Prefs = { columns: ContactColumns; density: Density };

// Design D13: columns and density are a per-browser choice of the table, not a company setting.
const KEY = "bos.contacts.view";
// built on first use: contacts-table imports this file too, so its exports are not ready at load time
let defaults: Prefs | null = null;
const DEFAULTS_OF = () => (defaults ??= { columns: DEFAULT_CONTACT_COLUMNS, density: "comfortable" });
const listeners = new Set<() => void>();
let cache: Prefs | null = null;

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULTS_OF();
    const v = JSON.parse(raw) as Partial<Prefs>;
    return { columns: { ...DEFAULT_CONTACT_COLUMNS, ...v.columns }, density: v.density === "compact" ? "compact" : "comfortable" };
  } catch {
    return DEFAULTS_OF();
  }
}
function save(next: Prefs) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* private mode: this visit only */
  }
  listeners.forEach((l) => l());
}

export function useContactViewPrefs(): [Prefs, (p: Prefs) => void] {
  const value = useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => (cache ??= read()),
    DEFAULTS_OF
  );
  return [value, save];
}

const ORDER: (keyof ContactColumns)[] = ["phone", "email", "company", "branch", "owner", "tags", "deals", "activity"];
const LABEL: Record<keyof ContactColumns, string> = {
  phone: "columnPhone",
  email: "columnEmail",
  company: "columnCompany",
  branch: "columnBranch",
  owner: "columnOwner",
  tags: "columnTags",
  deals: "columnDeals",
  activity: "columnActivity",
};

/** "Comfortable / Compact" + the "Columns" menu above the table. */
export function ContactsViewOptions() {
  const t = useTranslations("pages.contacts");
  const [prefs, setPrefs] = useContactViewPrefs();
  return (
    <div className="flex items-center gap-2">
      <div className="flex rounded-md bg-fill p-0.5" role="radiogroup" aria-label={t("density.label")}>
        {(["comfortable", "compact"] as Density[]).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={prefs.density === d}
            onClick={() => setPrefs({ ...prefs, density: d })}
            className={cn(
              "h-7 rounded-[5px] px-2.5 text-[12px]",
              prefs.density === d ? "bg-surface font-medium text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
            )}
          >
            {t(`density.${d}`)}
          </button>
        ))}
      </div>
      <Popover>
        <PopoverTrigger className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5 text-[13px] font-medium text-text-primary hover:bg-fill">
          <Columns3 className="size-3.5" />
          {t("columnsMenu")}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-56 gap-0 p-1">
          <p className="px-2 py-1.5 text-[11px] text-text-tertiary">{t("columnsMenu")}</p>
          <div className="flex items-center justify-between px-2 py-1.5 text-[13px] text-text-tertiary">
            {t("columnName")}
            <Check className="size-3.5" />
          </div>
          {ORDER.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setPrefs({ ...prefs, columns: { ...prefs.columns, [k]: !prefs.columns[k] } })}
              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-[13px] text-text-primary hover:bg-fill"
            >
              {t(LABEL[k])}
              {prefs.columns[k] && <Check className="size-3.5 text-accent-text" />}
            </button>
          ))}
          <div className="my-1 h-px bg-border-subtle" />
          <button
            type="button"
            onClick={() => setPrefs(DEFAULTS_OF())}
            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] text-text-secondary hover:bg-fill hover:text-text-primary"
          >
            <RotateCcw className="size-3.5" />
            {t("columnsReset")}
          </button>
        </PopoverContent>
      </Popover>
    </div>
  );
}
