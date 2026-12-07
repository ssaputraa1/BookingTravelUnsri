import { DriverVerificationTable } from "@/components/admin/DriverVerificationTable";

export default function AdminDriversVerificationPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header>
        <span className="font-mono text-[11px] uppercase tracking-widest text-forest font-semibold">
          MANAJEMEN MITRA • VERIFIKASI AKUN
        </span>
        <h1 className="mt-1 text-2xl lg:text-3xl font-bold tracking-tight text-stone-900">
          Verifikasi Supir
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 max-w-2xl">
          Kelola status persetujuan akun supir travel Palembang – Kampus
          Indralaya. Hanya supir berstatus{" "}
          <span className="font-mono text-xs font-semibold text-forest">
            DISETUJUI
          </span>{" "}
          yang dapat memposting perjalanan.
        </p>
      </header>

      <DriverVerificationTable />
    </div>
  );
}
