"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Link, usePathname } from "@/i18n/navigation";
import { htmlLang, localeLabels, locales } from "@/lib/marketing/site";
import { cn } from "@/lib/utils";

/**
 * RU / TJ / EN for the sign-in pages: same look as the landing switcher, but it
 * keeps the current page and query (e.g. /register?email=… on the verify step).
 */
export function AuthLocaleSwitcher({ current, label }: { current: string; label: string }) {
  return (
    <Suspense fallback={<Switcher current={current} label={label} query={{}} />}>
      <WithQuery current={current} label={label} />
    </Suspense>
  );
}

function WithQuery({ current, label }: { current: string; label: string }) {
  const params = useSearchParams();
  return <Switcher current={current} label={label} query={Object.fromEntries(params.entries())} />;
}

function Switcher({
  current,
  label,
  query,
}: {
  current: string;
  label: string;
  query: Record<string, string>;
}) {
  const pathname = usePathname();
  return (
    <nav aria-label={label}>
      <ul className="inline-flex items-center rounded-lg border border-mk-border p-0.5">
        {locales.map((l) => {
          const active = l === current;
          return (
            <li key={l}>
              <Link
                href={{ pathname, query }}
                locale={l}
                prefetch={false}
                hrefLang={htmlLang[l]}
                lang={htmlLang[l]}
                aria-current={active ? "page" : undefined}
                title={localeLabels[l].name}
                className={cn(
                  "mk-ledger flex h-7 min-w-9 items-center justify-center rounded-md px-2 text-xs transition-colors",
                  active ? "bg-mk-s2 text-mk-text" : "text-mk-muted hover:text-mk-text",
                )}
              >
                <span aria-hidden>{localeLabels[l].short}</span>
                <span className="sr-only">{localeLabels[l].name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
