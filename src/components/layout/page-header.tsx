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
    <header className={cn("page-header flex flex-wrap items-center gap-x-4 gap-y-3", className)}>
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h1 className="page-title flex items-center gap-3 text-2xl leading-8 font-semibold tracking-[-0.02em] text-text-primary">
          {/* a torn carpet swatch in the Tajik design; hidden in the classic one */}
          <span aria-hidden className="page-title-mark hidden" />
          {title}
        </h1>
        {subtitle && <p className="text-[13px] text-text-secondary">{subtitle}</p>}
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
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-faint" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-8 w-full rounded-md border border-border-strong bg-surface pr-3 pl-8 text-[13px] text-text-primary placeholder:text-text-faint focus:border-accent-primary focus:ring-3 focus:ring-ring focus:outline-none"
      />
    </label>
  );
}
