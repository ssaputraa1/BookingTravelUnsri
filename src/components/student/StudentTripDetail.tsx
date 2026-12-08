"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  TripStatusPill,
} from "@/components/driver/DriverTripList";
import { extractApiError } from "@/lib/client-error";

type TripStatus = "TERSEDIA" | "PENUH" | "SELESAI" | "DIBATALKAN";
type BookingStatus =
  | "MENUNGGU_BAYAR"
  | "LUNAS"
  | "SELESAI"
  | "DIBATALKAN"
  | "KEDALUWARSA";

type StudentTripDetailData = {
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

type ActiveBookingData = {
  id: number;
  tripId: number;
  userId: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
  hargaPerKursi: number;
  totalBayar: number;
  status: BookingStatus;
  expiresAt: string;
  createdAt: string;
};

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

function formatTanggalLengkap(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      weekday: "long",
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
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

function getInitials(nama: string): string {
  return nama
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function StudentTripDetail({ tripId }: { tripId: string }) {
  const router = useRouter();
  const [trip, setTrip] = useState<StudentTripDetailData | null>(null);
  const [myActiveBooking, setMyActiveBooking] =
    useState<ActiveBookingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // State form booking & pembatalan
  const [jumlahKursi, setJumlahKursi] = useState<number>(1);
  const [titikJemputPenumpang, setTitikJemputPenumpang] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
    payBookingId?: number;
  } | null>(null);

  const loadTrip = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const response = await fetch(`/api/trips/${tripId}`, {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || "Gagal memuat detail perjalanan.");
        return;
      }

      setTrip(data.trip);
      setMyActiveBooking(data.myActiveBooking ?? null);

      const maxSelectable = Math.min(3, Math.max(1, data.trip.kursiTersedia));
      setJumlahKursi((prev) => Math.min(prev, maxSelectable));
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadTrip();
  }, [loadTrip]);

  async function handleCreateBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!trip) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId: trip.id,
          jumlahKursi,
          titikJemputPenumpang: titikJemputPenumpang.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: extractApiError(data, "Gagal membuat booking."),
        });
        await loadTrip();
        return;
      }

      setTitikJemputPenumpang("");
      setFeedback({
        type: "success",
        text: `${data.message} Silakan selesaikan pembayaran sebelum batas waktu.`,
        payBookingId: data.booking?.id,
      });
      window.dispatchEvent(new Event("notifications:updated"));
      if (data.booking?.id) {
        router.push(`/booking/${data.booking.id}/bayar`);
        return;
      }
      await loadTrip();
    } catch {
      setFeedback({
        type: "error",
        text: "Tidak dapat terhubung ke server saat memproses booking.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelBooking() {
    if (!myActiveBooking) return;

    const isLunas = myActiveBooking.status === "LUNAS";
    const confirmed = window.confirm(
      isLunas
        ? `Yakin ingin membatalkan booking ${myActiveBooking.jumlahKursi} kursi dan melakukan refund penuh?`
        : `Yakin ingin membatalkan booking ${myActiveBooking.jumlahKursi} kursi ini?`
    );
    if (!confirmed) return;

    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch(
        `/api/bookings/${myActiveBooking.id}/cancel`,
        {
          method: "PATCH",
        }
      );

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
        text: `${data.message} Kursi telah dikembalikan dan notifikasi telah dikirim.`,
      });
      window.dispatchEvent(new Event("notifications:updated"));
      await loadTrip();
    } catch {
      setFeedback({
        type: "error",
        text: "Tidak dapat terhubung ke server saat membatalkan booking.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center text-xs text-stone-500">
        Memuat detail perjalanan...
      </div>
    );
  }

  if (errorMessage || !trip) {
    return (
      <div className="space-y-3">
        <Link
          href="/student"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
        >
          ← Kembali ke Pencarian
        </Link>
        <div className="bg-cream-card border border-red-200 rounded-2xl p-5 text-xs text-red-800">
          {errorMessage || "Perjalanan tidak ditemukan."}
        </div>
      </div>
    );
  }

  const kursiTerisi = trip.totalKursi - trip.kursiTersedia;
  const persenTersedia = Math.max(
    0,
    Math.min(
      100,
      Math.round((trip.kursiTersedia / Math.max(1, trip.totalKursi)) * 100)
    )
  );
  const msUntilDeparture = new Date(trip.waktuBerangkat).getTime() - Date.now();
  const isUpcoming = msUntilDeparture > 0;
  const canCancelLunasByTime = msUntilDeparture > TWO_HOURS_MS;
  const maxSelectableSeats = Math.min(3, trip.kursiTersedia);
  const canBook =
    !myActiveBooking &&
    trip.status === "TERSEDIA" &&
    trip.kursiTersedia > 0 &&
    isUpcoming;

  return (
    <div className="space-y-4">
      <Link
        href="/student"
        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
      >
        ← Kembali ke Pencarian Travel
      </Link>

      {/* Pesan Umpan Balik Booking / Pembatalan */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium space-y-2 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="font-mono text-[10px] underline shrink-0"
            >
              Tutup
            </button>
          </div>
          {feedback.payBookingId && (
            <Link
              href={`/booking/${feedback.payBookingId}/bayar`}
              className="inline-block font-mono text-[11px] font-semibold text-forest underline"
            >
              Buka Halaman Pembayaran →
            </Link>
          )}
        </div>
      )}

      {/* Kartu Rute, Waktu, Tarif, & Sisa Kursi */}
      <section className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
            DETAIL JADWAL #{trip.id}
          </span>
          <TripStatusPill status={trip.status} />
        </div>

        {/* Waktu Keberangkatan */}
        <div className="bg-cream rounded-xl p-3 border border-cream-border/70">
          <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
            Waktu Keberangkatan
          </p>
          <p className="mt-0.5 text-sm font-bold text-stone-900">
            {formatTanggalLengkap(trip.waktuBerangkat)}
          </p>
          <p className="font-mono text-xs font-semibold text-forest">
            Pukul {formatJamWib(trip.waktuBerangkat)} WIB
          </p>
        </div>

        {/* Timeline Titik Jemput -> Titik Tujuan */}
        <div className="flex items-start gap-3 pl-1">
          <div className="flex flex-col items-center mt-1">
            <span className="w-3 h-3 rounded-full bg-forest ring-4 ring-forest/15" />
            <span className="w-px h-8 border-l border-dashed border-stone-400 my-1" />
            <span className="w-3 h-3 rounded-sm bg-amber-600" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                Titik Jemput
              </p>
              <p className="text-sm font-bold text-stone-900">
                {trip.titikJemput}
              </p>
            </div>
            <div>
              <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                Titik Tujuan
              </p>
              <p className="text-sm font-bold text-stone-900">
                {trip.titikTujuan}
              </p>
            </div>
          </div>
        </div>

        {/* Tarif & Sisa Kursi */}
        <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-cream-border">
          <div className="bg-cream rounded-xl p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Tarif per Kursi
            </p>
            <p className="mt-0.5 text-base font-bold text-forest">
              {formatRupiah(trip.tarif)}
            </p>
          </div>

          <div className="bg-cream rounded-xl p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Sisa Kursi
            </p>
            <p className="mt-0.5 text-base font-bold text-stone-900">
              {trip.kursiTersedia}{" "}
              <span className="text-xs font-normal text-stone-600">
                / {trip.totalKursi} kursi
              </span>
            </p>
          </div>
        </div>

        {/* Indikator Visual Kursi */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[10px] text-stone-500">
            <span>Terisi: {kursiTerisi} kursi</span>
            <span>Tersedia: {trip.kursiTersedia} kursi</span>
          </div>
          <div className="w-full h-2 rounded-full bg-stone-200 overflow-hidden">
            <div
              className="h-full bg-forest rounded-full transition-all"
              style={{ width: `${persenTersedia}%` }}
            />
          </div>
        </div>
      </section>

      {/* Kartu Informasi Supir */}
      <section className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3">
        <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
          INFORMASI SUPIR TRAVEL
        </span>

        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-forest text-white font-bold text-sm flex items-center justify-center shrink-0">
            {getInitials(trip.driver.nama)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-bold text-stone-900 truncate">
                {trip.driver.nama}
              </p>
              {trip.driver.statusVerifikasi === "DISETUJUI" && (
                <span className="font-mono text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
                  TERVERIFIKASI
                </span>
              )}
            </div>
            <p className="mt-0.5 font-mono text-xs text-stone-600">
              No. HP: {trip.driver.noHp}
            </p>
          </div>
        </div>
      </section>

      {/* Kartu Booking Aktif (MENUNGGU_BAYAR / LUNAS) ATAU Form Booking Baru */}
      {myActiveBooking ? (
        <section
          className={`bg-cream-card border rounded-2xl p-4 shadow-sm space-y-3.5 ${
            myActiveBooking.status === "MENUNGGU_BAYAR"
              ? "border-amber-300"
              : "border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-forest">
              BOOKING AKTIF ANDA
            </span>
            <span
              className={`font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${
                myActiveBooking.status === "MENUNGGU_BAYAR"
                  ? "bg-amber-100 text-amber-900 border-amber-200"
                  : "bg-emerald-100 text-emerald-900 border-emerald-200"
              }`}
            >
              {myActiveBooking.status === "MENUNGGU_BAYAR"
                ? "MENUNGGU BAYAR"
                : "LUNAS"}{" "}
              • #{myActiveBooking.id}
            </span>
          </div>

          <div className="bg-cream rounded-xl p-3 space-y-2 border border-cream-border/80">
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Jumlah Kursi Dipesan</span>
              <span className="font-mono font-bold text-stone-900">
                {myActiveBooking.jumlahKursi} kursi
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-stone-600">Total Pembayaran</span>
              <span className="font-bold text-forest">
                {formatRupiah(
                  myActiveBooking.totalBayar ??
                    trip.tarif * myActiveBooking.jumlahKursi
                )}
              </span>
            </div>
            {myActiveBooking.status === "MENUNGGU_BAYAR" &&
              myActiveBooking.expiresAt && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-600">Batas Waktu Bayar</span>
                  <span className="font-mono font-semibold text-amber-800">
                    {formatJamWib(myActiveBooking.expiresAt)} WIB
                  </span>
                </div>
              )}
            <div className="pt-1.5 border-t border-cream-border">
              <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                Titik Jemput Anda
              </p>
              <p className="text-xs font-semibold text-stone-800">
                {myActiveBooking.titikJemputPenumpang}
              </p>
            </div>
          </div>

          {myActiveBooking.status === "MENUNGGU_BAYAR" && (
            <Link
              href={`/booking/${myActiveBooking.id}/bayar`}
              className="block w-full py-3 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-center text-sm font-semibold transition-colors shadow-sm"
            >
              Lanjut ke Halaman Pembayaran →
            </Link>
          )}

          {myActiveBooking.status === "LUNAS" && !canCancelLunasByTime && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
              Pembatalan &amp; refund tidak lagi tersedia karena waktu
              keberangkatan kurang dari atau sama dengan 2 jam lagi.
            </p>
          )}

          <button
            type="button"
            disabled={
              submitting ||
              trip.status === "SELESAI" ||
              trip.status === "DIBATALKAN" ||
              (myActiveBooking.status === "LUNAS" && !canCancelLunasByTime)
            }
            onClick={handleCancelBooking}
            className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-red-50 text-red-700 border border-red-200 text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {submitting
              ? "Memproses Pembatalan..."
              : myActiveBooking.status === "LUNAS"
              ? "Batalkan & Refund Penuh"
              : "Batalkan Booking"}
          </button>
        </section>
      ) : canBook ? (
        <form
          onSubmit={handleCreateBooking}
          className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3.5"
        >
          <div>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-forest">
              PESAN KURSI REAL-TIME
            </span>
            <h2 className="mt-0.5 text-base font-bold text-stone-900">
              Booking Perjalanan Ini
            </h2>
          </div>

          {/* Pilihan Jumlah Kursi (1-3) */}
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1.5">
              Jumlah Kursi (Maks. {maxSelectableSeats} kursi)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[1, 2, 3].map((count) => {
                const disabled = count > maxSelectableSeats;
                const active = jumlahKursi === count;
                return (
                  <button
                    key={count}
                    type="button"
                    disabled={disabled}
                    onClick={() => setJumlahKursi(count)}
                    className={`py-2 rounded-xl font-mono text-xs font-semibold border transition-colors ${
                      active
                        ? "bg-forest text-white border-forest shadow-sm"
                        : "bg-white text-stone-700 border-cream-border hover:border-forest/40"
                    } disabled:opacity-35 disabled:cursor-not-allowed`}
                  >
                    {count} Kursi
                  </button>
                );
              })}
            </div>
          </div>

          {/* Titik Jemput Penumpang */}
          <div>
            <label
              htmlFor="titik-jemput-penumpang"
              className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
            >
              Titik Jemput Spesifik Anda
            </label>
            <input
              id="titik-jemput-penumpang"
              type="text"
              required
              minLength={3}
              maxLength={200}
              value={titikJemputPenumpang}
              onChange={(e) => setTitikJemputPenumpang(e.target.value)}
              placeholder={`Contoh: Depan ${trip.titikJemput} / Indomaret terdekat`}
              className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
            />
          </div>

          {/* Ringkasan Tarif */}
          <div className="bg-cream rounded-xl p-3 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wider text-stone-600">
              Total ({jumlahKursi} kursi)
            </span>
            <span className="text-sm font-bold text-forest">
              {formatRupiah(trip.tarif * jumlahKursi)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm"
          >
            {submitting
              ? "Memproses Booking..."
              : "Booking & Lanjut ke Pembayaran"}
          </button>
        </form>
      ) : (
        <section className="bg-cream-card border border-cream-border rounded-2xl p-4 text-center space-y-1">
          <p className="text-xs font-semibold text-stone-800">
            Booking tidak tersedia untuk perjalanan ini
          </p>
          <p className="text-[11px] text-stone-500">
            Status perjalanan: <span className="font-mono">{trip.status}</span>{" "}
            • Sisa kursi:{" "}
            <span className="font-mono">{trip.kursiTersedia}</span>.
          </p>
        </section>
      )}
    </div>
  );
}
