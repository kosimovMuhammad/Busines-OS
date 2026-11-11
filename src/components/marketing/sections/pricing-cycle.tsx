"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Cycle = "monthly" | "yearly";

/**
 * Monthly / yearly switch. Both prices are server-rendered; marketing.css hides the
 * inactive one via [data-cycle]. A native radio group, so arrows and Tab just work.
 */
export function PricingCycle({
  label,
  monthly,
  yearly,
  saveNote,
  children,
}: {
  label: string;
  monthly: string;
  yearly: string;
  saveNote?: string;
  children: ReactNode;
}) {
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const options: { value: Cycle; text: string }[] = [
    { value: "monthly", text: monthly },
    { value: "yearly", text: yearly },
  ];

  return (
    <div data-cycle={cycle}>
      <fieldset className="mb-10 flex flex-wrap items-center gap-3">
        <legend className="sr-only">{label}</legend>
        <div className="inline-flex rounded-lg border border-mk-border p-0.5">
          {options.map((o) => (
            <label
              key={o.value}
              className={cn(
                "relative flex h-9 cursor-pointer items-center rounded-md px-4 text-sm transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-mk-accent-text",
                cycle === o.value ? "bg-mk-s2 text-mk-text" : "text-mk-muted hover:text-mk-text",
              )}
            >
              <input
                type="radio"
                name="mk-billing-cycle"
                value={o.value}
                checked={cycle === o.value}
                onChange={() => setCycle(o.value)}
                className="sr-only"
              />
              {o.text}
            </label>
          ))}
        </div>
        {saveNote && <span className="mk-ledger text-xs text-mk-money">{saveNote}</span>}
      </fieldset>
      {children}
    </div>
  );
}
