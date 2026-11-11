import { Link } from "@/i18n/navigation";
import { htmlLang, localeLabels, locales } from "@/lib/marketing/site";
import { cn } from "@/lib/utils";

/** RU / TJ / EN as plain links: works without JavaScript and is crawlable. */
export function LocaleSwitcher({
  current,
  label,
  className,
}: {
  current: string;
  label: string;
  className?: string;
}) {
  return (
    <nav aria-label={label} className={className}>
      <ul className="inline-flex items-center rounded-lg border border-mk-border p-0.5">
        {locales.map((l) => {
          const active = l === current;
          return (
            <li key={l}>
              <Link
                href="/"
                prefetch={false}
                locale={l}
                hrefLang={htmlLang[l]}
                lang={htmlLang[l]}
                aria-current={active ? "page" : undefined}
                title={localeLabels[l].name}
                className={cn(
                  "mk-ledger flex h-7 min-w-9 items-center justify-center rounded-md px-2 text-xs transition-colors",
                  active
                    ? "bg-mk-s2 text-mk-text"
                    : "text-mk-muted hover:text-mk-text",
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
