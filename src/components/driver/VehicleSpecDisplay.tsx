export type ParsedVehicleSpec = {
  merk: string;
  warna: string;
  platNomor: string;
  jumlahKursi: string;
  isStructured: boolean;
  raw: string;
};

/**
 * Memecah string spesifikasi mobil berpemisah " • " menjadi 4 field terstruktur.
 */
export function parseVehicleSpec(
  raw: string | null | undefined
): ParsedVehicleSpec | null {
  if (!raw || !raw.trim()) return null;

  const parts = raw
    .split("•")
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 4) {
    return {
      merk: parts[0],
      warna: parts[1],
      platNomor: parts[2],
      jumlahKursi: parts[3],
      isStructured: true,
      raw,
    };
  }

  return {
    merk: raw,
    warna: "-",
    platNomor: "-",
    jumlahKursi: "-",
    isStructured: false,
    raw,
  };
}

/**
 * Menampilkan spesifikasi mobil sebagai badge ringkas (tabel) atau grid kartu 2x2 (detail/profil).
 */
export function VehicleSpecDisplay({
  spec,
  compact = false,
}: {
  spec: string | null | undefined;
  compact?: boolean;
}) {
  const parsed = parseVehicleSpec(spec);

  if (!parsed) {
    return (
      <span className="text-xs text-stone-400 italic">
        Belum ada spesifikasi mobil
      </span>
    );
  }

  if (!parsed.isStructured) {
    return <p className="text-xs font-semibold text-stone-900">{parsed.raw}</p>;
  }

  if (compact) {
    return (
      <div className="space-y-1">
        <p className="text-xs font-semibold text-stone-900">{parsed.merk}</p>
        <div className="flex flex-wrap items-center gap-1">
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cream border border-cream-border text-stone-700">
            {parsed.warna}
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-forest/10 text-forest font-semibold">
            {parsed.platNomor}
          </span>
          <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
            {parsed.jumlahKursi}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 text-xs">
      <div className="bg-cream rounded-xl p-2.5">
        <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
          Merk / Tipe Mobil
        </p>
        <p className="mt-0.5 font-semibold text-stone-900">{parsed.merk}</p>
      </div>
      <div className="bg-cream rounded-xl p-2.5">
        <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
          Warna
        </p>
        <p className="mt-0.5 font-semibold text-stone-900">{parsed.warna}</p>
      </div>
      <div className="bg-cream rounded-xl p-2.5">
        <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
          Plat Nomor (BG)
        </p>
        <p className="mt-0.5 font-mono font-semibold text-forest">
          {parsed.platNomor}
        </p>
      </div>
      <div className="bg-cream rounded-xl p-2.5">
        <p className="font-mono text-[9px] uppercase tracking-wider text-stone-500">
          Jumlah Kursi
        </p>
        <p className="mt-0.5 font-mono font-semibold text-stone-900">
          {parsed.jumlahKursi}
        </p>
      </div>
    </div>
  );
}
