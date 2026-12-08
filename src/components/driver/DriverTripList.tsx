"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type TripStatus = "TERSEDIA" | "PENUH" | "SELESAI" | "DIBATALKAN";

type DriverTripItem = {
  id: number;
  titikJemput: string;
  titikTujuan: string;
  waktuBerangkat: string;
  tarif: number;
  totalKursi: number;
  kursiTersedia: number;
  status: TripStatus;
  jumlahBookingAktif: number;
  kursiTerisiAktif: number;
};

export function formatRupiah(nominal: number): string {
  const bulat = Math.round(Number.isFinite(nominal) ? nominal : 0);
  const absFormatted = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(Math.abs(bulat));
  return bulat < 0 ? `-Rp${absFormatted}` : `Rp${absFormatted}`;
}

export function formatWaktuJadwal(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function TripStatusPill({ status }: { status: TripStatus }) {
  const styles: Record<TripStatus, string> = {
    TERSEDIA: "bg-emerald-100 text-emerald-900 border-emerald-200",
    PENUH: "bg-amber-100 text-amber-900 border-amber-200",
    SELESAI: "bg-stone-200 text-stone-800 border-stone-300",
    DIBATALKAN: "bg-red-100 text-red-900 border-red-200",
  };

  return (
    <span
      className={`font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function DriverTripList() {
  const [trips, setTrips] = useState<DriverTripItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/driver/trips", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) {
        setErrorMessage(data.error || "Gagal memuat perjalanan.");
        return;
      }
      setTrips(data.trips ?? []);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const activeTripsCount = trips.filter(
    (t) => t.status === "TERSEDIA" || t.status === "PENUH"
  ).length;

  return (
    <div className="space-y-4">
      {/* Ringkasan Atas */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
            JADWAL PERJALANAN SAYA
          </span>
          <p className="mt-0.5 text-lg font-bold text-stone-900">
            {activeTripsCount} Jadwal Aktif
          </p>
          <p className="text-xs text-stone-500">
            Total {trips.length} perjalanan tercatat
          </p>
        </div>

        <Link
          href="/driver/trips/new"
          className="shrink-0 px-3.5 py-2.5 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors shadow-sm"
        >
          + Posting
        </Link>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={loadTrips}
            className="shrink-0 font-mono text-[10px] font-semibold underline"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={`drv-skel-${idx}`}
              className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-3.5 w-32 rounded bg-stone-200" />
                <div className="h-4 w-20 rounded-full bg-stone-200" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-44 rounded bg-stone-200" />
                <div className="h-4 w-48 rounded bg-stone-200" />
              </div>
              <div className="h-2 w-full rounded-full bg-stone-200" />
            </div>
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-7 text-center space-y-3">
          <p className="text-sm font-semibold text-stone-800">
            Belum ada perjalanan yang diposting
          </p>
          <p className="text-xs text-stone-500">
            Mulai posting jadwal keberangkatan Palembang – Indralaya agar
            mahasiswa dapat memesan kursi.
          </p>
          <Link
            href="/driver/trips/new"
            className="inline-block px-4 py-2 rounded-xl bg-forest text-white text-xs font-semibold"
          >
            Posting Perjalanan Pertama
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {trips.map((trip) => {
            const kursiTerisi = trip.totalKursi - trip.kursiTersedia;
            const persenTerisi = Math.min(
              100,
              Math.round((kursiTerisi / Math.max(1, trip.totalKursi)) * 100)
            );

            return (
              <Link
                key={trip.id}
                href={`/driver/trips/${trip.id}`}
                className="block bg-cream-card border border-cream-border hover:border-forest/40 rounded-2xl p-4 shadow-sm transition-all"
              >
                {/* Baris Waktu & Status */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-forest">
                    {formatWaktuJadwal(trip.waktuBerangkat)} WIB
                  </span>
                  <TripStatusPill status={trip.status} />
                </div>

                {/* Timeline Rute Vertikal */}
                <div className="mt-3.5 pl-1 space-y-2.5">
                  <div className="flex items-start gap-3">
                    <div className="flex flex-col items-center mt-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-forest ring-4 ring-forest/15" />
                      <span className="w-px h-6 border-l border-dashed border-stone-400 my-0.5" />
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div>
                        <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                          Titik Jemput
                        </p>
                        <p className="text-sm font-semibold text-stone-900 truncate">
                          {trip.titikJemput}
                        </p>
                      </div>
                      <div>
                        <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                          Titik Tujuan
                        </p>
                        <p className="text-sm font-semibold text-stone-900 truncate">
                          {trip.titikTujuan}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress Kursi */}
                <div className="mt-3.5 pt-3 border-t border-cream-border space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-stone-600">
                      Kursi: <strong>{kursiTerisi}</strong>/{trip.totalKursi}{" "}
                      terisi (sisa {trip.kursiTersedia})
                    </span>
                    <span className="font-bold text-forest">
                      {formatRupiah(trip.tarif)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full bg-forest rounded-full transition-all"
                      style={{ width: `${persenTerisi}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="font-mono text-[10px] text-stone-500">
                      {trip.jumlahBookingAktif} pemesan aktif
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-forest">
                      Detail & Penumpang →
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
