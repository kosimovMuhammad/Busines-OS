import { PublicBooking } from "@/components/booking/public-booking";

export const metadata = { robots: { index: false, follow: false } };

export default async function PublicBookingPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <PublicBooking bookingKey={key} />;
}
