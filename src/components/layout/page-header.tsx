import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The one page header of the app, so every page starts the same way: a serif title (with the carpet swatch in the
 * Tajik design), an optional subtitle, something next to the title (e.g. the pipeline), the page's actions on the
 * right - every button there gets the same height and shape (see .page-actions) - and a thin gold rule under it.
 */
export function PageHeader({
  title,
  subtitle,
  actions,
  beside,
  className,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  beside?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("page-header flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-[#c8a165]/40 pb-5", className)}>
      <div className="min-w-0">
        <h1 className="page-title flex items-center gap-3 font-display text-4xl leading-none font-semibold tracking-tight text-text-primary sm:text-5xl">
          {/* a torn carpet swatch in the Tajik design; hidden in the classic one */}
          <span aria-hidden className="page-title-mark hidden" />
          {title}
        </h1>
        {subtitle && <p className="mt-2 text-sm text-text-secondary">{subtitle}</p>}
      </div>
      {beside}
      {actions && <div className="page-actions ml-auto flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** The search box every list page uses: same height and shape everywhere. */
export function SearchInput({
  value,
  onChange,
  placeholder,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <label className={cn("relative block w-full max-w-sm", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-text-tertiary" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-10 w-full rounded-full border border-border-subtle bg-surface pr-4 pl-11 text-sm text-text-primary shadow-[0_1px_2px_rgba(60,30,20,0.05)] placeholder:text-text-tertiary focus:ring-2 focus:ring-[#c8a165]/40 focus:outline-none"
      />
    </label>
  );
}
