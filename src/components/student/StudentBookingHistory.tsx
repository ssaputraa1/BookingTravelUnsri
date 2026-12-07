"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  formatWaktuJadwal,
  TripStatusPill,
} from "@/components/driver/DriverTripList";

type TripStatus = "TERSEDIA" | "PENUH" | "SELESAI" | "DIBATALKAN";
type BookingStatus = "AKTIF" | "DIBATALKAN";
type BookingFilter = "SEMUA" | "AKTIF" | "RIWAYAT";

type StudentBookingItem = {
  id: number;
  tripId: number;
  userId: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
  status: BookingStatus;
  createdAt: string;
  trip: {
    id: number;
    titikJemput: string;
    titikTujuan: string;
    waktuBerangkat: string;
    tarif: number;
    totalKursi: number;
    kursiTersedia: number;
    status: TripStatus;
    driver: {
      id: number;
      nama: string;
      noHp: string;
      statusVerifikasi: string | null;
    };
  };
};

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export function StudentBookingHistory() {
  const [bookings, setBookings] = useState<StudentBookingItem[]>([]);
  const [filter, setFilter] = useState<BookingFilter>("SEMUA");
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/bookings/me", { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal memuat riwayat booking.",
        });
        return;
      }

      setBookings(data.bookings ?? []);
    } catch {
      setFeedback({
        type: "error",
        text: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  async function handleCancel(booking: StudentBookingItem) {
    const confirmed = window.confirm(
      `Yakin ingin membatalkan booking ${booking.jumlahKursi} kursi untuk rute ${booking.trip.titikJemput} → ${booking.trip.titikTujuan}?`
    );
    if (!confirmed) return;

    setCancellingId(booking.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/bookings/${booking.id}/cancel`, {
        method: "PATCH",
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal membatalkan booking.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `${data.message} Kursi telah dikembalikan.`,
      });
      window.dispatchEvent(new Event("notifications:updated"));
      await loadBookings();
    } catch {
      setFeedback({
        type: "error",
        text: "Kesalahan jaringan saat membatalkan booking.",
      });
    } finally {
      setCancellingId(null);
    }
  }

  const filteredBookings = bookings.filter((b) => {
    const isOngoingActive =
      b.status === "AKTIF" &&
      b.trip.status !== "SELESAI" &&
      b.trip.status !== "DIBATALKAN";

    if (filter === "AKTIF") return isOngoingActive;
    if (filter === "RIWAYAT") return !isOngoingActive;
    return true;
  });

  const activeCount = bookings.filter(
    (b) =>
      b.status === "AKTIF" &&
      b.trip.status !== "SELESAI" &&
      b.trip.status !== "DIBATALKAN"
  ).length;

  return (
    <div className="space-y-4">
      {/* Header Riwayat Booking */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
            TIKET & RIWAYAT PEMESANAN
          </span>
          <h1 className="mt-0.5 text-lg font-bold text-stone-900">
            Riwayat Booking Saya
          </h1>
          <p className="text-xs text-stone-500">
            {activeCount} booking aktif dari total {bookings.length} pemesanan
          </p>
        </div>

        {/* Tab Filter */}
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { key: "SEMUA", label: "Semua" },
              { key: "AKTIF", label: "Aktif" },
              { key: "RIWAYAT", label: "Selesai / Batal" },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`py-1.5 px-2 rounded-xl font-mono text-[10px] font-semibold transition-colors ${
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

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-start justify-between gap-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-mono text-[10px] underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {loading ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center text-xs text-stone-500">
          Memuat riwayat booking...
        </div>
      ) : filteredBookings.length === 0 ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-7 text-center space-y-2.5">
          <p className="text-sm font-semibold text-stone-800">
            Belum ada data booking pada kategori ini
          </p>
          <p className="text-xs text-stone-500">
            Cari jadwal keberangkatan Palembang – Indralaya di halaman utama.
          </p>
          <Link
            href="/student"
            className="inline-block px-4 py-2 rounded-xl bg-forest text-white text-xs font-semibold"
          >
            Cari Travel Sekarang
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((booking) => {
            const isBookingCancelled = booking.status === "DIBATALKAN";
            const msUntilDeparture =
              new Date(booking.trip.waktuBerangkat).getTime() - Date.now();
            const canCancel =
              booking.status === "AKTIF" &&
              booking.trip.status !== "SELESAI" &&
              booking.trip.status !== "DIBATALKAN" &&
              msUntilDeparture > TWO_HOURS_MS;

            return (
              <div
                key={booking.id}
                className={`bg-cream-card border rounded-2xl p-4 shadow-sm space-y-3 ${
                  isBookingCancelled
                    ? "border-cream-border opacity-80"
                    : "border-cream-border"
                }`}
              >
                {/* Header ID & Status */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    BOOKING #{booking.id}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full border ${
                        isBookingCancelled
                          ? "bg-red-100 text-red-900 border-red-200"
                          : "bg-emerald-100 text-emerald-900 border-emerald-200"
                      }`}
                    >
                      BOOKING {booking.status}
                    </span>
                    <TripStatusPill status={booking.trip.status} />
                  </div>
                </div>

                {/* Waktu Berangkat */}
                <p className="font-mono text-xs font-semibold text-forest">
                  {formatWaktuJadwal(booking.trip.waktuBerangkat)} WIB
                </p>

                {/* Timeline Rute */}
                <div className="flex items-start gap-3 pl-1">
                  <div className="flex flex-col items-center mt-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-forest ring-4 ring-forest/15" />
                    <span className="w-px h-6 border-l border-dashed border-stone-400 my-0.5" />
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                        Rute Jemput
                      </p>
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {booking.trip.titikJemput}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                        Tujuan
                      </p>
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {booking.trip.titikTujuan}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Detail Kursi, Titik Jemput Penumpang & Supir */}
                <div className="bg-cream rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-600">
                      Supir: <strong>{booking.trip.driver.nama}</strong>
                    </span>
                    <span className="font-mono text-[11px] text-stone-600">
                      {booking.trip.driver.noHp}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-600">
                      Kursi: <strong>{booking.jumlahKursi} kursi</strong>
                    </span>
                    <span className="font-bold text-forest">
                      {formatRupiah(booking.trip.tarif * booking.jumlahKursi)}
                    </span>
                  </div>
                  <div className="pt-1 border-t border-cream-border/80">
                    <span className="font-mono text-[9px] uppercase tracking-wider text-stone-400 block">
                      Titik Jemput Anda
                    </span>
                    <span className="text-stone-800 font-medium">
                      {booking.titikJemputPenumpang}
                    </span>
                  </div>
                </div>

                {/* Aksi */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <Link
                    href={`/student/trips/${booking.tripId}`}
                    className="font-mono text-[11px] font-semibold text-forest hover:underline"
                  >
                    Lihat Detail Trip →
                  </Link>

                  {canCancel && (
                    <button
                      type="button"
                      disabled={cancellingId === booking.id}
                      onClick={() => handleCancel(booking)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 font-mono text-[10px] font-semibold transition-colors disabled:opacity-50"
                    >
                      {cancellingId === booking.id
                        ? "Membatalkan..."
                        : "Batalkan"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
