import { Skeleton } from "@/components/ui/skeleton";

// Same shape as ContactCard; flat blocks, no shimmer.
export function ContactCardSkeleton() {
  const block = "animate-none bg-surface-elevated";
  return (
    <div className="flex h-full flex-col gap-3 rounded-[10px] border border-border-subtle bg-surface p-4">
      <div className="flex items-start gap-3">
        <Skeleton className={`${block} size-10 rounded-full`} />
        <div className="flex-1 space-y-2 pt-1">
          <Skeleton className={`${block} h-4 w-3/4`} />
          <Skeleton className={`${block} h-3 w-1/2`} />
        </div>
      </div>
      <Skeleton className={`${block} h-3 w-24`} />
      <div className="h-px bg-border-subtle" />
      <Skeleton className={`${block} h-3 w-32`} />
      <Skeleton className={`${block} h-3 w-40`} />
      <div className="flex gap-1.5">
        <Skeleton className={`${block} h-5 w-14`} />
        <Skeleton className={`${block} h-5 w-14`} />
      </div>
      <div className="mt-auto h-px bg-border-subtle" />
      <Skeleton className={`${block} h-4 w-28`} />
    </div>
  );
}
