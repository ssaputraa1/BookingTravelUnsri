"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export type ProfileUser = {
  id: number;
  nama: string;
  email: string;
  noHp: string;
  role: "MAHASISWA" | "SUPIR" | "ADMIN";
  nim: string | null;
  fotoKpm: string | null;
  fotoKtp: string | null;
  spesifikasiMobil: string | null;
  statusVerifikasi: "PENDING" | "DISETUJUI" | "DITOLAK" | null;
  createdAt: string;
};

function formatTanggalGabung(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function ProfileView({
  user,
  variant = "mobile",
}: {
  user: ProfileUser;
  variant?: "mobile" | "admin";
}) {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div
      className={
        variant === "admin" ? "max-w-3xl mx-auto space-y-6" : "space-y-4"
      }
    >
      {/* Header Profil */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm">
        <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
          PROFIL AKUN • {user.role}
        </span>
        <div className="mt-2 flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-xl font-bold text-stone-900">{user.nama}</h1>
            <p className="text-xs text-stone-600">{user.email}</p>
          </div>
          {user.statusVerifikasi && (
            <span
              className={`font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
                user.statusVerifikasi === "DISETUJUI"
                  ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                  : user.statusVerifikasi === "DITOLAK"
                  ? "bg-red-100 text-red-900 border-red-200"
                  : "bg-amber-100 text-amber-900 border-amber-200"
              }`}
            >
              {user.statusVerifikasi}
            </span>
          )}
        </div>
      </div>

      {/* Informasi Dasar */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm space-y-3">
        <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
          INFORMASI PRIBADI
        </span>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-cream rounded-xl p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Nomor HP / WhatsApp
            </p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-stone-900">
              {user.noHp}
            </p>
          </div>

          <div className="bg-cream rounded-xl p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Terdaftar Sejak
            </p>
            <p className="mt-0.5 text-xs font-semibold text-stone-900">
              {formatTanggalGabung(user.createdAt)}
            </p>
          </div>

          {user.role === "MAHASISWA" && (
            <div className="bg-cream rounded-xl p-3 sm:col-span-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
                Nomor Induk Mahasiswa (NIM)
              </p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-stone-900">
                {user.nim || "-"}
              </p>
            </div>
          )}

          {user.role === "SUPIR" && (
            <div className="bg-cream rounded-xl p-3 sm:col-span-2">
              <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
                Spesifikasi Mobil
              </p>
              <p className="mt-0.5 text-xs font-semibold text-stone-900">
                {user.spesifikasiMobil || "Belum dilengkapi"}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Dokumen Mahasiswa (Foto KPM) */}
      {user.role === "MAHASISWA" && (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm space-y-3">
          <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
            DOKUMEN IDENTITAS • FOTO KPM
          </span>
          {user.fotoKpm ? (
            <div className="rounded-xl overflow-hidden border border-cream-border bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={user.fotoKpm}
                alt={`Foto KPM ${user.nama}`}
                className="w-full max-h-64 object-contain bg-stone-50"
              />
            </div>
          ) : (
            <p className="text-xs text-stone-500 bg-cream rounded-xl p-4 text-center">
              Foto KPM belum diunggah.
            </p>
          )}
        </div>
      )}

      {/* Dokumen Supir (Foto KTP) */}
      {user.role === "SUPIR" && (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm space-y-3">
          <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
            DOKUMEN VERIFIKASI • FOTO KTP
          </span>
          {user.fotoKtp ? (
            <div className="rounded-xl overflow-hidden border border-cream-border bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={user.fotoKtp}
                alt={`Foto KTP ${user.nama}`}
                className="w-full max-h-64 object-contain bg-stone-50"
              />
            </div>
          ) : (
            <p className="text-xs text-stone-500 bg-cream rounded-xl p-4 text-center">
              Foto KTP belum diunggah.
            </p>
          )}
        </div>
      )}

      {/* Tombol Keluar Sesi */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm">
        <p className="text-xs text-stone-600 mb-3">
          Akhiri sesi login Anda pada perangkat ini atau ganti ke akun lain.
        </p>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full py-2.5 px-4 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
        >
          {loggingOut ? "Mengeluarkan..." : "Keluar Sesi"}
        </button>
      </div>
    </div>
  );
}
