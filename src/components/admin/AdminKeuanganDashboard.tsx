"use client";

import { useCallback, useEffect, useState } from "react";
import {
  formatRupiah,
  formatWaktuJadwal,
} from "@/components/driver/DriverTripList";
import { extractApiError } from "@/lib/client-error";

type BookingStatus =
  | "MENUNGGU_BAYAR"
  | "LUNAS"
  | "SELESAI"
  | "DIBATALKAN"
  | "KEDALUWARSA";
type PaymentStatus = "MENUNGGU" | "BERHASIL" | "KEDALUWARSA" | "DIREFUND";
type WithdrawalStatus = "DIAJUKAN" | "DISETUJUI" | "DITOLAK";

type RingkasanKeuangan = {
  totalTransaksiMasukBersih: number;
  totalTransaksiSelesai: number;
  commissionRatePercent: number;
  gmvKotor: number;
  totalRefund: number;
  danaDiPlatform: number;
  komisiTertahan: number;
  pendapatanKomisi: number;
  kewajibanKeSupir: number;
  supirTertahan: number;
  supirTersedia: number;
  totalPenarikanDisetujui: number;
};

type InvarianStatus = {
  valid: boolean;
  selisih: number;
  platformKas: number;
  sisiKanan: number;
  pesanError: string | null;
};

type AdminTransaksiItem = {
  id: number;
  jumlahKursi: number;
  hargaPerKursi: number;
  totalBayar: number;
  komisi: number;
  bagianSupir: number;
  status: BookingStatus;
  createdAt: string;
  payment: {
    id: number;
    kodeQris: string;
    nominal: number;
    status: PaymentStatus;
    paidAt: string | null;
    refundedAt: string | null;
  } | null;
  user: {
    id: number;
    nama: string;
    email: string;
    nim: string | null;
  };
  trip: {
    id: number;
    titikJemput: string;
    titikTujuan: string;
    waktuBerangkat: string;
    status: string;
    driver: {
      id: number;
      nama: string;
      email: string;
    };
  };
};

type AdminDriverOption = {
  id: number;
  nama: string;
  email: string;
  statusVerifikasi: string | null;
};

type AdminWithdrawalItem = {
  id: number;
  driverId: number;
  jumlah: number;
  status: WithdrawalStatus;
  requestedAt: string;
  processedAt: string | null;
  saldoTersediaSupir: number;
  driver: {
    id: number;
    nama: string;
    email: string;
    noHp: string;
  };
  processedBy: {
    id: number;
    nama: string;
    email: string;
  } | null;
};

function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const styles: Record<BookingStatus, string> = {
    MENUNGGU_BAYAR: "bg-amber-100 text-amber-900 border-amber-200",
    LUNAS: "bg-emerald-100 text-emerald-900 border-emerald-200",
    SELESAI: "bg-forest/10 text-forest border-forest/20",
    DIBATALKAN: "bg-red-100 text-red-900 border-red-200",
    KEDALUWARSA: "bg-stone-200 text-stone-700 border-stone-300",
  };

  return (
    <span
      className={`font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const styles: Record<PaymentStatus, string> = {
    MENUNGGU: "bg-amber-50 text-amber-800 border-amber-200",
    BERHASIL: "bg-emerald-50 text-emerald-800 border-emerald-200",
    DIREFUND: "bg-sky-50 text-sky-900 border-sky-200",
    KEDALUWARSA: "bg-stone-100 text-stone-600 border-stone-300",
  };

  return (
    <span
      className={`font-mono text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

function WithdrawalBadge({ status }: { status: WithdrawalStatus }) {
  const styles: Record<WithdrawalStatus, string> = {
    DIAJUKAN: "bg-amber-100 text-amber-900 border-amber-200",
    DISETUJUI: "bg-emerald-100 text-emerald-900 border-emerald-200",
    DITOLAK: "bg-red-100 text-red-900 border-red-200",
  };

  return (
    <span
      className={`font-mono text-[10px] font-semibold uppercase px-2.5 py-0.5 rounded-full border whitespace-nowrap ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function AdminKeuanganDashboard() {
  const [ringkasan, setRingkasan] = useState<RingkasanKeuangan | null>(null);
  const [invarian, setInvarian] = useState<InvarianStatus | null>(null);
  const [transaksi, setTransaksi] = useState<AdminTransaksiItem[]>([]);
  const [drivers, setDrivers] = useState<AdminDriverOption[]>([]);
  const [withdrawals, setWithdrawals] = useState<AdminWithdrawalItem[]>([]);

  // Filter transaksi
  const [tanggal, setTanggal] = useState("");
  const [driverId, setDriverId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Filter antrean penarikan
  const [wdFilter, setWdFilter] = useState<"SEMUA" | "DIAJUKAN">("SEMUA");

  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (tanggal) params.set("tanggal", tanggal);
      if (driverId) params.set("driverId", driverId);
      if (statusFilter) params.set("status", statusFilter);

      const keuanganUrl = `/api/admin/keuangan${
        params.toString() ? `?${params.toString()}` : ""
      }`;

      const [keuRes, wdRes] = await Promise.all([
        fetch(keuanganUrl, { cache: "no-store" }),
        fetch("/api/admin/withdrawals", { cache: "no-store" }),
      ]);

      const [keuPayload, wdPayload] = await Promise.all([
        keuRes.json(),
        wdRes.json(),
      ]);

      if (!keuRes.ok) {
        setFeedback({
          type: "error",
          text: extractApiError(keuPayload, "Gagal memuat ringkasan keuangan."),
        });
        return;
      }

      if (!wdRes.ok) {
        setFeedback({
          type: "error",
          text: extractApiError(wdPayload, "Gagal memuat antrean penarikan."),
        });
        return;
      }

      setRingkasan(keuPayload.ringkasan);
      setInvarian(keuPayload.invarian);
      setTransaksi(keuPayload.transaksi ?? []);
      setDrivers(keuPayload.drivers ?? []);
      setWithdrawals(wdPayload.withdrawals ?? []);
    } catch {
      setFeedback({
        type: "error",
        text: "Tidak dapat terhubung ke server.",
      });
    } finally {
      setLoading(false);
    }
  }, [tanggal, driverId, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleProcessWithdrawal(
    item: AdminWithdrawalItem,
    decision: "DISETUJUI" | "DITOLAK"
  ) {
    const labelAksi = decision === "DISETUJUI" ? "menyetujui" : "menolak";
    const confirmed = window.confirm(
      `Yakin ingin ${labelAksi} pengajuan penarikan #${item.id} oleh ${
        item.driver.nama
      } sebesar ${formatRupiah(item.jumlah)}?`
    );
    if (!confirmed) return;

    setProcessingId(item.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/withdrawals/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: decision }),
      });
      const payload = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: extractApiError(
            payload,
            "Gagal memproses pengajuan penarikan."
          ),
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `${payload.message} Notifikasi telah dikirim ke ${item.driver.nama}.`,
      });
      await loadAll();
    } catch {
      setFeedback({
        type: "error",
        text: "Kesalahan jaringan saat memproses penarikan.",
      });
    } finally {
      setProcessingId(null);
    }
  }

  const pendingWithdrawalsCount = withdrawals.filter(
    (w) => w.status === "DIAJUKAN"
  ).length;
  const visibleWithdrawals =
    wdFilter === "DIAJUKAN"
      ? withdrawals.filter((w) => w.status === "DIAJUKAN")
      : withdrawals;

  return (
    <div className="space-y-6">
      {/* Badge Rekonsiliasi Ledger */}
      <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-stone-500">
            STATUS INVARIAN LEDGER
          </p>
          <p className="mt-0.5 text-xs text-stone-600 font-mono">
            PLATFORM_KAS = SUPIR_TERTAHAN + SUPIR_TERSEDIA + KOMISI_TERTAHAN +
            KOMISI_PLATFORM
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {invarian && (
            <span
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border font-mono text-xs font-bold ${
                invarian.valid && invarian.selisih === 0
                  ? "bg-emerald-100 text-emerald-900 border-emerald-300"
                  : "bg-red-100 text-red-900 border-red-300"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  invarian.valid && invarian.selisih === 0
                    ? "bg-emerald-600"
                    : "bg-red-600"
                }`}
              />
              {invarian.valid && invarian.selisih === 0
                ? `Rekonsiliasi: selisih ${formatRupiah(0)}`
                : `Rekonsiliasi TIDAK VALID: selisih ${formatRupiah(
                    invarian.selisih
                  )}`}
            </span>
          )}

          <button
            type="button"
            onClick={loadAll}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg bg-cream border border-cream-border hover:border-forest/40 font-mono text-[11px] font-semibold text-forest disabled:opacity-50"
          >
            {loading ? "Memuat..." : "Muat Ulang"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-medium flex items-start justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-mono text-[11px] underline shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 5 Kartu Ringkasan Keuangan */}
      {ringkasan && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
              Transaksi Masuk (Bersih)
            </p>
            <p className="mt-1.5 text-xl font-extrabold text-stone-900">
              {formatRupiah(ringkasan.totalTransaksiMasukBersih)}
            </p>
            <p className="mt-1 font-mono text-[10px] text-stone-500">
              Kotor {formatRupiah(ringkasan.gmvKotor)} • Refund{" "}
              {formatRupiah(ringkasan.totalRefund)}
            </p>
          </div>

          <div className="bg-forest text-cream-card border border-forest rounded-2xl p-4 shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-200/80">
              Dana di Platform
            </p>
            <p className="mt-1.5 text-xl font-extrabold text-white">
              {formatRupiah(ringkasan.danaDiPlatform)}
            </p>
            <p className="mt-1 font-mono text-[10px] text-emerald-100/75">
              Dicairkan: {formatRupiah(ringkasan.totalPenarikanDisetujui)}
            </p>
          </div>

          <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
              Komisi Tertahan
            </p>
            <p className="mt-1.5 text-xl font-extrabold text-amber-800">
              {formatRupiah(ringkasan.komisiTertahan)}
            </p>
            <p className="mt-1 font-mono text-[10px] text-stone-500">
              Trip berstatus LUNAS
            </p>
          </div>

          <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
              Pendapatan Komisi
            </p>
            <p className="mt-1.5 text-xl font-extrabold text-forest">
              {formatRupiah(ringkasan.pendapatanKomisi)}
            </p>
            <p className="mt-1 font-mono text-[10px] text-stone-500">
              {ringkasan.commissionRatePercent}% dari{" "}
              {formatRupiah(ringkasan.totalTransaksiSelesai)} transaksi selesai
            </p>
          </div>

          <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm">
            <p className="font-mono text-[10px] uppercase tracking-wider text-stone-500">
              Kewajiban ke Supir
            </p>
            <p className="mt-1.5 text-xl font-extrabold text-stone-900">
              {formatRupiah(ringkasan.kewajibanKeSupir)}
            </p>
            <p className="mt-1 font-mono text-[10px] text-stone-500">
              Tertahan {formatRupiah(ringkasan.supirTertahan)} • Tersedia{" "}
              {formatRupiah(ringkasan.supirTersedia)}
            </p>
          </div>
        </section>
      )}

      {/* Antrean Penarikan Saldo Supir */}
      <section className="bg-cream-card border border-cream-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-cream-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
              PENCAIRAN DANA MITRA
            </span>
            <h2 className="text-lg font-bold text-stone-900">
              Antrean Penarikan Saldo ({pendingWithdrawalsCount} menunggu)
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            {(["SEMUA", "DIAJUKAN"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setWdFilter(tab)}
                className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-semibold transition-colors ${
                  wdFilter === tab
                    ? "bg-forest text-white"
                    : "bg-cream text-stone-600 border border-cream-border hover:border-forest/40"
                }`}
              >
                {tab === "DIAJUKAN"
                  ? `Menunggu (${pendingWithdrawalsCount})`
                  : `Semua (${withdrawals.length})`}
              </button>
            ))}
          </div>
        </div>

        {visibleWithdrawals.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-500">
            Tidak ada data penarikan pada kategori ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-cream border-b border-cream-border font-mono text-[10px] uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Supir</th>
                  <th className="py-3 px-4">Saldo Tersedia</th>
                  <th className="py-3 px-4">Nominal Tarik</th>
                  <th className="py-3 px-4">Diajukan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-border">
                {visibleWithdrawals.map((wd) => (
                  <tr key={wd.id} className="hover:bg-cream/60">
                    <td className="py-3 px-4 font-mono font-semibold text-stone-700">
                      #{wd.id}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-bold text-stone-900">
                        {wd.driver.nama}
                      </p>
                      <p className="font-mono text-[10px] text-stone-500">
                        {wd.driver.noHp}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-mono text-stone-700">
                      {formatRupiah(wd.saldoTersediaSupir)}
                    </td>
                    <td className="py-3 px-4 font-bold text-forest">
                      {formatRupiah(wd.jumlah)}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-stone-600 whitespace-nowrap">
                      {formatWaktuJadwal(wd.requestedAt)} WIB
                    </td>
                    <td className="py-3 px-4">
                      <WithdrawalBadge status={wd.status} />
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {wd.status === "DIAJUKAN" ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={processingId === wd.id}
                            onClick={() =>
                              handleProcessWithdrawal(wd, "DISETUJUI")
                            }
                            className="px-3 py-1.5 rounded-lg bg-forest hover:bg-forest-dark text-white font-mono text-[10px] font-semibold transition-colors disabled:opacity-50"
                          >
                            Setuju
                          </button>
                          <button
                            type="button"
                            disabled={processingId === wd.id}
                            onClick={() =>
                              handleProcessWithdrawal(wd, "DITOLAK")
                            }
                            className="px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 font-mono text-[10px] font-semibold transition-colors disabled:opacity-50"
                          >
                            Tolak
                          </button>
                        </div>
                      ) : (
                        <span className="font-mono text-[10px] text-stone-400">
                          {wd.processedAt
                            ? `${formatWaktuJadwal(wd.processedAt)} WIB`
                            : "Selesai"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Tabel Transaksi & Filter */}
      <section className="bg-cream-card border border-cream-border rounded-2xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-cream-border space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
                REKAMAN BOOKING & PEMBAYARAN
              </span>
              <h2 className="text-lg font-bold text-stone-900">
                Tabel Transaksi ({transaksi.length})
              </h2>
            </div>

            {(tanggal || driverId || statusFilter) && (
              <button
                type="button"
                onClick={() => {
                  setTanggal("");
                  setDriverId("");
                  setStatusFilter("");
                }}
                className="self-start sm:self-auto px-3 py-1.5 rounded-lg border border-cream-border bg-white hover:bg-cream font-mono text-[10px] font-semibold text-stone-700"
              >
                Reset Filter
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="filter-tanggal"
                className="block font-mono text-[10px] uppercase text-stone-500 mb-1"
              >
                Tanggal Berangkat
              </label>
              <input
                id="filter-tanggal"
                type="date"
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900"
              />
            </div>

            <div>
              <label
                htmlFor="filter-supir"
                className="block font-mono text-[10px] uppercase text-stone-500 mb-1"
              >
                Supir Travel
              </label>
              <select
                id="filter-supir"
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900"
              >
                <option value="">Semua Supir</option>
                {drivers.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.nama} ({d.statusVerifikasi ?? "PENDING"})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filter-status"
                className="block font-mono text-[10px] uppercase text-stone-500 mb-1"
              >
                Status Booking
              </label>
              <select
                id="filter-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900"
              >
                <option value="">Semua Status</option>
                <option value="MENUNGGU_BAYAR">MENUNGGU_BAYAR</option>
                <option value="LUNAS">LUNAS</option>
                <option value="SELESAI">SELESAI</option>
                <option value="DIBATALKAN">DIBATALKAN</option>
                <option value="KEDALUWARSA">KEDALUWARSA</option>
              </select>
            </div>
          </div>
        </div>

        {transaksi.length === 0 ? (
          <div className="p-8 text-center text-xs text-stone-500">
            Tidak ada transaksi yang cocok dengan filter saat ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-cream border-b border-cream-border font-mono text-[10px] uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Jadwal & Rute</th>
                  <th className="py-3 px-4">Mahasiswa</th>
                  <th className="py-3 px-4">Supir</th>
                  <th className="py-3 px-4">Kursi</th>
                  <th className="py-3 px-4">Total Bayar</th>
                  <th className="py-3 px-4">Komisi</th>
                  <th className="py-3 px-4">Bagian Supir</th>
                  <th className="py-3 px-4">Booking</th>
                  <th className="py-3 px-4">Pembayaran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-border">
                {transaksi.map((trx) => (
                  <tr key={trx.id} className="hover:bg-cream/60">
                    <td className="py-3 px-4 font-mono font-semibold text-stone-700">
                      #{trx.id}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-stone-900 whitespace-nowrap">
                        {trx.trip.titikJemput} → {trx.trip.titikTujuan}
                      </p>
                      <p className="font-mono text-[10px] text-stone-500 whitespace-nowrap">
                        {formatWaktuJadwal(trx.trip.waktuBerangkat)} WIB
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-stone-900">
                        {trx.user.nama}
                      </p>
                      <p className="font-mono text-[10px] text-stone-500">
                        {trx.user.nim ?? trx.user.email}
                      </p>
                    </td>
                    <td className="py-3 px-4 font-medium text-stone-800 whitespace-nowrap">
                      {trx.trip.driver.nama}
                    </td>
                    <td className="py-3 px-4 font-mono text-stone-700">
                      {trx.jumlahKursi}
                    </td>
                    <td className="py-3 px-4 font-bold text-stone-900 whitespace-nowrap">
                      {formatRupiah(trx.totalBayar)}
                    </td>
                    <td className="py-3 px-4 font-mono text-amber-800 whitespace-nowrap">
                      {formatRupiah(trx.komisi)}
                    </td>
                    <td className="py-3 px-4 font-bold text-forest whitespace-nowrap">
                      {formatRupiah(trx.bagianSupir)}
                    </td>
                    <td className="py-3 px-4">
                      <BookingStatusBadge status={trx.status} />
                    </td>
                    <td className="py-3 px-4">
                      {trx.payment ? (
                        <PaymentStatusBadge status={trx.payment.status} />
                      ) : (
                        <span className="font-mono text-[10px] text-stone-400">
                          —
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
