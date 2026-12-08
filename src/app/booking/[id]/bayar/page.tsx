import { BookingPaymentView } from "@/components/student/BookingPaymentView";
import { isDemoModeEnabled } from "@/lib/demo";

export const dynamic = "force-dynamic";

export default async function BookingPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // DEMO ONLY: Baca DEMO_MODE di server untuk dikirim ke tampilan pembayaran
  const demoMode = isDemoModeEnabled();

  return <BookingPaymentView bookingId={id} initialDemoMode={demoMode} />;
}
