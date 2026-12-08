import { StatusVerifikasi } from "@prisma/client";

export function DriverVerificationNotice({
  status,
}: {
  status: StatusVerifikasi | null;
}) {
  if (status === StatusVerifikasi.DITOLAK) {
    return (
      <div className="bg-cream-card border border-red-200 rounded-2xl p-5 shadow-sm space-y-2.5">
        <span className="inline-block font-mono text-[10px] font-semibold uppercase tracking-widest px-2.5 py-1 rounded-full bg-red-100 text-red-900">
          STATUS VERIFIKASI • DITOLAK
        </span>
        <h2 className="text-lg font-bold text-stone-900">
          Verifikasi Akun Supir Ditolak
        </h2>
        <p className="text-xs text-stone-600 leading-relaxed">
          Maaf, pengajuan verifikasi akun supir Anda ditolak oleh Admin. Anda
          belum diizinkan memposting perjalanan pada sistem Unsri Travel.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-cream-card border border-amber-200 rounded-2xl p-5 shadow-sm space-y-3">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-amber-900">
          STATUS VERIFIKASI • PENDING
        </span>
      </div>
      <h2 className="text-lg font-bold text-stone-900">
        Menunggu Verifikasi Admin
      </h2>
      <p className="text-xs text-stone-600 leading-relaxed">
        Akun supir Anda saat ini sedang <strong>menunggu verifikasi</strong>{" "}
        dari Admin. Fitur memposting perjalanan baru akan otomatis terbuka
        setelah akun Anda berstatus{" "}
        <span className="font-mono text-[11px] font-semibold text-forest">
          TERVERIFIKASI
        </span>
        .
      </p>
    </div>
  );
}
