import { cn } from "@/lib/utils";

const PALETTE = [
  "bg-indigo-500/15 text-indigo-300",
  "bg-emerald-500/15 text-emerald-300",
  "bg-amber-500/15 text-amber-300",
  "bg-sky-500/15 text-sky-300",
  "bg-rose-500/15 text-rose-300",
  "bg-violet-500/15 text-violet-300",
];

export function contactInitials(first: string, last?: string | null) {
  // Array.from keeps emoji / surrogate pairs whole (first?.[0] would cut them in half and render "�").
  return `${Array.from(first ?? "")[0] ?? ""}${Array.from(last ?? "")[0] ?? ""}`.toUpperCase() || "?";
}

function hash(value: string) {
  let h = 0;
  for (let i = 0; i < value.length; i++) h = (h * 31 + value.charCodeAt(i)) >>> 0;
  return h;
}

export function ContactAvatar({
  id,
  firstName,
  lastName,
  className,
}: {
  id: string;
  firstName: string;
  lastName?: string | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        PALETTE[hash(id) % PALETTE.length],
        className
      )}
    >
      {contactInitials(firstName, lastName)}
    </div>
  );
}
