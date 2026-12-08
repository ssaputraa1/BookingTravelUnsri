import { Role } from "@prisma/client";
import {
  MobileLayout,
  type MobileNavItem,
} from "@/components/mobile/MobileLayout";
import { StudentAuthGate } from "@/components/student/StudentAuthGate";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function BookingPaymentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    return <StudentAuthGate mode="login" />;
  }

  if (user.role !== Role.MAHASISWA) {
    return (
      <StudentAuthGate
        mode="forbidden"
        currentEmail={user.email}
        currentRole={user.role}
      />
    );
  }

  const navItems: MobileNavItem[] = [
    {
      href: "/student",
      label: "Cari",
      iconKey: "search",
      exact: true,
    },
    {
      href: "/student/bookings",
      label: "Riwayat",
      iconKey: "bookings",
    },
    {
      href: "/student/profile",
      label: "Profil",
      iconKey: "profile",
    },
  ];

  return (
    <MobileLayout
      roleLabel="MAHASISWA UNSRI"
      userName={user.nama}
      notificationHref="/student/notifications"
      statusBadge={
        user.nim
          ? {
              text: user.nim,
              tone: "green",
            }
          : undefined
      }
      navItems={navItems}
    >
      {children}
    </MobileLayout>
  );
}
