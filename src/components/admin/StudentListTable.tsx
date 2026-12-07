"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { extractApiError } from "@/lib/client-error";

type StudentRow = {
  id: number;
  nama: string;
  email: string;
  noHp: string;
  nim: string | null;
  fotoKpm: string | null;
  createdAt: string;
  totalBookings: number;
  activeBookings: number;
};

function formatTanggal(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export function StudentListTable() {
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [inspectedStudent, setInspectedStudent] = useState<StudentRow | null>(
    null
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchStudents = useCallback(async (query: string) => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const url = query
        ? `/api/admin/students?search=${encodeURIComponent(query)}`
        : "/api/admin/students";

      const response = await fetch(url, { cache: "no-store" });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(
          extractApiError(data, "Gagal memuat daftar mahasiswa.")
        );
        return;
      }

      setStudents(data.students ?? []);
    } catch {
      setErrorMessage("Tidak dapat terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStudents(appliedSearch);
  }, [fetchStudents, appliedSearch]);

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAppliedSearch(searchInput.trim());
  }

  function handleResetSearch() {
    setSearchInput("");
    setAppliedSearch("");
  }

  return (
    <div className="space-y-5">
      {/* Bar Pencarian */}
      <form
        onSubmit={handleSearchSubmit}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-cream-card border border-cream-border rounded-2xl p-4"
      >
        <div className="flex-1 flex items-center gap-2">
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Cari nama mahasiswa, email, atau NIM..."
            className="flex-1 px-3.5 py-2 rounded-xl border border-cream-border bg-white text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/25 focus:border-forest"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-colors disabled:opacity-50"
          >
            Cari
          </button>
          {appliedSearch && (
            <button
              type="button"
              onClick={handleResetSearch}
              className="px-3 py-2 rounded-xl border border-cream-border bg-white hover:bg-cream text-xs font-semibold text-stone-700"
            >
              Reset
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => fetchStudents(appliedSearch)}
          disabled={loading}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-cream-border bg-white hover:bg-cream text-xs font-semibold text-stone-700 transition-colors disabled:opacity-50"
        >
          {loading ? "Memuat..." : "Muat Ulang"}
        </button>
      </form>

      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => fetchStudents(appliedSearch)}
            className="font-mono text-[11px] underline shrink-0"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Tabel Mahasiswa */}
      <div className="bg-cream-card border border-cream-border rounded-2xl overflow-hidden shadow-sm">
        <div className="px-5 py-3.5 border-b border-cream-border flex items-center justify-between bg-white/60">
          <span className="font-mono text-[11px] uppercase tracking-wider text-stone-600">
            Daftar Mahasiswa / Penumpang ({students.length} data)
          </span>
          {appliedSearch && (
            <span className="font-mono text-[11px] text-forest font-semibold">
              Pencarian: &quot;{appliedSearch}&quot;
            </span>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-cream-border bg-cream/60 font-mono text-[11px] uppercase tracking-wider text-stone-600">
                <th className="py-3.5 px-5">ID</th>
                <th className="py-3.5 px-5">Nama & Email</th>
                <th className="py-3.5 px-5">NIM</th>
                <th className="py-3.5 px-5">No. HP</th>
                <th className="py-3.5 px-5">Booking</th>
                <th className="py-3.5 px-5">Terdaftar</th>
                <th className="py-3.5 px-5 text-right">Dokumen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-border text-sm">
              {loading ? (
                Array.from({ length: 4 }).map((_, idx) => (
                  <tr key={`mhs-skel-${idx}`} className="animate-pulse">
                    <td className="py-4 px-5">
                      <div className="h-3 w-8 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3.5 w-36 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3 w-28 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3 w-24 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-5 w-20 rounded-full bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="h-3 w-24 rounded bg-stone-200" />
                    </td>
                    <td className="py-4 px-5">
                      <div className="flex justify-end">
                        <div className="h-7 w-20 rounded-lg bg-stone-200" />
                      </div>
                    </td>
                  </tr>
                ))
              ) : students.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 px-5 text-center text-stone-500 text-sm space-y-2"
                  >
                    <p className="font-semibold text-stone-700">
                      Tidak ada data mahasiswa yang ditemukan
                    </p>
                    {appliedSearch && (
                      <button
                        type="button"
                        onClick={handleResetSearch}
                        className="inline-block mt-1 px-3 py-1.5 rounded-lg bg-cream border border-cream-border hover:border-forest/40 text-xs font-semibold text-forest"
                      >
                        Tampilkan Semua Mahasiswa
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                students.map((student) => (
                  <tr
                    key={student.id}
                    className="hover:bg-cream/40 transition-colors"
                  >
                    <td className="py-3.5 px-5 font-mono text-xs text-stone-500">
                      #{student.id}
                    </td>
                    <td className="py-3.5 px-5">
                      <p className="font-semibold text-stone-900">
                        {student.nama}
                      </p>
                      <p className="text-xs text-stone-600">{student.email}</p>
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-stone-700">
                      {student.nim || "-"}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs text-stone-700">
                      {student.noHp}
                    </td>
                    <td className="py-3.5 px-5">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-200 font-semibold">
                        {student.activeBookings} aktif
                      </span>
                      <span className="ml-1.5 font-mono text-[10px] text-stone-500">
                        ({student.totalBookings} total)
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-xs text-stone-600 whitespace-nowrap">
                      {formatTanggal(student.createdAt)}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setInspectedStudent(student)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cream hover:bg-stone-200 text-stone-800 border border-cream-border transition-colors"
                      >
                        Cek KPM
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Detail & Foto KPM Mahasiswa */}
      {inspectedStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-cream-card border border-cream-border rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-forest text-white flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-200">
                  DETAIL MAHASISWA #{inspectedStudent.id}
                </span>
                <h2 className="text-lg font-bold">{inspectedStudent.nama}</h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectedStudent(null)}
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
                    {inspectedStudent.email}
                  </p>
                </div>
                <div className="bg-cream rounded-xl p-3">
                  <p className="font-mono text-[9px] uppercase text-stone-500">
                    NIM
                  </p>
                  <p className="mt-0.5 font-mono font-semibold text-stone-900">
                    {inspectedStudent.nim || "-"}
                  </p>
                </div>
                <div className="bg-cream rounded-xl p-3">
                  <p className="font-mono text-[9px] uppercase text-stone-500">
                    No. HP / WA
                  </p>
                  <p className="mt-0.5 font-mono font-semibold text-stone-900">
                    {inspectedStudent.noHp}
                  </p>
                </div>
                <div className="bg-cream rounded-xl p-3">
                  <p className="font-mono text-[9px] uppercase text-stone-500">
                    Riwayat Booking
                  </p>
                  <p className="mt-0.5 font-semibold text-stone-900">
                    {inspectedStudent.activeBookings} aktif /{" "}
                    {inspectedStudent.totalBookings} total
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <p className="font-mono text-[10px] uppercase tracking-wider text-stone-600">
                  Foto KPM Mahasiswa
                </p>
                {inspectedStudent.fotoKpm ? (
                  <div className="rounded-xl overflow-hidden border border-cream-border bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={inspectedStudent.fotoKpm}
                      alt={`KPM ${inspectedStudent.nama}`}
                      className="w-full max-h-72 object-contain bg-stone-50"
                    />
                  </div>
                ) : (
                  <div className="rounded-xl border border-cream-border bg-cream p-6 text-center text-xs text-stone-500">
                    Foto KPM belum diunggah oleh mahasiswa.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
