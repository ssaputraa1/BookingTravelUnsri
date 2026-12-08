import { AdminKeuanganDashboard } from "@/components/admin/AdminKeuanganDashboard";

export default function AdminKeuanganPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header>
        <span className="font-mono text-[11px] uppercase tracking-widest text-forest font-semibold">
          MANAJEMEN KEUANGAN • LEDGER & PENARIKAN
        </span>
        <h1 className="mt-1 text-2xl lg:text-3xl font-bold tracking-tight text-stone-900">
          Keuangan Platform & Penarikan Supir
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 max-w-3xl">
          Pantau kas platform, komisi tertahan dan pendapatan komisi, kewajiban
          ke supir, status rekonsiliasi ledger, serta proses persetujuan
          penarikan dana supir.
        </p>
      </header>

      <AdminKeuanganDashboard />
    </div>
  );
}
