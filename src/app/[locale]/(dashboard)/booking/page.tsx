import { RouteGuard } from "@/components/guards/route-guard";
import { BookingPagesContent } from "@/components/booking/booking-pages-content";

export default function BookingPage() {
  return (
    <RouteGuard module="booking">
      <BookingPagesContent />
    </RouteGuard>
  );
}
