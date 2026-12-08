"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  formatWaktuJadwal,
  TripStatusPill,
} from "@/components/driver/DriverTripList";

type TripStatus = "TERSEDIA" | "PENUH" | "SELESAI" | "DIBATALKAN";
type BookingStatus =
  | "MENUNGGU_BAYAR"
  | "LUNAS"
  | "SELESAI"
  | "DIBATALKAN"
  | "KEDALUWARSA";
type PaymentStatus = "MENUNGGU" | "BERHASIL" | "KEDALUWARSA" | "DIREFUND";
type BookingFilter = "SEMUA" | "AKTIF" | "RIWAYAT";

type StudentBookingItem = {
  id: number;
  tripId: number;
  userId: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
  hargaPerKursi?: number;
  totalBayar?: number;
  status: BookingStatus;
  expiresAt?: string;
  createdAt: string;
  payment?: {
    id: number;
    kodeQris: string;
    nominal: number;
    status: PaymentStatus;
    paidAt: string | null;
    refundedAt: string | null;
  } | null;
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

function BookingStatusPill({ status }: { status: BookingStatus }) {
  const styles: Record<BookingStatus, { label: string; cls: string }> = {
    MENUNGGU_BAYAR: {
      label: "MENUNGGU BAYAR",
      cls: "bg-amber-100 text-amber-900 border-amber-200",
    },
    LUNAS: {
      label: "LUNAS",
      cls: "bg-emerald-100 text-emerald-900 border-emerald-200",
    },
    SELESAI: {
      label: "SELESAI",
      cls: "bg-stone-200 text-stone-800 border-stone-300",
    },
    DIBATALKAN: {
      label: "DIBATALKAN",
      cls: "bg-red-100 text-red-900 border-red-200",
    },
    KEDALUWARSA: {
      label: "KEDALUWARSA",
      cls: "bg-stone-200 text-stone-700 border-stone-300",
    },
  };

  const item = styles[status];
  return (
    <span
      className={`font-mono text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full border ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

function PaymentStatusPill({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, { label: string; cls: string }> = {
    MENUNGGU: {
      label: "BAYAR: MENUNGGU",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    },
    BERHASIL: {
      label: "BAYAR: BERHASIL",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    DIREFUND: {
      label: "BAYAR: DIREFUND",
      cls: "bg-sky-50 text-sky-900 border-sky-200",
    },
    KEDALUWARSA: {
      label: "BAYAR: KEDALUWARSA",
      cls: "bg-stone-100 text-stone-600 border-stone-300",
    },
  };

  const item = styles[status];
  return (
    <span
      className={`font-mono text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full border ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

function isBookingOngoingActive(b: StudentBookingItem): boolean {
  return (
    (b.status === "MENUNGGU_BAYAR" || b.status === "LUNAS") &&
    b.trip.status !== "SELESAI" &&
    b.trip.status !== "DIBATALKAN"
  );
}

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
    const isLunas = booking.status === "LUNAS";
    const confirmed = window.confirm(
      isLunas
        ? `Yakin ingin membatalkan booking ${booking.jumlahKursi} kursi untuk rute ${booking.trip.titikJemput} → ${booking.trip.titikTujuan} dan melakukan refund penuh?`
        : `Yakin ingin membatalkan booking ${booking.jumlahKursi} kursi untuk rute ${booking.trip.titikJemput} → ${booking.trip.titikTujuan}?`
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
        text: isLunas
          ? `${data.message} Kursi dikembalikan dan pembayaran direfund penuh.`
          : `${data.message} Kursi telah dikembalikan.`,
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
    const ongoing = isBookingOngoingActive(b);
    if (filter === "AKTIF") return ongoing;
    if (filter === "RIWAYAT") return !ongoing;
    return true;
  });

  const activeCount = bookings.filter(isBookingOngoingActive).length;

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
            const isDimmed =
              booking.status === "DIBATALKAN" ||
              booking.status === "KEDALUWARSA";
            const tripAllowsCancel =
              booking.trip.status !== "SELESAI" &&
              booking.trip.status !== "DIBATALKAN";
            const msUntilDeparture =
              new Date(booking.trip.waktuBerangkat).getTime() - Date.now();
            const canCancel =
              tripAllowsCancel &&
              (booking.status === "MENUNGGU_BAYAR" ||
                (booking.status === "LUNAS" &&
                  msUntilDeparture > TWO_HOURS_MS));

            const hargaPerKursi = booking.hargaPerKursi ?? booking.trip.tarif;
            const totalBayar =
              booking.totalBayar ?? hargaPerKursi * booking.jumlahKursi;

            return (
              <div
                key={booking.id}
                className={`bg-cream-card border rounded-2xl p-4 shadow-sm space-y-3 ${
                  isDimmed
                    ? "border-cream-border opacity-80"
                    : booking.status === "MENUNGGU_BAYAR"
                    ? "border-amber-300"
                    : "border-cream-border"
                }`}
              >
                {/* Header ID & Status Booking + Pembayaran + Trip */}
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-stone-500">
                    BOOKING #{booking.id}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <BookingStatusPill status={booking.status} />
                    {booking.payment && (
                      <PaymentStatusPill status={booking.payment.status} />
                    )}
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

                {/* Detail Kursi, Nominal, Titik Jemput Penumpang & Supir */}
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
                      {booking.jumlahKursi} kursi ×{" "}
                      {formatRupiah(hargaPerKursi)}
                    </span>
                    <span className="font-bold text-forest">
                      {formatRupiah(totalBayar)}
                    </span>
                  </div>
                  {booking.payment && (
                    <div className="flex items-center justify-between">
                      <span className="text-stone-500">Status Pembayaran</span>
                      <span className="font-mono text-[11px] font-semibold text-stone-800">
                        {booking.payment.status}
                        {booking.payment.paidAt
                          ? ` • ${formatWaktuJadwal(booking.payment.paidAt)} WIB`
                          : ""}
                      </span>
                    </div>
                  )}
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
                <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                  <div className="flex items-center gap-3">
                    <Link
                      href={`/student/trips/${booking.tripId}`}
                      className="font-mono text-[11px] font-semibold text-forest hover:underline"
                    >
                      Detail Trip →
                    </Link>
                    {booking.payment && booking.status !== "MENUNGGU_BAYAR" && (
                      <Link
                        href={`/booking/${booking.id}/bayar`}
                        className="font-mono text-[11px] font-semibold text-stone-600 hover:underline"
                      >
                        Detail Pembayaran
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    {booking.status === "MENUNGGU_BAYAR" && (
                      <Link
                        href={`/booking/${booking.id}/bayar`}
                        className="px-3 py-1.5 rounded-lg bg-forest hover:bg-forest-dark text-white font-mono text-[10px] font-semibold transition-colors shadow-sm"
                      >
                        Bayar Sekarang →
                      </Link>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        disabled={cancellingId === booking.id}
                        onClick={() => handleCancel(booking)}
                        className="px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 font-mono text-[10px] font-semibold transition-colors disabled:opacity-50"
                      >
                        {cancellingId === booking.id
                          ? "Membatalkan..."
                          : booking.status === "LUNAS"
                          ? "Batalkan & Refund"
                          : "Batalkan"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
