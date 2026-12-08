"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type AdminUserInfo = {
  id: number;
  nama: string;
  email: string;
  role: string;
};

export function AdminLayout({
  user,
  children,
}: {
  user: AdminUserInfo;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const navItems = [
    {
      href: "/admin/drivers",
      label: "Verifikasi Supir",
      code: "SUPIR",
    },
    {
      href: "/admin/students",
      label: "Daftar Mahasiswa",
      code: "MHS",
    },
    {
      href: "/admin/keuangan",
      label: "Keuangan & Saldo",
      code: "KAS",
    },
    {
      href: "/admin/profile",
      label: "Profil Saya",
      code: "PROFIL",
    },
  ];

  return (
    <div className="min-h-screen w-full bg-cream text-stone-900 flex flex-col md:flex-row">
      {/* Sidebar Desktop */}
      <aside className="w-full md:w-64 lg:w-72 bg-forest text-cream-card flex flex-col justify-between shrink-0 border-b md:border-b-0 md:border-r border-forest-dark">
        <div>
          <div className="p-6 border-b border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] uppercase tracking-widest text-emerald-200/80">
                UNSRI TRAVEL
              </span>
              <span className="font-mono text-[10px] uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-emerald-100">
                ADMIN
              </span>
            </div>
            <h1 className="mt-2 text-lg font-bold tracking-tight text-white">
              Panel Pengelola
            </h1>
            <p className="mt-0.5 text-xs text-emerald-100/70">
              Rute Palembang – Indralaya
            </p>
          </div>

          <nav className="p-4 space-y-1">
            <p className="px-3 pb-2 font-mono text-[10px] uppercase tracking-widest text-emerald-200/60">
              Menu Navigasi
            </p>
            {navItems.map((item) => {
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white text-forest font-semibold shadow-sm"
                      : "text-emerald-50/85 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <svg
                      className="w-4 h-4 shrink-0"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                      />
                    </svg>
                    <span>{item.label}</span>
                  </span>
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      isActive
                        ? "bg-forest/10 text-forest"
                        : "bg-white/10 text-emerald-100"
                    }`}
                  >
                    {item.code}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Info Admin */}
        <div className="p-4 border-t border-white/10 bg-forest-dark/50">
          <Link
            href="/admin/profile"
            className="block px-2 py-1.5 rounded-lg hover:bg-white/10 transition-colors"
          >
            <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-200/70">
              Masuk Sebagai
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white truncate">
              {user.nama}
            </p>
            <p className="text-xs text-emerald-100/70 truncate">{user.email}</p>
          </Link>
        </div>
      </aside>

      {/* Konten Utama Full-Width */}
      <main className="flex-1 min-w-0 p-6 lg:p-10">{children}</main>
    </div>
  );
}
