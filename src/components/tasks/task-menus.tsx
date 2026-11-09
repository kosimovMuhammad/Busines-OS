"use client";

import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { enUS, ru } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { startOfToday } from "@/lib/tasks/utils";

export type MenuOption = { value: string; label: ReactNode };

// Generic "click a chip, pick one value" dropdown used by filters, bulk actions and the detail panel.
export function OptionMenu({
  trigger,
  options,
  onSelect,
  disabled,
  className,
  contentClassName,
  align = "start",
  side,
}: {
  trigger: ReactNode;
  options: MenuOption[];
  onSelect: (value: string) => void;
  disabled?: boolean;
  className?: string;
  contentClassName?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={disabled} className={className}>
        {trigger}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align={align}
        side={side}
        className={cn("max-h-72 w-auto min-w-44", contentClassName)}
      >
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onClick={() => onSelect(o.value)}>
            {o.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function withTime(day: Date, time: string) {
  const d = new Date(day);
  const [h, m] = time.split(":").map(Number);
  d.setHours(Number.isFinite(h) ? h : 0, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

// Popover with presets (today / tomorrow / in a week / none), month calendar and a time field.
export function DuePicker({
  value,
  onChange,
  trigger,
  className,
  disabled,
  align = "start",
}: {
  value: Date | null;
  onChange: (value: Date | null) => void;
  trigger: ReactNode;
  className?: string;
  disabled?: boolean;
  align?: "start" | "center" | "end";
}) {
  const t = useTranslations("pages.tasks.create");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const time = value
    ? `${String(value.getHours()).padStart(2, "0")}:${String(value.getMinutes()).padStart(2, "0")}`
    : "10:00";

  const pick = (offsetDays: number) => {
    const d = startOfToday();
    d.setDate(d.getDate() + offsetDays);
    onChange(withTime(d, time));
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger disabled={disabled} className={className}>
        {trigger}
      </PopoverTrigger>
      <PopoverContent align={align} className="w-auto flex-row gap-0 p-0">
        <div className="flex w-36 flex-col gap-0.5 border-r border-border-subtle p-2">
          {[
            { label: t("today"), run: () => pick(0) },
            { label: t("tomorrow"), run: () => pick(1) },
            { label: t("nextWeek"), run: () => pick(7) },
            {
              label: t("noDue"),
              run: () => {
                onChange(null);
                setOpen(false);
              },
            },
          ].map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={p.run}
              className="rounded-md px-2 py-1.5 text-left text-sm text-text-primary hover:bg-surface-elevated"
            >
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2 p-2">
          <Calendar
            mode="single"
            locale={locale === "en" ? enUS : ru}
            selected={value ?? undefined}
            defaultMonth={value ?? undefined}
            onSelect={(d) => {
              if (d) onChange(withTime(d, time));
            }}
          />
          <label className="flex items-center gap-2 border-t border-border-subtle px-2 pt-2 text-xs text-text-tertiary">
            {t("time")}
            <input
              type="time"
              value={time}
              disabled={!value}
              onChange={(e) => value && e.target.value && onChange(withTime(value, e.target.value))}
              className="rounded-md border border-border-subtle bg-background px-2 py-1 text-sm text-text-primary"
            />
          </label>
        </div>
      </PopoverContent>
    </Popover>
  );
}
