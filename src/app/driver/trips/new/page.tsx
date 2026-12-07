import { StatusVerifikasi } from "@prisma/client";
import { CreateTripForm } from "@/components/driver/CreateTripForm";
import { DriverVerificationNotice } from "@/components/driver/DriverVerificationNotice";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DriverNewTripPage() {
  const user = await getCurrentUser();

  if (!user || user.statusVerifikasi !== StatusVerifikasi.DISETUJUI) {
    return (
      <DriverVerificationNotice status={user?.statusVerifikasi ?? null} />
    );
  }

  return <CreateTripForm />;
}
