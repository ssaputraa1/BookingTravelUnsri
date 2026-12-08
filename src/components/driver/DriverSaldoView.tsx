"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  formatWaktuJadwal,
  TripStatusPill,
} from "@/components/driver/DriverTripList";
import { extractApiError } from "@/lib/client-error";

type TripStatus = "TERSEDIA" | "PENUH" | "SELESAI" | "DIBATALKAN";
type WithdrawalStatus = "DIAJUKAN" | "DISETUJUI" | "DITOLAK";

type TripRevenueItem = {
  tripId: number;
  titikJemput: string;
  titikTujuan: string;
  waktuBerangkat: string;
  status: TripStatus;
  jumlahBooking: number;
  kursiTerjual: number;
  totalBayarPenumpang: number;
  totalKomisi: number;
  pendapatanSupir: number;
  statusDana: "TERSEDIA" | "TERTAHAN";
};

type SaldoResponse = {
  saldoTertahan: number;
  saldoTersedia: number;
  totalPendapatan: number;
  pendapatanSelesai: number;
  totalPenarikanDisetujui: number;
  penarikanDiajukan: number;
  batasBisaDitarik: number;
  riwayatPerjalanan: TripRevenueItem[];
};

type WithdrawalItem = {
  id: number;
  driverId: number;
  jumlah: number;
  status: WithdrawalStatus;
  requestedAt: string;
  processedAt: string | null;
  processedBy?: {
    id: number;
    nama: string;
  } | null;
};

function WithdrawalStatusPill({ status }: { status: WithdrawalStatus }) {
  const styles: Record<WithdrawalStatus, string> = {
    DIAJUKAN: "bg-amber-100 text-amber-900 border-amber-200",
    DISETUJUI: "bg-emerald-100 text-emerald-900 border-emerald-200",
    DITOLAK: "bg-red-100 text-red-900 border-red-200",
  };

  return (
    <span
      className={`font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function DriverSaldoView() {
  const [saldoData, setSaldoData] = useState<SaldoResponse | null>(null);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [jumlahInput, setJumlahInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const [saldoRes, wdRes] = await Promise.all([
        fetch("/api/driver/saldo", { cache: "no-store" }),
        fetch("/api/driver/withdrawals", { cache: "no-store" }),
      ]);

      const [saldoPayload, wdPayload] = await Promise.all([
        saldoRes.json(),
        wdRes.json(),
      ]);

      if (!saldoRes.ok) {
        setErrorMessage(
          extractApiError(saldoPayload, "Gagal memuat ringkasan saldo.")
        );
        return;
      }

      if (!wdRes.ok) {
        setErrorMessage(
          extractApiError(wdPayload, "Gagal memuat riwayat penarikan.")
        );
        return;
      }

      setSaldoData(saldoPayload as SaldoResponse);
      setWithdrawals((wdPayload.withdrawals ?? []) as WithdrawalItem[]);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleWithdrawSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!saldoData) return;

    const nominal = Number(jumlahInput);
    if (!Number.isInteger(nominal) || nominal <= 0) {
      setFeedback({
        type: "error",
        text: "Masukkan jumlah penarikan dalam bilangan bulat positif.",
      });
      return;
    }

    if (nominal > saldoData.batasBisaDitarik) {
      setFeedback({
        type: "error",
        text: `Nominal melebihi batas yang dapat ditarik (${formatRupiah(
          saldoData.batasBisaDitarik
        )}).`,
      });
      return;
    }

    setSubmitting(true);
    setFeedback(null);

    try {
      const response = await fetch("/api/driver/withdrawals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jumlah: nominal }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: extractApiError(payload, "Gagal mengajukan penarikan saldo."),
        });
        return;
      }

      setJumlahInput("");
      setFeedback({
        type: "success",
        text: `${payload.message} Pengajuan #${payload.withdrawal?.id} menunggu persetujuan admin.`,
      });
      await loadData();
    } catch {
      setFeedback({
        type: "error",
        text: "Kesalahan jaringan saat mengajukan penarikan saldo.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center text-xs text-stone-500">
        Memuat informasi saldo & pendapatan...
      </div>
    );
  }

  if (errorMessage || !saldoData) {
    return (
      <div className="bg-cream-card border border-red-200 rounded-2xl p-5 space-y-3 text-xs text-red-800">
        <p>{errorMessage || "Data saldo tidak tersedia."}</p>
        <button
          type="button"
          onClick={loadData}
          className="px-3 py-1.5 rounded-lg bg-forest text-white font-mono text-[10px] font-semibold"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Kartu Saldo Utama */}
      <section className="bg-forest text-cream-card rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-200/80">
            DOMPET MITRA SUPIR
          </span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-emerald-100">
            LEDGER REAL-TIME
          </span>
        </div>

        <div>
          <p className="text-xs text-emerald-100/80">Saldo Tersedia (Bisa Ditarik)</p>
          <p className="mt-0.5 text-3xl font-extrabold tracking-tight text-white">
            {formatRupiah(saldoData.saldoTersedia)}
          </p>
          <p className="mt-1 font-mono text-[11px] text-emerald-100/85">
            Batas pengajuan baru: {formatRupiah(saldoData.batasBisaDitarik)}
            {saldoData.penarikanDiajukan > 0
              ? ` (${formatRupiah(saldoData.penarikanDiajukan)} sedang diajukan)`
              : ""}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-white/15">
          <div className="bg-white/10 rounded-xl p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-emerald-200/80">
              Saldo Tertahan
            </p>
            <p className="mt-0.5 text-base font-bold text-white">
              {formatRupiah(saldoData.saldoTertahan)}
            </p>
            <p className="text-[10px] text-emerald-100/70">
              Menunggu trip selesai
            </p>
          </div>

          <div className="bg-white/10 rounded-xl p-3">
            <p className="font-mono text-[9px] uppercase tracking-wider text-emerald-200/80">
              Total Pendapatan
            </p>
            <p className="mt-0.5 text-base font-bold text-white">
              {formatRupiah(saldoData.totalPendapatan)}
            </p>
            <p className="text-[10px] text-emerald-100/70">
              Ditarik: {formatRupiah(saldoData.totalPenarikanDisetujui)}
            </p>
          </div>
        </div>
      </section>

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

      {/* Form Penarikan Saldo */}
      <form
        onSubmit={handleWithdrawSubmit}
        className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
              PENARIKAN DANA
            </span>
            <h2 className="text-base font-bold text-stone-900">
              Ajukan Penarikan Saldo
            </h2>
          </div>
          {saldoData.batasBisaDitarik > 0 && (
            <button
              type="button"
              onClick={() => setJumlahInput(String(saldoData.batasBisaDitarik))}
              className="px-2.5 py-1 rounded-lg bg-cream border border-cream-border hover:border-forest/40 font-mono text-[10px] font-semibold text-forest"
            >
              Tarik Semua
            </button>
          )}
        </div>

        <div>
          <label
            htmlFor="jumlah-penarikan"
            className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
          >
            Nominal Penarikan (Rp)
          </label>
          <input
            id="jumlah-penarikan"
            type="number"
            min={1}
            max={Math.max(1, saldoData.batasBisaDitarik)}
            step={1000}
            required
            disabled={submitting || saldoData.batasBisaDitarik <= 0}
            value={jumlahInput}
            onChange={(e) => setJumlahInput(e.target.value)}
            placeholder={
              saldoData.batasBisaDitarik > 0
                ? `Maksimal ${formatRupiah(saldoData.batasBisaDitarik)}`
                : "Saldo tersedia belum mencukupi"
            }
            className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest disabled:bg-stone-100"
          />
        </div>

        <button
          type="submit"
          disabled={submitting || saldoData.batasBisaDitarik <= 0}
          className="w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed shadow-sm"
        >
          {submitting ? "Mengirim Pengajuan..." : "Ajukan Penarikan"}
        </button>
      </form>

      {/* Riwayat Penarikan */}
      <section className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
              STATUS PENCAIRAN
            </span>
            <h2 className="text-base font-bold text-stone-900">
              Riwayat Penarikan ({withdrawals.length})
            </h2>
          </div>
        </div>

        {withdrawals.length === 0 ? (
          <p className="py-4 text-center text-xs text-stone-500">
            Belum ada pengajuan penarikan saldo.
          </p>
        ) : (
          <div className="space-y-2.5">
            {withdrawals.map((wd) => (
              <div
                key={wd.id}
                className="bg-cream rounded-xl border border-cream-border p-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold text-stone-500">
                    TARIK #{wd.id}
                  </span>
                  <WithdrawalStatusPill status={wd.status} />
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-forest">
                    {formatRupiah(wd.jumlah)}
                  </span>
                  <span className="font-mono text-[10px] text-stone-500">
                    {formatWaktuJadwal(wd.requestedAt)} WIB
                  </span>
                </div>

                {wd.processedAt && (
                  <p className="font-mono text-[10px] text-stone-500">
                    Diproses {formatWaktuJadwal(wd.processedAt)} WIB
                    {wd.processedBy ? ` • ${wd.processedBy.nama}` : ""}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Riwayat Pendapatan per Perjalanan */}
      <section className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm space-y-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
            RINCIAN TRIP
          </span>
          <h2 className="text-base font-bold text-stone-900">
            Pendapatan per Perjalanan ({saldoData.riwayatPerjalanan.length})
          </h2>
        </div>

        {saldoData.riwayatPerjalanan.length === 0 ? (
          <p className="py-4 text-center text-xs text-stone-500">
            Belum ada perjalanan dengan pembayaran lunas.
          </p>
        ) : (
          <div className="space-y-2.5">
            {saldoData.riwayatPerjalanan.map((item) => (
              <Link
                key={item.tripId}
                href={`/driver/trips/${item.tripId}`}
                className="block bg-cream rounded-xl border border-cream-border hover:border-forest/40 p-3 space-y-2 transition-colors"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-mono text-[10px] font-semibold text-forest">
                    TRIP #{item.tripId} • {formatWaktuJadwal(item.waktuBerangkat)} WIB
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`font-mono text-[9px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                        item.statusDana === "TERSEDIA"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      }`}
                    >
                      DANA {item.statusDana}
                    </span>
                    <TripStatusPill status={item.status} />
                  </div>
                </div>

                <p className="text-xs font-bold text-stone-900 truncate">
                  {item.titikJemput} → {item.titikTujuan}
                </p>

                <div className="pt-1.5 border-t border-cream-border/80 flex items-center justify-between text-[11px]">
                  <span className="text-stone-600">
                    {item.kursiTerjual} kursi ({formatRupiah(item.totalBayarPenumpang)}{" "}
                    − komisi {formatRupiah(item.totalKomisi)})
                  </span>
                  <span className="font-bold text-forest">
                    {formatRupiah(item.pendapatanSupir)}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
