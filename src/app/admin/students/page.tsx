import { StudentListTable } from "@/components/admin/StudentListTable";

export default function AdminStudentsPage() {
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <header>
        <span className="font-mono text-[11px] uppercase tracking-widest text-forest font-semibold">
          MANAJEMEN PENUMPANG • DATA MAHASISWA
        </span>
        <h1 className="mt-1 text-2xl lg:text-3xl font-bold tracking-tight text-stone-900">
          Daftar Mahasiswa / Penumpang
        </h1>
        <p className="mt-1.5 text-sm text-stone-600 max-w-2xl">
          Pantau data akun mahasiswa Unsri yang terdaftar, ringkasan riwayat
          booking, dan periksa dokumen Foto KPM.
        </p>
      </header>

      <StudentListTable />
    </div>
  );
}
