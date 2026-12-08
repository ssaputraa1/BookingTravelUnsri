"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatRupiah, formatWaktuJadwal } from "@/components/driver/DriverTripList";
import { QrisPatternSvg } from "@/components/student/QrisPatternSvg";
import { extractApiError } from "@/lib/client-error";

type BookingStatus =
  | "MENUNGGU_BAYAR"
  | "LUNAS"
  | "SELESAI"
  | "DIBATALKAN"
  | "KEDALUWARSA";

type PaymentStatus = "MENUNGGU" | "BERHASIL" | "KEDALUWARSA" | "DIREFUND";

type PaymentDetailResponse = {
  status: PaymentStatus;
  nominal: number;
  kodeQris: string;
  sisaWaktuDetik: number;
  expiresAt: string;
  demoMode?: boolean;
  payment: {
    id: number;
    bookingId: number;
    kodeQris: string;
    nominal: number;
    status: PaymentStatus;
    paidAt: string | null;
    refundedAt: string | null;
  };
  booking: {
    id: number;
    tripId: number;
    jumlahKursi: number;
    titikJemputPenumpang: string;
    hargaPerKursi: number;
    totalBayar: number;
    status: BookingStatus;
    expiresAt: string;
    trip: {
      id: number;
      titikJemput: string;
      titikTujuan: string;
      waktuBerangkat: string;
      driver: {
        id: number;
        nama: string;
        noHp: string;
      };
    };
  };
};

const POLL_INTERVAL_MS = 3_000;

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(
      2,
      "0"
    )}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatJamWib(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function BookingPaymentView({
  bookingId,
  initialDemoMode,
}: {
  bookingId: string;
  initialDemoMode: boolean;
}) {
  const [data, setData] = useState<PaymentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);
  const [simulating, setSimulating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const prevStatusRef = useRef<PaymentStatus | null>(null);
  const expiredSyncTriggeredRef = useRef(false);

  const fetchPayment = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }

      try {
        const response = await fetch(
          `/api/payments/by-booking/${bookingId}`,
          {
            cache: "no-store",
          }
        );
        const payload = await response.json();

        if (!response.ok) {
          setErrorMessage(
            extractApiError(payload, "Gagal memuat informasi pembayaran.")
          );
          return;
        }

        const typedPayload = payload as PaymentDetailResponse;
        setErrorMessage(null);
        setData(typedPayload);
        setRemainingSec(
          Math.max(
            0,
            Math.floor(
              (new Date(typedPayload.expiresAt).getTime() - Date.now()) / 1000
            )
          )
        );

        // Saat status berubah ke BERHASIL (termasuk dari polling), sinkronkan lonceng notifikasi
        if (
          prevStatusRef.current !== null &&
          prevStatusRef.current !== "BERHASIL" &&
          typedPayload.payment.status === "BERHASIL"
        ) {
          window.dispatchEvent(new Event("notifications:updated"));
        }
        prevStatusRef.current = typedPayload.payment.status;
      } catch {
        if (!silent) {
          setErrorMessage("Tidak dapat terhubung ke server.");
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [bookingId]
  );

  useEffect(() => {
    fetchPayment(false);
  }, [fetchPayment]);

  // Polling status pembayaran setiap 3 detik selama masih menunggu pembayaran
  const isWaitingPayment =
    data?.payment.status === "MENUNGGU" &&
    data?.booking.status === "MENUNGGU_BAYAR";

  useEffect(() => {
    if (!isWaitingPayment) return;

    const intervalId = window.setInterval(() => {
      fetchPayment(true);
    }, POLL_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isWaitingPayment, fetchPayment]);

  // Hitung mundur per detik hingga expiresAt
  useEffect(() => {
    if (!isWaitingPayment || !data?.expiresAt) return;

    const updateRemaining = () => {
      const diff = Math.max(
        0,
        Math.floor((new Date(data.expiresAt).getTime() - Date.now()) / 1000)
      );
      setRemainingSec(diff);

      if (diff === 0 && !expiredSyncTriggeredRef.current) {
        expiredSyncTriggeredRef.current = true;
        fetchPayment(true);
      }
    };

    updateRemaining();
    const timerId = window.setInterval(updateRemaining, 1000);
    return () => {
      window.clearInterval(timerId);
    };
  }, [isWaitingPayment, data?.expiresAt, fetchPayment]);

  // DEMO ONLY: Handler simulasi pembayaran QRIS berhasil
  async function handleSimulatePay() {
    if (!data) return;

    setSimulating(true);
    setActionError(null);

    try {
      const response = await fetch(
        `/api/payments/${data.payment.id}/simulate-pay`,
        {
          method: "POST",
        }
      );
      const payload = await response.json();

      if (!response.ok) {
        setActionError(
          extractApiError(payload, "Simulasi pembayaran gagal diproses.")
        );
        await fetchPayment(true);
        return;
      }

      window.dispatchEvent(new Event("notifications:updated"));
      await fetchPayment(true);
    } catch {
      setActionError("Kesalahan jaringan saat menyimulasikan pembayaran.");
    } finally {
      setSimulating(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center text-xs text-stone-500">
        Memuat halaman pembayaran...
      </div>
    );
  }

  if (errorMessage || !data) {
    return (
      <div className="space-y-3">
        <Link
          href="/student/bookings"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
        >
          ← Kembali ke Riwayat Booking
        </Link>
        <div className="bg-cream-card border border-red-200 rounded-2xl p-5 text-xs text-red-800">
          {errorMessage || "Data pembayaran tidak ditemukan."}
        </div>
      </div>
    );
  }

  const { payment, booking } = data;
  // DEMO ONLY: Pastikan tombol simulasi hanya tampil jika DEMO_MODE aktif
  const isDemoMode = data.demoMode ?? initialDemoMode;
  const isPaid =
    payment.status === "BERHASIL" ||
    booking.status === "LUNAS" ||
    booking.status === "SELESAI";
  const isExpired =
    payment.status === "KEDALUWARSA" || booking.status === "KEDALUWARSA";
  const isRefunded =
    payment.status === "DIREFUND" || booking.status === "DIBATALKAN";

  if (isPaid) {
    return (
      <div className="space-y-4">
        <Link
          href="/student/bookings"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
        >
          ← Lihat Riwayat Booking
        </Link>

        {/* Layar Sukses: Pembayaran Selesai */}
        <section className="bg-cream-card border border-emerald-300 rounded-2xl p-5 shadow-sm space-y-4 text-center">
          <div className="w-14 h-14 mx-auto rounded-full bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-800">
            <svg
              className="w-7 h-7"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2.2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M4.5 12.75l6 6 9-13.5"
              />
            </svg>
          </div>

          <div className="space-y-1">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-emerald-700">
              PEMBAYARAN TERKONFIRMASI • #{booking.id}
            </span>
            <h1 className="text-xl font-extrabold text-stone-900">
              Pembayaran selesai
            </h1>
            <p className="text-xs text-stone-600 leading-relaxed">
              Kursi Anda telah berstatus{" "}
              <span className="font-mono font-semibold text-emerald-800">
                LUNAS
              </span>
              . Notifikasi konfirmasi juga tersedia pada ikon lonceng di atas.
            </p>
          </div>

          <div className="bg-cream border border-cream-border rounded-xl p-4 text-left space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
                Total Dibayar
              </span>
              <span className="text-lg font-extrabold text-forest">
                {formatRupiah(payment.nominal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Rincian</span>
              <span className="font-mono font-semibold text-stone-900">
                {booking.jumlahKursi} kursi × {formatRupiah(booking.hargaPerKursi)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Rute Perjalanan</span>
              <span className="font-semibold text-stone-900 text-right">
                {booking.trip.titikJemput} → {booking.trip.titikTujuan}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Jadwal</span>
              <span className="font-mono text-stone-800">
                {formatWaktuJadwal(booking.trip.waktuBerangkat)} WIB
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Supir</span>
              <span className="font-semibold text-stone-900">
                {booking.trip.driver.nama} ({booking.trip.driver.noHp})
              </span>
            </div>
            {payment.paidAt && (
              <div className="flex items-center justify-between text-xs pt-1.5 border-t border-cream-border">
                <span className="text-stone-500">Waktu Lunas</span>
                <span className="font-mono text-[11px] text-emerald-800 font-semibold">
                  {formatWaktuJadwal(payment.paidAt)} WIB
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 pt-1">
            <Link
              href="/student/bookings"
              className="w-full py-3 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors shadow-sm"
            >
              Buka Riwayat Booking Saya
            </Link>
            <Link
              href={`/student/trips/${booking.tripId}`}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-cream text-forest border border-cream-border text-xs font-semibold transition-colors"
            >
              Lihat Detail Perjalanan
            </Link>
          </div>
        </section>
      </div>
    );
  }

  if (isExpired || isRefunded) {
    return (
      <div className="space-y-4">
        <Link
          href="/student/bookings"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
        >
          ← Kembali ke Riwayat Booking
        </Link>

        <section className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm space-y-4 text-center">
          <div className="inline-flex px-3 py-1 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-800 border-red-200">
            {isRefunded ? "DIBATALKAN / DIREFUND" : "KEDALUWARSA"}
          </div>

          <div className="space-y-1">
            <h1 className="text-lg font-bold text-stone-900">
              {isRefunded
                ? "Booking Dibatalkan"
                : "Batas Waktu Pembayaran Habis"}
            </h1>
            <p className="text-xs text-stone-600 leading-relaxed">
              {payment.status === "DIREFUND"
                ? "Booking ini telah dibatalkan dan dana pembayaran Anda sudah tercatat direfund penuh."
                : isRefunded
                ? "Booking ini telah dibatalkan sehingga tagihan QRIS tidak lagi aktif."
                : "Pembayaran melewati batas waktu penahanan kursi. Status booking menjadi KEDALUWARSA dan kursi telah dikembalikan ke perjalanan."}
            </p>
          </div>

          <div className="bg-cream rounded-xl p-3.5 text-left space-y-1.5 text-xs border border-cream-border">
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Booking</span>
              <span className="font-mono font-semibold text-stone-900">
                #{booking.id} ({booking.jumlahKursi} kursi)
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Rincian</span>
              <span className="font-mono text-stone-800">
                {booking.jumlahKursi} × {formatRupiah(booking.hargaPerKursi)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-600">Nominal</span>
              <span className="font-bold text-stone-900">
                {formatRupiah(payment.nominal)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <Link
              href={`/student/trips/${booking.tripId}`}
              className="w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors"
            >
              Pesan Ulang di Halaman Perjalanan
            </Link>
            <Link
              href="/student/bookings"
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-cream text-stone-700 border border-cream-border text-xs font-semibold transition-colors"
            >
              Kembali ke Riwayat Booking
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Link
        href={`/student/trips/${booking.tripId}`}
        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
      >
        ← Kembali ke Detail Perjalanan
      </Link>

      {/* Kartu Nominal & Hitung Mundur */}
      <section className="bg-cream-card border border-amber-300 rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-800">
            MENUNGGU PEMBAYARAN • #{booking.id}
          </span>
          <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
            Sisa {formatCountdown(remainingSec)}
          </span>
        </div>

        <div className="bg-cream rounded-xl p-4 border border-cream-border text-center space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
            Total Tagihan Pembayaran
          </p>
          <p className="text-3xl font-extrabold tracking-tight text-forest">
            {formatRupiah(payment.nominal)}
          </p>
          <p className="font-mono text-xs text-stone-600">
            {booking.jumlahKursi} kursi × {formatRupiah(booking.hargaPerKursi)}
          </p>
          <p className="font-mono text-[10px] text-amber-800 pt-1">
            Selesaikan sebelum pukul {formatJamWib(booking.expiresAt)} WIB
          </p>
        </div>

        {/* QRIS Simulasi (SVG Deterministik) */}
        <div className="flex flex-col items-center py-2 space-y-2.5">
          <QrisPatternSvg kodeQris={payment.kodeQris} size={204} />
          <div className="flex items-center gap-2 text-[11px] text-stone-500">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>Memantau status pembayaran otomatis tiap 3 detik...</span>
          </div>
        </div>

        {/* Ringkasan Rute */}
        <div className="bg-cream rounded-xl p-3 space-y-1.5 text-xs border border-cream-border/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Rute</span>
            <span className="font-semibold text-stone-900 text-right">
              {booking.trip.titikJemput} → {booking.trip.titikTujuan}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Berangkat</span>
            <span className="font-mono text-stone-800">
              {formatWaktuJadwal(booking.trip.waktuBerangkat)} WIB
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-stone-500">Titik Jemput</span>
            <span className="font-medium text-stone-800 text-right">
              {booking.titikJemputPenumpang}
            </span>
          </div>
        </div>

        {actionError && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
            {actionError}
          </div>
        )}

        {/* DEMO ONLY: Tombol simulasi pembayaran hanya muncul jika DEMO_MODE=true */}
        {isDemoMode && remainingSec > 0 && (
          <div className="pt-1 space-y-1.5">
            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulatePay}
              className="w-full py-3 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm"
            >
              {simulating
                ? "Memproses Pembayaran..."
                : "Simulasikan pembayaran berhasil"}
            </button>
            <p className="text-center font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Mode Demo • QRIS tiruan tanpa gateway asli
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
