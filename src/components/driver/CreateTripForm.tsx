"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { extractApiError } from "@/lib/client-error";

const LOKASI_POPULER = [
  "Kampus Bukit",
  "Simpang Charitas",
  "Km 5",
  "Ampera / Masjid Agung",
  "Plaju / Jakabaring",
  "Kampus Unsri Indralaya",
];

function getDefaultDepartureLocal(): string {
  const d = new Date(Date.now() + 3 * 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function CreateTripForm() {
  const router = useRouter();
  const [titikJemput, setTitikJemput] = useState("Kampus Bukit");
  const [titikTujuan, setTitikTujuan] = useState("Kampus Unsri Indralaya");
  const [waktuBerangkat, setWaktuBerangkat] = useState(
    getDefaultDepartureLocal
  );
  const [tarif, setTarif] = useState("25000");
  const [totalKursi, setTotalKursi] = useState("7");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const parsedDate = new Date(waktuBerangkat);
      if (Number.isNaN(parsedDate.getTime())) {
        setErrorMessage("Waktu berangkat tidak valid.");
        return;
      }

      const response = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titikJemput,
          titikTujuan,
          waktuBerangkat: parsedDate.toISOString(),
          tarif: Number(tarif),
          totalKursi: Number(totalKursi),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(extractApiError(data, "Gagal memposting perjalanan."));
        return;
      }

      router.push(`/driver/trips/${data.trip.id}`);
      router.refresh();
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-cream-card border border-cream-border rounded-2xl p-5 shadow-sm space-y-4"
    >
      <div>
        <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
          FORM POSTING JADWAL
        </span>
        <h1 className="mt-1 text-lg font-bold text-stone-900">
          Posting Perjalanan Baru
        </h1>
        <p className="text-xs text-stone-500">
          Isi detail keberangkatan agar dapat dipesan mahasiswa secara
          real-time.
        </p>
      </div>

      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
          {errorMessage}
        </div>
      )}

      {/* Titik Jemput */}
      <div>
        <label
          htmlFor="titik-jemput"
          className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
        >
          Titik Jemput Awal
        </label>
        <input
          id="titik-jemput"
          type="text"
          required
          value={titikJemput}
          onChange={(e) => setTitikJemput(e.target.value)}
          placeholder="Contoh: Simpang Charitas"
          className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
        />
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {LOKASI_POPULER.map((loc) => (
            <button
              key={`jemput-${loc}`}
              type="button"
              onClick={() => setTitikJemput(loc)}
              className={`font-mono text-[10px] px-2 py-0.5 rounded-lg border transition-colors ${
                titikJemput === loc
                  ? "bg-forest text-white border-forest"
                  : "bg-cream text-stone-600 border-cream-border hover:border-forest/40"
              }`}
            >
              {loc}
            </button>
          ))}
        </div>
      </div>

      {/* Titik Tujuan */}
      <div>
        <label
          htmlFor="titik-tujuan"
          className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
        >
          Titik Tujuan
        </label>
        <input
          id="titik-tujuan"
          type="text"
          required
          value={titikTujuan}
          onChange={(e) => setTitikTujuan(e.target.value)}
          placeholder="Contoh: Kampus Unsri Indralaya"
          className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
        />
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {LOKASI_POPULER.map((loc) => (
            <button
              key={`tujuan-${loc}`}
              type="button"
              onClick={() => setTitikTujuan(loc)}
              className={`font-mono text-[10px] px-2 py-0.5 rounded-lg border transition-colors ${
                titikTujuan === loc
                  ? "bg-forest text-white border-forest"
                  : "bg-cream text-stone-600 border-cream-border hover:border-forest/40"
              }`}
            >
              {loc}
            </button>
          ))}
        </div>
      </div>

      {/* Waktu Berangkat */}
      <div>
        <label
          htmlFor="waktu-berangkat"
          className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
        >
          Waktu Keberangkatan
        </label>
        <input
          id="waktu-berangkat"
          type="datetime-local"
          required
          value={waktuBerangkat}
          onChange={(e) => setWaktuBerangkat(e.target.value)}
          className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
        />
      </div>

      {/* Tarif & Total Kursi */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label
            htmlFor="tarif"
            className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
          >
            Tarif / Kursi (Rp)
          </label>
          <input
            id="tarif"
            type="number"
            min={1000}
            step={1000}
            required
            value={tarif}
            onChange={(e) => setTarif(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
          />
        </div>

        <div>
          <label
            htmlFor="total-kursi"
            className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
          >
            Total Kursi
          </label>
          <input
            id="total-kursi"
            type="number"
            min={1}
            max={20}
            required
            value={totalKursi}
            onChange={(e) => setTotalKursi(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full py-3 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50 shadow-sm"
      >
        {loading ? "Memposting..." : "Terbitkan Perjalanan"}
      </button>
    </form>
  );
}
