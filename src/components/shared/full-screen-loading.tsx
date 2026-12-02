import { Layers } from "lucide-react";

export function FullScreenLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex size-10 animate-pulse items-center justify-center rounded-[8px] bg-text-primary text-background">
        <Layers className="size-7" />
      </div>
    </div>
  );
}
