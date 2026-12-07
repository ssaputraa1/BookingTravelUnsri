import { StatusVerifikasi } from "@prisma/client";
import { DriverTripDetail } from "@/components/driver/DriverTripDetail";
import { DriverVerificationNotice } from "@/components/driver/DriverVerificationNotice";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DriverTripDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();

  if (!user || user.statusVerifikasi !== StatusVerifikasi.DISETUJUI) {
    return (
      <DriverVerificationNotice status={user?.statusVerifikasi ?? null} />
    );
  }

  const { id } = await params;

  return <DriverTripDetail tripId={id} />;
}
