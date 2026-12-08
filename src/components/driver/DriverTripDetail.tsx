"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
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

type TripDetailData = {
  id: number;
  driverId: number;
  titikJemput: string;
  titikTujuan: string;
  waktuBerangkat: string;
  tarif: number;
  totalKursi: number;
  kursiTersedia: number;
  status: TripStatus;
};

type PassengerBooking = {
  id: number;
  jumlahKursi: number;
  titikJemputPenumpang: string;
  status: BookingStatus;
  createdAt: string;
  user: {
    id: number;
    nama: string;
    email: string;
    noHp: string;
    nim: string | null;
  };
};

function toLocalDateTimeInputValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function DriverTripDetail({ tripId }: { tripId: string }) {
  const [trip, setTrip] = useState<TripDetailData | null>(null);
  const [bookings, setBookings] = useState<PassengerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [editing, setEditing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // State form edit
  const [editJemput, setEditJemput] = useState("");
  const [editTujuan, setEditTujuan] = useState("");
  const [editWaktu, setEditWaktu] = useState("");
  const [editTarif, setEditTarif] = useState("");
  const [editTotalKursi, setEditTotalKursi] = useState("");

  const loadDetail = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/trips/${tripId}/bookings`, {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal memuat detail perjalanan.",
        });
        return;
      }

      setTrip(data.trip);
      setBookings(data.bookings ?? []);

      setEditJemput(data.trip.titikJemput);
      setEditTujuan(data.trip.titikTujuan);
      setEditWaktu(toLocalDateTimeInputValue(data.trip.waktuBerangkat));
      setEditTarif(String(data.trip.tarif));
      setEditTotalKursi(String(data.trip.totalKursi));
    } catch {
      setFeedback({
        type: "error",
        text: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  async function handleStatusChange(nextStatus: "PENUH" | "SELESAI") {
    setActionLoading(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/trips/${tripId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal mengubah status.",
        });
        return;
      }
      setFeedback({ type: "success", text: data.message });
      await loadDetail();
    } catch {
      setFeedback({
        type: "error",
        text: "Kesalahan jaringan saat memperbarui status.",
      });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCancelTrip() {
    const confirmed = window.confirm(
      "Yakin ingin membatalkan perjalanan ini? Semua booking aktif penumpang pada trip ini juga akan ikut dibatalkan."
    );
    if (!confirmed) return;

    setActionLoading(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/trips/${tripId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "DIBATALKAN" }),
      });
      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal membatalkan perjalanan.",
        });
        return;
      }
      setFeedback({ type: "success", text: data.message });
      setEditing(false);
      await loadDetail();
    } catch {
      setFeedback({
        type: "error",
        text: "Kesalahan jaringan saat membatalkan perjalanan.",
      });
    } finally {
      setActionLoading(false);
    }
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActionLoading(true);
    setFeedback(null);

    try {
      const parsedDate = new Date(editWaktu);
      if (Number.isNaN(parsedDate.getTime())) {
        setFeedback({ type: "error", text: "Waktu berangkat tidak valid." });
        return;
      }

      const response = await fetch(`/api/trips/${tripId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titikJemput: editJemput,
          titikTujuan: editTujuan,
          waktuBerangkat: parsedDate.toISOString(),
          tarif: Number(editTarif),
          totalKursi: Number(editTotalKursi),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal menyimpan perubahan.",
        });
        return;
      }

      setFeedback({ type: "success", text: data.message });
      setEditing(false);
      await loadDetail();
    } catch {
      setFeedback({
        type: "error",
        text: "Kesalahan jaringan saat menyimpan perubahan.",
      });
    } finally {
      setActionLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center text-xs text-stone-500">
        Memuat detail perjalanan & penumpang...
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="space-y-3">
        <Link
          href="/driver/trips"
          className="inline-block font-mono text-xs text-forest font-semibold"
        >
          ← Kembali ke Perjalanan Saya
        </Link>
        <div className="bg-cream-card border border-red-200 rounded-2xl p-5 text-xs text-red-800">
          {feedback?.text || "Data perjalanan tidak ditemukan."}
        </div>
      </div>
    );
  }

  const activeBookings = bookings.filter(
    (b) =>
      b.status === "MENUNGGU_BAYAR" ||
      b.status === "LUNAS" ||
      b.status === "SELESAI"
  );
  const kursiTerisi = trip.totalKursi - trip.kursiTersedia;
  const canModify = trip.status === "TERSEDIA" || trip.status === "PENUH";

  return (
    <div className="space-y-4">
      <Link
        href="/driver/trips"
        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-forest hover:underline"
      >
        ← Kembali ke Perjalanan Saya
      </Link>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Kartu Ringkasan & Timeline Trip */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
            TRIP #{trip.id}
          </span>
          <TripStatusPill status={trip.status} />
        </div>

        <div>
          <p className="font-mono text-xs font-semibold text-forest">
            {formatWaktuJadwal(trip.waktuBerangkat)} WIB
          </p>
        </div>

        {/* Timeline Rute */}
        <div className="flex items-start gap-3 pl-1">
          <div className="flex flex-col items-center mt-1">
            <span className="w-2.5 h-2.5 rounded-full bg-forest ring-4 ring-forest/15" />
            <span className="w-px h-7 border-l border-dashed border-stone-400 my-0.5" />
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-600" />
          </div>
          <div className="flex-1 space-y-2.5">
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

        <div className="grid grid-cols-2 gap-2 pt-3 border-t border-cream-border">
          <div className="bg-cream rounded-xl p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Tarif / Kursi
            </p>
            <p className="mt-0.5 text-sm font-bold text-forest">
              {formatRupiah(trip.tarif)}
            </p>
          </div>
          <div className="bg-cream rounded-xl p-2.5">
            <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
              Ketersediaan Kursi
            </p>
            <p className="mt-0.5 text-sm font-bold text-stone-900">
              {kursiTerisi}/{trip.totalKursi} terisi{" "}
              <span className="font-mono text-[11px] font-normal text-stone-600">
                (sisa {trip.kursiTersedia})
              </span>
            </p>
          </div>
        </div>

        {/* Kontrol Aksi Supir */}
        {canModify && (
          <div className="pt-2 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              {trip.status === "TERSEDIA" && (
                <button
                  type="button"
                  disabled={actionLoading}
                  onClick={() => handleStatusChange("PENUH")}
                  className="py-2 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Tandai PENUH
                </button>
              )}
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleStatusChange("SELESAI")}
                className={`py-2 px-3 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors disabled:opacity-50 ${
                  trip.status !== "TERSEDIA" ? "col-span-2" : ""
                }`}
              >
                Tandai SELESAI
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setEditing((prev) => !prev)}
                className="py-2 px-3 rounded-xl border border-cream-border bg-white hover:bg-cream text-stone-800 text-xs font-semibold transition-colors"
              >
                {editing ? "Tutup Edit" : "Ubah Jadwal"}
              </button>
              <button
                type="button"
                disabled={actionLoading}
                onClick={handleCancelTrip}
                className="py-2 px-3 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors disabled:opacity-50"
              >
                Batalkan Trip
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Form Ubah Perjalanan */}
      {editing && canModify && (
        <form
          onSubmit={handleSaveEdit}
          className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3"
        >
          <p className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
            UBAH DETAIL PERJALANAN
          </p>

          <div>
            <label className="block font-mono text-[10px] uppercase text-stone-600 mb-1">
              Titik Jemput
            </label>
            <input
              type="text"
              required
              value={editJemput}
              onChange={(e) => setEditJemput(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-stone-600 mb-1">
              Titik Tujuan
            </label>
            <input
              type="text"
              required
              value={editTujuan}
              onChange={(e) => setEditTujuan(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] uppercase text-stone-600 mb-1">
              Waktu Berangkat
            </label>
            <input
              type="datetime-local"
              required
              value={editWaktu}
              onChange={(e) => setEditWaktu(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block font-mono text-[10px] uppercase text-stone-600 mb-1">
                Tarif (Rp)
              </label>
              <input
                type="number"
                min={1000}
                step={1000}
                required
                value={editTarif}
                onChange={(e) => setEditTarif(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase text-stone-600 mb-1">
                Total Kursi
              </label>
              <input
                type="number"
                min={1}
                max={20}
                required
                value={editTotalKursi}
                onChange={(e) => setEditTotalKursi(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={actionLoading}
            className="w-full py-2.5 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            {actionLoading ? "Menyimpan..." : "Simpan Perubahan"}
          </button>
        </form>
      )}

      {/* Daftar Penumpang */}
      <section className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
              MANIFEST PENUMPANG
            </span>
            <h2 className="text-base font-bold text-stone-900">
              Daftar Penumpang ({activeBookings.length} aktif)
            </h2>
          </div>
          <span className="font-mono text-[11px] px-2.5 py-1 rounded-lg bg-cream text-stone-700">
            Total {bookings.length} data
          </span>
        </div>

        {bookings.length === 0 ? (
          <div className="py-6 text-center text-xs text-stone-500">
            Belum ada penumpang yang memesan kursi pada perjalanan ini.
          </div>
        ) : (
          <div className="space-y-2.5">
            {bookings.map((booking) => {
              const isInactive =
                booking.status === "DIBATALKAN" ||
                booking.status === "KEDALUWARSA";
              const badgeCls =
                booking.status === "DIBATALKAN"
                  ? "bg-red-100 text-red-800"
                  : booking.status === "KEDALUWARSA"
                  ? "bg-stone-200 text-stone-700"
                  : booking.status === "MENUNGGU_BAYAR"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-emerald-100 text-emerald-900";

              return (
                <div
                  key={booking.id}
                  className={`rounded-xl border p-3 space-y-1.5 ${
                    isInactive
                      ? "bg-stone-100/70 border-stone-200 opacity-75"
                      : "bg-cream/60 border-cream-border"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-stone-900 truncate">
                        {booking.user.nama}
                      </p>
                      <p className="font-mono text-[10px] text-stone-500">
                        {booking.user.nim
                          ? `NIM ${booking.user.nim} • `
                          : ""}
                        {booking.user.noHp}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-forest/10 text-forest">
                        {booking.jumlahKursi} Kursi
                      </span>
                      <span
                        className={`font-mono text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full ${badgeCls}`}
                      >
                        {booking.status}
                      </span>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-cream-border/80">
                    <p className="font-mono text-[9px] uppercase tracking-wider text-stone-400">
                      Titik Jemput Penumpang
                    </p>
                    <p className="text-xs font-medium text-stone-800">
                      {booking.titikJemputPenumpang}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
