import { AuthPortalCard } from "@/components/auth/AuthPortalCard";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <AuthPortalCard
      currentUser={
        user
          ? {
              id: user.id,
              nama: user.nama,
              email: user.email,
              role: user.role,
              statusVerifikasi: user.statusVerifikasi,
            }
          : null
      }
    />
  );
}
