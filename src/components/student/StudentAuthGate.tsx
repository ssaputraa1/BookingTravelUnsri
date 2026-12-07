"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type StudentAuthGateProps =
  | {
      mode: "login";
    }
  | {
      mode: "forbidden";
      currentEmail: string;
      currentRole: string;
    };

export function StudentAuthGate(props: StudentAuthGateProps) {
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
        setErrorMessage(data.error || "Gagal masuk ke akun mahasiswa.");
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

  return (
    <div className="min-h-screen w-full bg-[#ECE7DC] flex justify-center sm:py-5 sm:px-4">
      <div className="w-full max-w-[440px] min-h-screen sm:min-h-[calc(100vh-2.5rem)] bg-cream sm:rounded-[30px] sm:border sm:border-[#D9D1C1] sm:shadow-xl flex flex-col justify-center p-6">
        {props.mode === "forbidden" ? (
          <div className="bg-cream-card border border-cream-border rounded-2xl p-6 shadow-sm">
            <span className="font-mono text-[10px] uppercase tracking-widest px-2.5 py-1 rounded bg-red-100 text-red-800">
              403 AKSES MAHASISWA
            </span>
            <h1 className="mt-3 text-lg font-bold text-stone-900">
              Halaman Khusus Mahasiswa
            </h1>
            <p className="mt-2 text-xs text-stone-600 leading-relaxed">
              Anda sedang masuk sebagai{" "}
              <span className="font-semibold text-stone-800">
                {props.currentEmail}
              </span>{" "}
              (
              <span className="font-mono text-[11px]">{props.currentRole}</span>
              ). Keluar terlebih dahulu untuk masuk sebagai Mahasiswa.
            </p>
            <button
              type="button"
              onClick={handleLogoutAndSwitch}
              disabled={loading}
              className="mt-5 w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {loading ? "Memproses..." : "Keluar & Ganti Akun Mahasiswa"}
            </button>
          </div>
        ) : (
          <div className="bg-cream-card border border-cream-border rounded-2xl p-6 shadow-sm">
            <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
              MAHASISWA UNSRI • TRAVEL KAMPUS
            </span>
            <h1 className="mt-2 text-xl font-bold text-stone-900">
              Masuk Pencarian Travel
            </h1>
            <p className="mt-1 text-xs text-stone-600">
              Cari jadwal travel Palembang ↔ Kampus Indralaya secara real-time.
            </p>

            {errorMessage && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="student-email"
                  className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
                >
                  Email Mahasiswa
                </label>
                <input
                  id="student-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="mahasiswa@demo.id"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
                />
              </div>

              <div>
                <label
                  htmlFor="student-password"
                  className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
                >
                  Password
                </label>
                <input
                  id="student-password"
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
                {loading ? "Memverifikasi..." : "Masuk sebagai Mahasiswa"}
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-stone-600">
              Belum punya akun mahasiswa?{" "}
              <Link
                href="/"
                className="font-semibold text-forest hover:underline"
              >
                Daftar akun baru →
              </Link>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
