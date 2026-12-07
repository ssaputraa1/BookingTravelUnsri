"use client";

import { useCallback, useEffect, useState } from "react";
import { extractApiError } from "@/lib/client-error";

type StatusVerifikasi = "PENDING" | "DISETUJUI" | "DITOLAK";
type FilterStatus = StatusVerifikasi | "SEMUA";

type DriverRow = {
  id: number;
  nama: string;
  email: string;
  noHp: string;
  role: "SUPIR";
  fotoKtp: string | null;
  spesifikasiMobil: string | null;
  statusVerifikasi: StatusVerifikasi | null;
  createdAt: string;
};

const FILTER_OPTIONS: Array<{ value: FilterStatus; label: string }> = [
  { value: "PENDING", label: "Menunggu (PENDING)" },
  { value: "DISETUJUI", label: "Disetujui" },
  { value: "DITOLAK", label: "Ditolak" },
  { value: "SEMUA", label: "Semua Supir" },
];

function formatTanggal(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

function StatusBadge({ status }: { status: StatusVerifikasi | null }) {
  if (status === "DISETUJUI") {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
        DISETUJUI
      </span>
    );
  }

  if (status === "DITOLAK") {
    return (
      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-900 border border-red-200">
        <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
        DITOLAK
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-200">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
      PENDING
    </span>
  );
}

export function DriverVerificationTable() {
  const [filterStatus, setFilterStatus] = useState<FilterStatus>("PENDING");
  const [drivers, setDrivers] = useState<DriverRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [processingId, setProcessingId] = useState<number | null>(null);
  const [inspectedDriver, setInspectedDriver] = useState<DriverRow | null>(
    null
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const fetchDrivers = useCallback(async (activeFilter: FilterStatus) => {
    setLoading(true);
    try {
      const url =
        activeFilter === "SEMUA"
          ? "/api/admin/drivers"
          : `/api/admin/drivers?status=${encodeURIComponent(activeFilter)}`;

      const response = await fetch(url, { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: extractApiError(data, "Gagal memuat daftar supir."),
        });
        return;
      }

      setDrivers(data.drivers ?? []);
    } catch {
      setFeedback({
        type: "error",
        text: "Tidak dapat terhubung ke server untuk memuat daftar supir.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDrivers(filterStatus);
  }, [fetchDrivers, filterStatus]);

  async function handleVerify(
    driver: DriverRow,
    keputusan: "DISETUJUI" | "DITOLAK"
  ) {
    setProcessingId(driver.id);
    setFeedback(null);

    try {
      const response = await fetch(`/api/admin/drivers/${driver.id}/verify`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ statusVerifikasi: keputusan }),
      });

      const data = await response.json();

      if (!response.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Gagal memperbarui status verifikasi supir.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `${data.message} Notifikasi telah dikirim ke akun supir.`,
      });
      setInspectedDriver(null);
      await fetchDrivers(filterStatus);
    } catch {
      setFeedback({
        type: "error",
        text: "Terjadi kesalahan jaringan saat memproses verifikasi.",
      });
    } finally {
      setProcessingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Bar Filter Status & Tombol Segarkan */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-cream-card border border-cream-border rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-500 mr-1">
            Filter Status:
          </span>
          {FILTER_OPTIONS.map((option) => {
            const active = filterStatus === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  setFeedback(null);
                  setFilterStatus(option.value);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  active
                    ? "bg-forest text-white shadow-sm"
                    : "bg-cream hover:bg-stone-200/70 text-stone-700 border border-cream-border"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => fetchDrivers(filterStatus)}
          disabled={loading}
          className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl border border-cream-border bg-white hover:bg-cream text-xs font-semibold text-stone-700 transition-colors disabled:opacity-50"
        >
          {loading ? "Memuat..." : "Muat Ulang"}
        </button>
      </div>

      {/* Pesan Umpan Balik */}
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="font-mono text-[11px] underline opacity-75 hover:opacity-100 shrink-0"
          >
            Tutup
          </button>
        </div>
      )}

      {/* Tabel Data Supir */}
      <div className="bg-cream-card border border-cream-border rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-cream-border flex items-center justify-between bg-white/60">
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-600">
            Daftar Mitra Supir ({drivers.length} data)
          </span>
          <span className="font-mono text-[11px] text-stone-500">
            Filter aktif: {filterStatus}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-cream-border bg-cream/60 font-mono text-[11px] uppercase tracking-wider text-stone-600">
                <th className="py-3.5 px-5">ID</th>
                <th className="py-3.5 px-5">Nama & Kontak</th>
                <th className="py-3.5 px-5">Spesifikasi Mobil</th>
                <th className="py-3.5 px-5">Terdaftar</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5 text-right">Aksi Verifikasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-border text-sm">
              {loading ? (
                Array.from({ length: 3 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="h-3 w-8 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3.5 w-36 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3 w-44 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3 w-28 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-5 w-20 rounded-full bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-end gap-2">
                        <div className="h-7 w-20 rounded-lg bg-stone-200" />
                        <div className="h-7 w-16 rounded-lg bg-stone-200" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : drivers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-12 px-5 text-center text-stone-500 text-sm space-y-2"
                  >
                    <p className="font-semibold text-stone-700">
                      Tidak ada antrean supir dengan status{" "}
                      <span className="font-mono text-xs">{filterStatus}</span>
                    </p>
                    {filterStatus !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setFilterStatus("SEMUA")}
                        className="inline-block mt-1 px-3 py-1.5 rounded-lg bg-cream border border-cream-border hover:border-forest/40 text-xs font-semibold text-forest"
                      >
                        Lihat Semua Supir
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                drivers.map((driver) => {
                  const isProcessing = processingId === driver.id;
                  const alreadyApproved =
                    driver.statusVerifikasi === "DISETUJUI";
                  const alreadyRejected =
                    driver.statusVerifikasi === "DITOLAK";

                  return (
                    <tr
                      key={driver.id}
                      className="hover:bg-cream/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono text-xs text-stone-500">
                        #{driver.id}
                      </td>
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-stone-900">
                          {driver.nama}
                        </p>
                        <p className="text-xs text-stone-600">{driver.email}</p>
                        <p className="font-mono text-[11px] text-stone-500">
                          {driver.noHp}
                        </p>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-stone-700 max-w-xs">
                        {driver.spesifikasiMobil || (
                          <span className="text-stone-400 italic">
                            Belum diisi
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-xs text-stone-600 whitespace-nowrap">
                        {formatTanggal(driver.createdAt)}
                      </td>
                      <td className="py-3.5 px-5">
                        <StatusBadge status={driver.statusVerifikasi} />
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setInspectedDriver(driver)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cream hover:bg-stone-200 text-stone-800 border border-cream-border transition-colors"
                          >
                            Cek Data
                          </button>
                          <button
                            type="button"
                            disabled={isProcessing || alreadyApproved}
                            onClick={() => handleVerify(driver, "DISETUJUI")}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-forest hover:bg-forest-dark text-white transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            {isProcessing ? "..." : "Setuju"}
                          </button>
                          <button
                            type="button"
                            disabled={isProcessing || alreadyRejected}
                            onClick={() => handleVerify(driver, "DITOLAK")}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-red-200 transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            {isProcessing ? "..." : "Tolak"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Inspeksi Data & KTP Supir */}
      {inspectedDriver && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-cream-card border border-cream-border rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-forest text-white flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-200">
                  DETAIL VERIFIKASI SUPIR #{inspectedDriver.id}
                </span>
                <h2 className="text-lg font-bold">{inspectedDriver.nama}</h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedDriver(null)}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 font-mono text-xs"
              >
                Tutup
              </button>
            </div>

            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="bg-cream rounded-xl p-3">
                  <p className="font-mono text-[9px] uppercase text-stone-500">
                    Email
                  </p>
                  <p className="mt-0.5 font-semibold text-stone-900 break-all">
                    {inspectedDriver.email}
                  </p>
                </div>
                <div className="bg-cream rounded-xl p-3">
                  <p className="font-mono text-[9px] uppercase text-stone-500">
                    No. HP / WA
                  </p>
                  <p className="mt-0.5 font-mono font-semibold text-stone-900">
                    {inspectedDriver.noHp}
                  </p>
                </div>
              </div>

              <div className="bg-cream rounded-xl p-3 text-xs">
                <p className="font-mono text-[9px] uppercase text-stone-500">
                  Spesifikasi Mobil
                </p>
                <p className="mt-0.5 font-semibold text-stone-900">
                  {inspectedDriver.spesifikasiMobil ||
                    "Belum ada data spesifikasi mobil."}
                </p>
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-600">
                  Foto KTP Supir
                </p>
                {inspectedDriver.fotoKtp ? (
                  <div className="rounded-xl overflow-hidden border border-cream-border bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={inspectedDriver.fotoKtp}
                      alt={`KTP ${inspectedDriver.nama}`}
                      className="w-full max-h-72 object-contain bg-stone-50"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-cream-border bg-cream p-6 text-center text-xs text-stone-500">
                    Foto KTP belum diunggah oleh supir.
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-cream border-t border-cream-border flex items-center justify-between gap-2">
              <StatusBadge status={inspectedDriver.statusVerifikasi} />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    processingId === inspectedDriver.id ||
                    inspectedDriver.statusVerifikasi === "DITOLAK"
                  }
                  onClick={() => handleVerify(inspectedDriver, "DITOLAK")}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-white hover:bg-red-50 text-red-700 border border-red-200 transition-colors disabled:opacity-40"
                >
                  Tolak
                </button>
                <button
                  type="button"
                  disabled={
                    processingId === inspectedDriver.id ||
                    inspectedDriver.statusVerifikasi === "DISETUJUI"
                  }
                  onClick={() => handleVerify(inspectedDriver, "DISETUJUI")}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-forest hover:bg-forest-dark text-white transition-colors disabled:opacity-40"
                >
                  Setujui Supir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
