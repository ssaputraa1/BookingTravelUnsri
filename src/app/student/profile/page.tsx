import { ProfileView } from "@/components/profile/ProfileView";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const user = await getCurrentUser();
  if (!user) return null;

  return (
    <ProfileView
      variant="mobile"
      user={{
        ...user,
        createdAt: user.createdAt.toISOString(),
      }}
    />
  );
}
