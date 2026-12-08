import { Role, StatusVerifikasi } from "@prisma/client";
import { DriverAuthGate } from "@/components/driver/DriverAuthGate";
import {
  MobileLayout,
  type MobileNavItem,
} from "@/components/mobile/MobileLayout";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function DriverRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    return <DriverAuthGate mode="login" />;
  }

  if (user.role !== Role.SUPIR) {
    return (
      <DriverAuthGate
        mode="forbidden"
        currentEmail={user.email}
        currentRole={user.role}
      />
    );
  }

  const navItems: MobileNavItem[] = [
    {
      href: "/driver/trips",
      label: "Jadwal",
      iconKey: "trips",
      exact: true,
    },
    {
      href: "/driver/trips/new",
      label: "Posting",
      iconKey: "plus",
      exact: true,
    },
    {
      href: "/driver/history",
      label: "Riwayat",
      iconKey: "history",
    },
    {
      href: "/supir/saldo",
      label: "Saldo",
      iconKey: "wallet",
    },
    {
      href: "/driver/profile",
      label: "Profil",
      iconKey: "profile",
    },
  ];

  const statusTone =
    user.statusVerifikasi === StatusVerifikasi.DISETUJUI
      ? "green"
      : user.statusVerifikasi === StatusVerifikasi.DITOLAK
      ? "red"
      : "amber";

  return (
    <MobileLayout
      roleLabel="MITRA SUPIR"
      userName={user.nama}
      notificationHref="/driver/notifications"
      statusBadge={{
        text:
          user.statusVerifikasi === StatusVerifikasi.DISETUJUI
            ? "TERVERIFIKASI"
            : user.statusVerifikasi ?? "PENDING",
        tone: statusTone,
      }}
      navItems={navItems}
    >
      {children}
    </MobileLayout>
  );
}
