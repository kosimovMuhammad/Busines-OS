import { AlertCircle, Check, CheckCheck, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

// Delivery state of an outbound message: queued / sent / delivered / read / failed.
export function MessageTicks({
  status,
  size = 14,
  className,
  readColor = "#53bdeb",
}: {
  status: string | null | undefined;
  size?: number;
  className?: string;
  readColor?: string;
}) {
  switch (status) {
    case "Queued":
      return <Clock width={size} height={size} className={cn("opacity-70", className)} />;
    case "Failed":
      return <AlertCircle width={size} height={size} className={cn("text-danger", className)} />;
    case "Delivered":
      return <CheckCheck width={size} height={size} className={cn("opacity-70", className)} />;
    case "Read":
      return <CheckCheck width={size} height={size} style={{ color: readColor }} className={className} />;
    case "Sent":
      return <Check width={size} height={size} className={cn("opacity-70", className)} />;
    default:
      return null;
  }
}
