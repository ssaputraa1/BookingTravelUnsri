import { Role } from "@prisma/client";
import { AdminAuthGate } from "@/components/admin/AdminAuthGate";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminRouteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    return <AdminAuthGate mode="login" />;
  }

  if (user.role !== Role.ADMIN) {
    return (
      <AdminAuthGate
        mode="forbidden"
        currentEmail={user.email}
        currentRole={user.role}
      />
    );
  }

  return (
    <AdminLayout
      user={{
        id: user.id,
        nama: user.nama,
        email: user.email,
        role: user.role,
      }}
    >
      {children}
    </AdminLayout>
  );
}
