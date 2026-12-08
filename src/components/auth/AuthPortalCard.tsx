"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangeEvent, FormEvent, useState } from "react";
import { extractApiError } from "@/lib/client-error";
import { readImageAsCompressedDataUrl } from "@/lib/image-upload";

type CurrentSessionUser = {
  id: number;
  nama: string;
  email: string;
  role: "MAHASISWA" | "SUPIR" | "ADMIN";
  statusVerifikasi: "PENDING" | "DISETUJUI" | "DITOLAK" | null;
} | null;

function getRoleTarget(role: "MAHASISWA" | "SUPIR" | "ADMIN"): {
  href: string;
  label: string;
} {
  if (role === "ADMIN") {
    return { href: "/admin/drivers", label: "Buka Dashboard Admin" };
  }
  if (role === "SUPIR") {
    return { href: "/driver/trips", label: "Buka Aplikasi Supir" };
  }
  return { href: "/student", label: "Buka Pencarian Travel" };
}

export function AuthPortalCard({
  currentUser,
}: {
  currentUser: CurrentSessionUser;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">("login");

  // State login
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // State register
  const [regNama, setRegNama] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regNoHp, setRegNoHp] = useState("");
  const [regRole, setRegRole] = useState<"MAHASISWA" | "SUPIR">("MAHASISWA");
  const [regNim, setRegNim] = useState("");
  const [regFotoKpm, setRegFotoKpm] = useState<string>("");
  const [regFotoKtp, setRegFotoKtp] = useState<string>("");
  const [regMerkMobil, setRegMerkMobil] = useState("");
  const [regWarnaMobil, setRegWarnaMobil] = useState("");
  const [regPlatNomor, setRegPlatNomor] = useState("");
  const [regJumlahKursiMobil, setRegJumlahKursiMobil] = useState("7");
  const [processingImage, setProcessingImage] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleFileSelect(
    event: ChangeEvent<HTMLInputElement>,
    target: "KPM" | "KTP"
  ) {
    const file = event.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setProcessingImage(true);
    try {
      const dataUrl = await readImageAsCompressedDataUrl(file);
      if (target === "KPM") {
        setRegFotoKpm(dataUrl);
      } else {
        setRegFotoKtp(dataUrl);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Gagal memproses foto."
      );
    } finally {
      setProcessingImage(false);
    }
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: loginEmail.trim(),
          password: loginPassword,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(extractApiError(data, "Email atau password salah."));
        return;
      }

      const target = getRoleTarget(data.user.role);
      router.push(target.href);
      router.refresh();
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server. Pastikan koneksi dan layanan aktif."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    if (regRole === "MAHASISWA" && !regFotoKpm) {
      setErrorMessage("Silakan unggah foto KPM terlebih dahulu.");
      return;
    }

    let combinedSpesifikasiMobil: string | undefined = undefined;
    if (regRole === "SUPIR") {
      if (!regFotoKtp) {
        setErrorMessage("Silakan unggah foto KTP terlebih dahulu.");
        return;
      }
      if (
        regMerkMobil.trim().length < 2 ||
        regWarnaMobil.trim().length < 2 ||
        regPlatNomor.trim().length < 4 ||
        Number(regJumlahKursiMobil) < 1
      ) {
        setErrorMessage(
          "Lengkapi merk mobil, warna, plat nomor (BG), dan jumlah kursi."
        );
        return;
      }
      combinedSpesifikasiMobil = `${regMerkMobil.trim()} • ${regWarnaMobil.trim()} • ${regPlatNomor
        .trim()
        .toUpperCase()} • ${Number(regJumlahKursiMobil)} Kursi`;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nama: regNama.trim(),
          email: regEmail.trim(),
          password: regPassword,
          noHp: regNoHp.trim(),
          role: regRole,
          nim: regRole === "MAHASISWA" ? regNim.trim() : undefined,
          fotoKpm: regRole === "MAHASISWA" ? regFotoKpm : undefined,
          fotoKtp: regRole === "SUPIR" ? regFotoKtp : undefined,
          spesifikasiMobil: combinedSpesifikasiMobil,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(extractApiError(data, "Gagal mendaftarkan akun baru."));
        return;
      }

      const target = getRoleTarget(data.user.role);
      router.push(target.href);
      router.refresh();
    } catch {
      setErrorMessage(
        "Tidak dapat terhubung ke server saat memproses pendaftaran."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-3rem)] w-full bg-[#ECE7DC] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-[440px] bg-cream rounded-[28px] border border-[#D9D1C1] shadow-xl overflow-hidden">
        {/* Header Brand */}
        <div className="bg-forest text-cream-card px-6 py-6">
          <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-200/90">
            UNIVERSITAS SRIWIJAYA • TRANSPORTASI KAMPUS
          </span>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white">
            Booking Travel Unsri
          </h1>
          <p className="mt-1 text-xs text-emerald-100/80 leading-relaxed">
            Penghubung Real-time Mahasiswa & Supir Travel terverifikasi untuk
            rute Palembang ↔ Kampus Indralaya.
          </p>
        </div>

        <div className="p-6 space-y-5">
          {currentUser ? (
            <div className="bg-cream-card border border-cream-border rounded-2xl p-5 space-y-4 shadow-sm">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
                  SESI LOGIN AKTIF
                </span>
                <p className="mt-1 text-base font-bold text-stone-900">
                  {currentUser.nama}
                </p>
                <p className="text-xs text-stone-600">{currentUser.email}</p>
                <div className="mt-2 flex items-center gap-2">
                  <span className="font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-forest/10 text-forest">
                    {currentUser.role}
                  </span>
                  {currentUser.statusVerifikasi && (
                    <span className="font-mono text-[10px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      {currentUser.statusVerifikasi}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Link
                  href={getRoleTarget(currentUser.role).href}
                  className="block w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-xs font-semibold text-center transition-colors"
                >
                  {getRoleTarget(currentUser.role).label} →
                </Link>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleLogout}
                  className="w-full py-2 px-4 rounded-xl border border-cream-border bg-white hover:bg-cream text-stone-700 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {loading ? "Mengeluarkan..." : "Keluar / Ganti Akun"}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Tab Masuk / Daftar */}
              <div className="grid grid-cols-2 gap-1.5 bg-cream-card p-1.5 rounded-xl border border-cream-border">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setTab("login");
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${tab === "login"
                      ? "bg-forest text-white shadow-sm"
                      : "text-stone-600 hover:text-stone-900"
                    }`}
                >
                  Masuk Akun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setTab("register");
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold transition-colors ${tab === "register"
                      ? "bg-forest text-white shadow-sm"
                      : "text-stone-600 hover:text-stone-900"
                    }`}
                >
                  Daftar Baru
                </button>
              </div>

              {errorMessage && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  {errorMessage}
                </div>
              )}

              {tab === "login" ? (
                <form
                  onSubmit={handleLogin}
                  className="bg-cream-card border border-cream-border rounded-2xl p-5 space-y-3.5 shadow-sm"
                >
                  <div>
                    <label
                      htmlFor="portal-login-email"
                      className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
                    >
                      Email
                    </label>
                    <input
                      id="portal-login-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nama@student.unsri.ac.id"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="portal-login-password"
                      className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
                    >
                      Password
                    </label>
                    <input
                      id="portal-login-password"
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-cream-border bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-forest/30 focus:border-forest"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50"
                  >
                    {loading ? "Memverifikasi..." : "Masuk"}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleRegister}
                  className="bg-cream-card border border-cream-border rounded-2xl p-5 space-y-3 shadow-sm"
                >
                  <div>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1.5">
                      Daftar Sebagai
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(["MAHASISWA", "SUPIR"] as const).map((roleOption) => (
                        <button
                          key={roleOption}
                          type="button"
                          onClick={() => {
                            setErrorMessage(null);
                            setRegRole(roleOption);
                          }}
                          className={`py-2 rounded-xl font-mono text-xs font-semibold border transition-colors ${regRole === roleOption
                              ? "bg-forest text-white border-forest"
                              : "bg-white text-stone-700 border-cream-border"
                            }`}
                        >
                          {roleOption}
                        </button>
                      ))}
                    </div>
                    {regRole === "SUPIR" && (
                      <p className="mt-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                        Akun supir wajib melampirkan{" "}
                        <strong>Foto KTP & Spesifikasi Mobil</strong> untuk
                        diverifikasi Admin (status awal{" "}
                        <span className="font-mono font-semibold">PENDING</span>
                        ).
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      type="text"
                      required
                      value={regNama}
                      onChange={(e) => setRegNama(e.target.value)}
                      placeholder="Nama lengkap Anda"
                      className="w-full px-3.5 py-2 rounded-xl border border-cream-border bg-white text-sm"
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="email@unsri.ac.id"
                      className="w-full px-3.5 py-2 rounded-xl border border-cream-border bg-white text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1">
                        Nomor HP
                      </label>
                      <input
                        type="tel"
                        required
                        value={regNoHp}
                        onChange={(e) => setRegNoHp(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1">
                        Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Min. 6 karakter"
                        className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-sm"
                      />
                    </div>
                  </div>

                  {regRole === "MAHASISWA" ? (
                    <>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1">
                          NIM (Opsional)
                        </label>
                        <input
                          type="text"
                          value={regNim}
                          onChange={(e) => setRegNim(e.target.value)}
                          placeholder="09031282xxxxxx"
                          className="w-full px-3.5 py-2 rounded-xl border border-cream-border bg-white text-sm"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="reg-foto-kpm"
                          className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
                        >
                          Foto KPM (Wajib)
                        </label>
                        <input
                          id="reg-foto-kpm"
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileSelect(e, "KPM")}
                          className="w-full text-xs text-stone-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:font-semibold file:bg-forest file:text-white hover:file:bg-forest-dark"
                        />
                        {regFotoKpm && (
                          <div className="mt-2 rounded-xl overflow-hidden border border-cream-border bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={regFotoKpm}
                              alt="Preview KPM"
                              className="w-full max-h-36 object-contain bg-stone-50"
                            />
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="space-y-2.5 pt-1">
                        <span className="block font-mono text-[10px] uppercase tracking-wider text-forest font-semibold">
                          Spesifikasi Mobil (Wajib)
                        </span>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor="reg-merk-mobil"
                              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
                            >
                              Merk & Tipe
                            </label>
                            <input
                              id="reg-merk-mobil"
                              type="text"
                              required
                              value={regMerkMobil}
                              onChange={(e) => setRegMerkMobil(e.target.value)}
                              placeholder="Toyota Avanza"
                              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="reg-warna-mobil"
                              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
                            >
                              Warna
                            </label>
                            <input
                              id="reg-warna-mobil"
                              type="text"
                              required
                              value={regWarnaMobil}
                              onChange={(e) => setRegWarnaMobil(e.target.value)}
                              placeholder="Putih"
                              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="reg-plat-nomor"
                              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
                            >
                              Plat Nomor (BG)
                            </label>
                            <input
                              id="reg-plat-nomor"
                              type="text"
                              required
                              value={regPlatNomor}
                              onChange={(e) => setRegPlatNomor(e.target.value)}
                              placeholder="BG 1234 AB"
                              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white font-mono text-xs uppercase"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="reg-jumlah-kursi"
                              className="block font-mono text-[9px] uppercase tracking-wider text-stone-500 mb-1"
                            >
                              Jumlah Kursi
                            </label>
                            <input
                              id="reg-jumlah-kursi"
                              type="number"
                              min={1}
                              max={20}
                              required
                              value={regJumlahKursiMobil}
                              onChange={(e) =>
                                setRegJumlahKursiMobil(e.target.value)
                              }
                              className="w-full px-3 py-2 rounded-xl border border-cream-border bg-white font-mono text-xs"
                            />
                          </div>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="reg-foto-ktp"
                          className="block font-mono text-[10px] uppercase tracking-wider text-stone-600 mb-1"
                        >
                          Foto KTP (Wajib)
                        </label>
                        <input
                          id="reg-foto-ktp"
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileSelect(e, "KTP")}
                          className="w-full text-xs text-stone-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:font-semibold file:bg-forest file:text-white hover:file:bg-forest-dark"
                        />
                        {regFotoKtp && (
                          <div className="mt-2 rounded-xl overflow-hidden border border-cream-border bg-white">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={regFotoKtp}
                              alt="Preview KTP"
                              className="w-full max-h-36 object-contain bg-stone-50"
                            />
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <button
                    type="submit"
                    disabled={loading || processingImage}
                    className="w-full py-2.5 px-4 rounded-xl bg-forest hover:bg-forest-dark text-white text-sm font-semibold transition-colors disabled:opacity-50"
                  >
                    {processingImage
                      ? "Memproses Foto..."
                      : loading
                        ? "Mendaftarkan..."
                        : "Daftar & Masuk"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
