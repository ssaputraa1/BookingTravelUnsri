"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  formatWaktuJadwal,
} from "@/components/driver/DriverTripList";
import { extractApiError } from "@/lib/client-error";

type TripCardItem = {
  id: number;
  titikJemput: string;
  titikTujuan: string;
  waktuBerangkat: string;
  tarif: number;
  totalKursi: number;
  kursiTersedia: number;
  status: "TERSEDIA";
  driver: {
    id: number;
    nama: string;
    noHp: string;
    statusVerifikasi: string | null;
  };
};

type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
};

type ActiveFilters = {
  titikJemput: string;
  titikTujuan: string;
  tanggal: string;
  jamMulai: string;
  jamSelesai: string;
};

const TITIK_POPULER = [
  "Kampus Bukit",
  "Simpang Charitas",
  "Km 5",
  "Kampus Unsri Indralaya",
];

const RENTANG_JAM_PRESET: Array<{
  label: string;
  jamMulai: string;
  jamSelesai: string;
}> = [
  { label: "Semua Jam", jamMulai: "", jamSelesai: "" },
  { label: "Pagi (05-11)", jamMulai: "05:00", jamSelesai: "11:00" },
  { label: "Siang (11-15)", jamMulai: "11:00", jamSelesai: "15:00" },
  { label: "Sore (15-20)", jamMulai: "15:00", jamSelesai: "20:00" },
];

const EMPTY_FILTERS: ActiveFilters = {
  titikJemput: "",
  titikTujuan: "",
  tanggal: "",
  jamMulai: "",
  jamSelesai: "",
};

export function StudentTripExplorer() {
  // Draft input filter pada form
  const [titikJemput, setTitikJemput] = useState("");
  const [titikTujuan, setTitikTujuan] = useState("");
  const [tanggal, setTanggal] = useState("");
  const [jamMulai, setJamMulai] = useState("");
  const [jamSelesai, setJamSelesai] = useState("");

  // Filter aktif yang dikirim ke API
  const [appliedFilters, setAppliedFilters] =
    useState<ActiveFilters>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const [trips, setTrips] = useState<TripCardItem[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 5,
    total: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchTrips = useCallback(
    async (filters: ActiveFilters, targetPage: number) => {
      setLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams();
        if (filters.titikJemput) params.set("titikJemput", filters.titikJemput);
        if (filters.titikTujuan) params.set("titikTujuan", filters.titikTujuan);
        if (filters.tanggal) params.set("tanggal", filters.tanggal);
        if (filters.jamMulai) params.set("jamMulai", filters.jamMulai);
        if (filters.jamSelesai) params.set("jamSelesai", filters.jamSelesai);
        params.set("page", String(targetPage));
        params.set("limit", "5");

        const response = await fetch(`/api/trips?${params.toString()}`, {
          cache: "no-store",
        });
        const data = await response.json();

        if (!response.ok) {
          setErrorMessage(
            extractApiError(data, "Gagal memuat jadwal perjalanan.")
          );
          return;
        }

        setTrips(data.trips ?? []);
        if (data.pagination) {
          setPagination(data.pagination);
        }
      } catch {
        setErrorMessage("Tidak dapat terhubung ke server.");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    fetchTrips(appliedFilters, page);
  }, [fetchTrips, appliedFilters, page]);

  function handleApplySearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({
      titikJemput: titikJemput.trim(),
      titikTujuan: titikTujuan.trim(),
      tanggal,
      jamMulai,
      jamSelesai,
    });
  }

  function handleResetFilters() {
    setTitikJemput("");
    setTitikTujuan("");
    setTanggal("");
    setJamMulai("");
    setJamSelesai("");
    setPage(1);
    setAppliedFilters(EMPTY_FILTERS);
  }

  const hasAnyFilter =
    Boolean(appliedFilters.titikJemput) ||
    Boolean(appliedFilters.titikTujuan) ||
    Boolean(appliedFilters.tanggal) ||
    Boolean(appliedFilters.jamMulai) ||
    Boolean(appliedFilters.jamSelesai);

  return (
    <div className="space-y-4">
      {/* Kartu Pencarian & Filter */}
      <form
        onSubmit={handleApplySearch}
        className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
              CARI JADWAL TRAVEL
            </span>
            <h1 className="text-base font-bold text-stone-900">
              Mau berangkat dari mana?
            </h1>
          </div>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-mono text-[10px] uppercase tracking-wider text-red-700 hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Input Titik Jemput & Tujuan */}
        <div className="space-y-2">
          <div>
            <label
              htmlFor="filter-jemput"
              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
            >
              Titik Jemput
            </label>
            <input
              id="filter-jemput"
              type="text"
              value={titikJemput}
              onChange={(e) => setTitikJemput(e.target.value)}
              placeholder="Mis. Simpang Charitas, Km 5, Kampus Bukit"
              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/25 focus:border-forest"
            />
          </div>

          {/* Chip Cepat Titik Jemput */}
          <div className="flex flex-wrap gap-1">
            {TITIK_POPULER.map((lokasi) => {
              const selected = titikJemput === lokasi;
              return (
                <button
                  key={lokasi}
                  type="button"
                  onClick={() => setTitikJemput(selected ? "" : lokasi)}
                  className={`font-mono text-[9px] px-2 py-0.5 rounded-lg border transition-colors ${
                    selected
                      ? "bg-forest text-white border-forest"
                      : "bg-cream text-stone-600 border-cream-border hover:border-forest/40"
                  }`}
                >
                  {lokasi}
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="filter-tujuan"
              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
            >
              Titik Tujuan
            </label>
            <input
              id="filter-tujuan"
              type="text"
              value={titikTujuan}
              onChange={(e) => setTitikTujuan(e.target.value)}
              placeholder="Mis. Kampus Unsri Indralaya"
              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/25 focus:border-forest"
            />
          </div>
        </div>

        {/* Tanggal & Rentang Jam */}
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-3 sm:col-span-1">
            <label
              htmlFor="filter-tanggal"
              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
            >
              Tanggal
            </label>
            <input
              id="filter-tanggal"
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:border-forest"
            />
          </div>
          <div>
            <label
              htmlFor="filter-jam-mulai"
              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
            >
              Dari Jam
            </label>
            <input
              id="filter-jam-mulai"
              type="time"
              value={jamMulai}
              onChange={(e) => setJamMulai(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:border-forest"
            />
          </div>
          <div>
            <label
              htmlFor="filter-jam-selesai"
              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
            >
              Sampai Jam
            </label>
            <input
              id="filter-jam-selesai"
              type="time"
              value={jamSelesai}
              onChange={(e) => setJamSelesai(e.target.value)}
              className="w-full px-2.5 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:border-forest"
            />
          </div>
        </div>

        {/* Preset Cepat Rentang Jam */}
        <div className="flex flex-wrap gap-1">
          {RENTANG_JAM_PRESET.map((preset) => {
            const active =
              jamMulai === preset.jamMulai && jamSelesai === preset.jamSelesai;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => {
                  setJamMulai(preset.jamMulai);
                  setJamSelesai(preset.jamSelesai);
                }}
                className={`font-mono text-[9px] px-2 py-0.5 rounded-lg border transition-colors ${
                  active
                    ? "bg-forest/15 text-forest border-forest/40 font-semibold"
                    : "bg-cream text-stone-600 border-cream-border"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors disabled:opacity-50"
        >
          {loading ? "Mencari Jadwal..." : "Cari Perjalanan"}
        </button>
      </form>

      {/* Info Hasil Pencarian */}
      <div className="flex items-center justify-between px-1">
        <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
          {pagination.total} Perjalanan Tersedia
        </span>
        <span className="font-mono text-[10px] text-stone-500">
          Urut: Waktu Berangkat
        </span>
      </div>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => fetchTrips(appliedFilters, page)}
            className="shrink-0 font-mono text-[10px] font-semibold underline"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Daftar Kartu Perjalanan */}
      {loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={`trip-skel-${idx}`}
              className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-3.5 w-28 rounded bg-stone-200" />
                <div className="h-4 w-20 rounded-full bg-stone-200" />
              </div>
              <div className="space-y-2 pt-1">
                <div className="h-4 w-44 rounded bg-stone-200" />
                <div className="h-4 w-52 rounded bg-stone-200" />
              </div>
              <div className="pt-3 border-t border-cream-border flex justify-between">
                <div className="h-3.5 w-28 rounded bg-stone-200" />
                <div className="h-4 w-20 rounded bg-stone-200" />
              </div>
            </div>
          ))}
        </div>
      ) : trips.length === 0 ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-7 text-center space-y-2.5">
          <p className="text-sm font-semibold text-stone-800">
            Tidak ada jadwal perjalanan yang cocok
          </p>
          <p className="text-xs text-stone-500">
            Coba longgarkan filter titik jemput, tanggal, atau rentang jam
            keberangkatan.
          </p>
          {hasAnyFilter && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-block px-3.5 py-1.5 rounded-xl bg-forest text-white text-xs font-semibold"
            >
              Tampilkan Semua Jadwal
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {trips.map((trip) => {
            const hampirPenuh = trip.kursiTersedia <= 2;

            return (
              <Link
                key={trip.id}
                href={`/student/trips/${trip.id}`}
                className="block bg-cream-card border border-cream-border hover:border-forest/45 rounded-2xl p-4 shadow-sm transition-all"
              >
                {/* Header Waktu & Sisa Kursi */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-forest">
                    {formatWaktuJadwal(trip.waktuBerangkat)} WIB
                  </span>
                  <span
                    className={`font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      hampirPenuh
                        ? "bg-amber-100 text-amber-900 border-amber-200"
                        : "bg-emerald-100 text-emerald-900 border-emerald-200"
                    }`}
                  >
                    Sisa {trip.kursiTersedia} kursi
                  </span>
                </div>

                {/* Timeline Rute */}
                <div className="mt-3.5 flex items-start gap-3 pl-1">
                  <div className="flex flex-col items-center mt-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-forest ring-4 ring-forest/15" />
                    <span className="w-px h-6 border-l border-dashed border-stone-400 my-0.5" />
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                        Jemput
                      </p>
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {trip.titikJemput}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                        Tujuan
                      </p>
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {trip.titikTujuan}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Footer Supir & Tarif */}
                <div className="mt-3.5 pt-3 border-t border-cream-border flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-stone-800 truncate">
                      {trip.driver.nama}
                    </p>
                    <p className="font-mono text-[10px] text-stone-500">
                      Kapasitas {trip.totalKursi} kursi
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-forest">
                      {formatRupiah(trip.tarif)}
                    </p>
                    <p className="font-mono text-[10px] text-forest font-semibold">
                      Lihat Detail →
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Kontrol Pagination */}
      {pagination.totalPages > 1 && (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-3 flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={!pagination.hasPrevPage || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-xl border border-cream-border bg-white hover:bg-cream text-xs font-semibold text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ← Sebelumnya
          </button>
          <span className="font-mono text-[11px] font-semibold text-stone-700">
            Hal {pagination.page} / {pagination.totalPages}
          </span>
          <button
            type="button"
            disabled={!pagination.hasNextPage || loading}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded-xl border border-cream-border bg-white hover:bg-cream text-xs font-semibold text-stone-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Berikutnya →
          </button>
        </div>
      )}
    </div>
  );
}
