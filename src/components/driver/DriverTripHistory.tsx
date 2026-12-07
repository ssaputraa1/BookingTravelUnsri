"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  formatWaktuJadwal,
  TripStatusPill,
} from "@/components/driver/DriverTripList";

type TripStatus = "TERSEDIA" | "PENUH" | "SELESAI" | "DIBATALKAN";
type HistoryFilter = "SEMUA" | "SELESAI" | "DIBATALKAN" | "AKTIF";

type DriverHistoryTrip = {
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

export function DriverTripHistory() {
  const [trips, setTrips] = useState<DriverHistoryTrip[]>([]);
  const [filter, setFilter] = useState<HistoryFilter>("SEMUA");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const response = await fetch("/api/driver/trips", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || "Gagal memuat riwayat perjalanan.");
        return;
      }

      // Urutkan dari waktu keberangkatan terbaru ke terlama untuk tampilan riwayat
      const sorted = [...(data.trips ?? [])].sort(
        (a: DriverHistoryTrip, b: DriverHistoryTrip) =>
          new Date(b.waktuBerangkat).getTime() -
          new Date(a.waktuBerangkat).getTime()
      );
      setTrips(sorted);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const selesaiCount = trips.filter((t) => t.status === "SELESAI").length;
  const batalCount = trips.filter((t) => t.status === "DIBATALKAN").length;

  const filteredTrips = trips.filter((t) => {
    if (filter === "SELESAI") return t.status === "SELESAI";
    if (filter === "DIBATALKAN") return t.status === "DIBATALKAN";
    if (filter === "AKTIF")
      return t.status === "TERSEDIA" || t.status === "PENUH";
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Ringkasan Riwayat Perjalanan Supir */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
            ARSIP & RIWAYAT SUPIR
          </span>
          <h1 className="mt-0.5 text-lg font-bold text-stone-900">
            Riwayat Perjalanan
          </h1>
          <p className="text-xs text-stone-500">
            Rekap seluruh jadwal perjalanan yang pernah Anda posting.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="bg-cream rounded-xl p-2.5 text-center">
            <p className="font-mono text-[9px] uppercase text-stone-500">
              Total Trip
            </p>
            <p className="mt-0.5 text-base font-bold text-stone-900">
              {trips.length}
            </p>
          </div>
          <div className="bg-cream rounded-xl p-2.5 text-center">
            <p className="font-mono text-[9px] uppercase text-stone-500">
              Selesai
            </p>
            <p className="mt-0.5 text-base font-bold text-forest">
              {selesaiCount}
            </p>
          </div>
          <div className="bg-cream rounded-xl p-2.5 text-center">
            <p className="font-mono text-[9px] uppercase text-stone-500">
              Dibatalkan
            </p>
            <p className="mt-0.5 text-base font-bold text-red-700">
              {batalCount}
            </p>
          </div>
        </div>

        {/* Filter Status Riwayat */}
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              { key: "SEMUA", label: "Semua" },
              { key: "SELESAI", label: "Selesai" },
              { key: "DIBATALKAN", label: "Batal" },
              { key: "AKTIF", label: "Aktif" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`py-1.5 px-1.5 rounded-xl font-mono text-[10px] font-semibold transition-colors ${
                  active
                    ? "bg-forest text-white shadow-sm"
                    : "bg-cream text-stone-600 border border-cream-border hover:border-forest/40"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
          {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center text-xs text-stone-500">
          Memuat riwayat perjalanan...
        </div>
      ) : filteredTrips.length === 0 ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-7 text-center space-y-1.5">
          <p className="text-sm font-semibold text-stone-800">
            Tidak ada perjalanan pada filter {filter}
          </p>
          <p className="text-xs text-stone-500">
            Perjalanan yang ditandai SELESAI atau DIBATALKAN akan tampil pada
            kategori masing-masing.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTrips.map((trip) => {
            const kursiTerisi = trip.totalKursi - trip.kursiTersedia;

            return (
              <Link
                key={trip.id}
                href={`/driver/trips/${trip.id}`}
                className="block bg-cream-card border border-cream-border hover:border-forest/40 rounded-2xl p-4 shadow-sm transition-all space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-forest">
                    {formatWaktuJadwal(trip.waktuBerangkat)} WIB
                  </span>
                  <TripStatusPill status={trip.status} />
                </div>

                {/* Timeline Singkat */}
                <div className="flex items-start gap-3 pl-1">
                  <div className="flex flex-col items-center mt-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-forest ring-4 ring-forest/15" />
                    <span className="w-px h-5 border-l border-dashed border-stone-400 my-0.5" />
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {trip.titikJemput}
                    </p>
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {trip.titikTujuan}
                    </p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-cream-border flex items-center justify-between text-xs">
                  <span className="font-mono text-[10px] text-stone-600">
                    {kursiTerisi}/{trip.totalKursi} kursi •{" "}
                    {trip.jumlahBookingAktif} pemesan aktif
                  </span>
                  <span className="font-bold text-forest">
                    {formatRupiah(trip.tarif)}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
