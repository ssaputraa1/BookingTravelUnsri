"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type AdminAuthGateProps =
  | {
      mode: "login";
    }
  | {
      mode: "forbidden";
      currentEmail: string;
      currentRole: string;
    };

export function AdminAuthGate(props: AdminAuthGateProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || "Gagal masuk ke sistem.");
        return;
      }

      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLogoutAndSwitch() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  if (props.mode === "forbidden") {
    return (
      <div className="min-h-screen bg-cream flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-cream-card border border-cream-border rounded-2xl p-7 shadow-sm">
          <span className="font-mono text-[11px] uppercase tracking-widest px-2.5 py-1 rounded bg-red-100 text-red-800">
            403 AKSES DITOLAK
          </span>
          <h1 className="mt-4 text-xl font-bold text-stone-900">
            Halaman Khusus Admin
          </h1>
          <p className="mt-2 text-sm text-stone-600 leading-relaxed">
            Anda saat ini masuk sebagai{" "}
            <span className="font-semibold text-stone-800">
              {props.currentEmail}
            </span>{" "}
            dengan role{" "}
            <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-stone-200 text-stone-800">
              {props.currentRole}
            </span>
            . Silakan keluar terlebih dahulu untuk masuk menggunakan akun Admin.
          </p>
          <button
            type="button"
            onClick={handleLogoutAndSwitch}
            disabled={loading}
            className="mt-6 w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {loading ? "Memproses..." : "Keluar & Ganti Akun Admin"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-cream-card border border-cream-border rounded-2xl p-7 shadow-sm">
        <span className="font-mono text-[11px] uppercase tracking-widest text-forest">
          PANEL ADMIN • UNSRI TRAVEL
        </span>
        <h1 className="mt-2 text-2xl font-bold text-stone-900">
          Masuk Dashboard Admin
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Gunakan akun ber-role <span className="font-mono text-xs">ADMIN</span>{" "}
          untuk mengelola verifikasi supir.
        </p>

        {errorMessage && (
          <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block font-mono text-[11px] uppercase tracking-wider text-stone-600 mb-1.5"
            >
              Email Admin
            </label>
            <input
              id="admin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@demo.id"
              className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block font-mono text-[11px] uppercase tracking-wider text-stone-600 mb-1.5"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {loading ? "Memverifikasi..." : "Masuk sebagai Admin"}
          </button>
        </form>
      </div>
    </div>
  );
}
