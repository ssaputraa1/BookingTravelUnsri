import { StatusVerifikasi } from "@prisma/client";
import { DriverTripHistory } from "@/components/driver/DriverTripHistory";
import { DriverVerificationNotice } from "@/components/driver/DriverVerificationNotice";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DriverHistoryPage() {
  const user = await getCurrentUser();

  if (!user || user.statusVerifikasi !== StatusVerifikasi.DISETUJUI) {
    return (
      <DriverVerificationNotice status={user?.statusVerifikasi ?? null} />
    );
  }

  return <DriverTripHistory />;
}
