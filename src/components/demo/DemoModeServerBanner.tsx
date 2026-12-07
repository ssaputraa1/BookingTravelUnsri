// DEMO ONLY: Server Component yang memeriksa DEMO_MODE=true sebelum merender DemoModeBar
import { DemoModeBar } from "@/components/demo/DemoModeBar";
import { getCurrentUser } from "@/lib/auth";
import { isDemoModeEnabled } from "@/lib/demo";

export async function DemoModeServerBanner() {
  // DEMO ONLY: Jika DEMO_MODE=false, dropdown tidak dirender sama sekali di DOM
  if (!isDemoModeEnabled()) {
    return null;
  }

  // DEMO ONLY: Deteksi akun demo yang sedang aktif (jika ada)
  const user = await getCurrentUser();
  let activeDemoRole: "MAHASISWA" | "SUPIR" | "ADMIN" | "" = "";

  if (user?.email === "mahasiswa@demo.id") {
    activeDemoRole = "MAHASISWA";
  } else if (user?.email === "supir@demo.id") {
    activeDemoRole = "SUPIR";
  } else if (user?.email === "admin@demo.id") {
    activeDemoRole = "ADMIN";
  }

  return (
    <DemoModeBar
      activeDemoRole={activeDemoRole}
      isAuthenticated={Boolean(user)}
    />
  );
}
