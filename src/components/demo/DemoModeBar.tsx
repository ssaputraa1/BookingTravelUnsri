"use client";

// DEMO ONLY: Seluruh file ini khusus fitur MODE DEMO (dropdown Masuk sebagai & tombol Reset data demo)
import { useRouter } from "next/navigation";
import { ChangeEvent, useEffect, useState } from "react";

// DEMO ONLY: Pemetaan akun demo resmi dari seed beserta rute tujuan masing-masing role
const DEMO_ACCOUNTS = {
  MAHASISWA: {
    label: "Mahasiswa",
    email: "mahasiswa@demo.id",
    password: "demo1234",
    redirectTo: "/student",
  },
  SUPIR: {
    label: "Supir",
    email: "supir@demo.id",
    password: "demo1234",
    redirectTo: "/driver/trips",
  },
  ADMIN: {
    label: "Admin",
    email: "admin@demo.id",
    password: "demo1234",
    redirectTo: "/admin/drivers",
  },
} as const;

// DEMO ONLY: Tipe key pilihan role demo
type DemoRoleKey = keyof typeof DEMO_ACCOUNTS;

// DEMO ONLY: Props komponen toolbar mode demo
export function DemoModeBar({
  activeDemoRole,
  isAuthenticated,
}: {
  activeDemoRole: DemoRoleKey | "";
  isAuthenticated: boolean;
}) {
  const router = useRouter();
  const [selectedRole, setSelectedRole] = useState<DemoRoleKey | "">(
    activeDemoRole
  );
  const [switching, setSwitching] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "info" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    setSelectedRole(activeDemoRole);
  }, [activeDemoRole]);

  // DEMO ONLY: Memanggil API login asli (/api/auth/login) dengan akun demo dari seed lalu redirect
  async function handleRoleChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextRole = event.target.value as DemoRoleKey | "";
    if (!nextRole) return;

    const account = DEMO_ACCOUNTS[nextRole];
    setSelectedRole(nextRole);
    setSwitching(true);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: account.email,
          password: account.password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setStatusMessage({
          type: "error",
          text: data.error || "Gagal masuk ke akun demo.",
        });
        setSelectedRole(activeDemoRole);
        return;
      }

      router.push(account.redirectTo);
      router.refresh();
    } catch {
      setStatusMessage({
        type: "error",
        text: "Tidak dapat menghubungi server saat berpindah akun demo.",
      });
      setSelectedRole(activeDemoRole);
    } finally {
      setSwitching(false);
    }
  }

  // DEMO ONLY: Menjalankan ulang seed database lewat endpoint terproteksi POST /api/demo/reset
  async function handleResetDemoData() {
    if (!isAuthenticated) {
      setStatusMessage({
        type: "error",
        text: "Pilih akun pada 'Masuk sebagai' terlebih dahulu sebelum mereset data demo.",
      });
      return;
    }

    const confirmed = window.confirm(
      "Reset seluruh data demo ke kondisi awal seed (termasuk trip, booking, pembayaran, penarikan, dan ledger)?"
    );
    if (!confirmed) return;

    setResetting(true);
    setStatusMessage(null);

    try {
      const response = await fetch("/api/demo/reset", {
        method: "POST",
      });
      const data = await response.json();

      if (!response.ok) {
        setStatusMessage({
          type: "error",
          text: data.error || "Gagal mereset data demo.",
        });
        return;
      }

      setStatusMessage({
        type: "info",
        text: "Data demo berhasil direset! Memuat ulang tampilan...",
      });

      if (!data.sessionPreserved) {
        window.location.href = "/";
        return;
      }

      const currentPath = window.location.pathname;
      const isDynamicIdRoute =
        /^\/booking\/\d+/.test(currentPath) ||
        /^\/student\/trips\/\d+/.test(currentPath) ||
        /^\/driver\/trips\/\d+/.test(currentPath);

      if (isDynamicIdRoute && activeDemoRole && activeDemoRole in DEMO_ACCOUNTS) {
        window.location.href = DEMO_ACCOUNTS[activeDemoRole].redirectTo;
        return;
      }

      window.location.reload();
    } catch {
      setStatusMessage({
        type: "error",
        text: "Kesalahan jaringan saat mereset data demo.",
      });
    } finally {
      setResetting(false);
    }
  }

  const busy = switching || resetting;

  return (
    // DEMO ONLY: Bar atas khusus DEMO_MODE=true
    <div className="w-full bg-forest-dark text-cream-card border-b border-white/15 px-4 py-2 text-xs z-50">
      <div className="w-full flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-amber-400 text-stone-950">
            MODE DEMO
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            htmlFor="demo-role-select"
            className="font-mono text-[11px] text-emerald-100"
          >
            Masuk sebagai:
          </label>
          <select
            id="demo-role-select"
            value={selectedRole}
            disabled={busy}
            onChange={handleRoleChange}
            className="px-2.5 py-1.5 rounded-lg bg-white text-stone-900 font-semibold text-xs border border-cream-border focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:opacity-60"
          >
            <option value="">-- Pilih Akun Demo --</option>
            <option value="MAHASISWA">Mahasiswa</option>
            <option value="SUPIR">Supir</option>
            <option value="ADMIN">Admin</option>
          </select>

          <button
            type="button"
            disabled={busy}
            onClick={handleResetDemoData}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-emerald-50 font-mono text-[11px] font-semibold transition-colors disabled:opacity-50"
          >
            {resetting ? "Mereset..." : "Reset data demo"}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`w-full mt-1.5 px-2.5 py-1 rounded text-[11px] font-medium ${
            statusMessage.type === "error"
              ? "bg-red-500/20 text-red-100 border border-red-400/30"
              : "bg-emerald-500/20 text-emerald-100 border border-emerald-400/30"
          }`}
        >
          {statusMessage.text}
        </div>
      )}
    </div>
  );
}
