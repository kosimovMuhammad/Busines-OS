import { cn } from "@/lib/utils";

/** Numbered points (mono index + title + text). No icons: the numbers carry the rhythm. */
export function FeatureList({
  items,
  className,
}: {
  items: { title: string; text: string }[];
  className?: string;
}) {
  return (
    <ol className={cn("grid gap-x-8 gap-y-7", className)}>
      {items.map((item, i) => (
        <li key={item.title} className="flex flex-col gap-2 border-t border-mk-border pt-4">
          <span className="mk-ledger text-xs text-mk-accent-text">
            {String(i + 1).padStart(2, "0")}
          </span>
          <h3 className="text-[15px] font-medium text-mk-text">{item.title}</h3>
          <p className="text-sm leading-relaxed text-mk-muted">{item.text}</p>
        </li>
      ))}
    </ol>
  );
}
