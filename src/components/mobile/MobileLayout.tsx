"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

export type MobileNavIconKey =
  | "trips"
  | "plus"
  | "search"
  | "bookings"
  | "history"
  | "wallet"
  | "bell"
  | "profile";

export type MobileNavItem = {
  href: string;
  label: string;
  iconKey: MobileNavIconKey;
  exact?: boolean;
  badgeCount?: number;
};

type StatusBadgeInfo = {
  text: string;
  tone: "green" | "amber" | "red" | "neutral";
};

const NOTIFICATION_POLL_INTERVAL_MS = 15_000; // Polling tiap 15 detik

function NavIcon({ iconKey }: { iconKey: MobileNavIconKey }) {
  switch (iconKey) {
    case "trips":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z"
          />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h1M5 17a2 2 0 104 0m-4 0a2 2 0 114 0m6 0a2 2 0 104 0m-4 0a2 2 0 114 0"
          />
        </svg>
      );
    case "plus":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 4v16m8-8H4"
          />
        </svg>
      );
    case "search":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
          />
        </svg>
      );
    case "bookings":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 010 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 010-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375z"
          />
        </svg>
      );
    case "history":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      );
    case "wallet":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3"
          />
        </svg>
      );
    case "bell":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0"
          />
        </svg>
      );
    case "profile":
      return (
        <svg
          className="w-5 h-5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.9}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
          />
        </svg>
      );
  }
}

function getBadgeClasses(tone: StatusBadgeInfo["tone"]): string {
  if (tone === "green") {
    return "bg-emerald-100 text-emerald-900 border-emerald-200";
  }
  if (tone === "amber") {
    return "bg-amber-100 text-amber-900 border-amber-200";
  }
  if (tone === "red") {
    return "bg-red-100 text-red-900 border-red-200";
  }
  return "bg-stone-200/80 text-stone-800 border-stone-300";
}

export function MobileLayout({
  roleLabel,
  userName,
  statusBadge,
  notificationHref,
  navItems,
  children,
}: {
  roleLabel: string;
  userName: string;
  statusBadge?: StatusBadgeInfo;
  notificationHref?: string;
  navItems: MobileNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const pollNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", {
        cache: "no-store",
      });
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // Abaikan gangguan jaringan sementara saat polling latar belakang
    }
  }, []);

  useEffect(() => {
    pollNotifications();

    const intervalId = window.setInterval(
      pollNotifications,
      NOTIFICATION_POLL_INTERVAL_MS
    );

    const handleManualSync = () => {
      pollNotifications();
    };
    window.addEventListener("notifications:updated", handleManualSync);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("notifications:updated", handleManualSync);
    };
  }, [pollNotifications]);

  const formattedBadge = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <div className="min-h-[100dvh] w-full bg-[#ECE7DC] flex justify-center sm:py-5 sm:px-4">
      {/* overflow-clip (bukan overflow-hidden) agar header & navbar bawah tetap sticky terhadap viewport */}
      <div className="w-full max-w-[440px] min-h-[100dvh] sm:min-h-[calc(100dvh-2.5rem)] bg-cream sm:rounded-[30px] sm:border sm:border-[#D9D1C1] sm:shadow-xl flex flex-col relative overflow-clip">
        {/* Header Bingkai HP */}
        <header className="sticky top-0 z-30 bg-forest text-cream-card px-4 sm:px-5 pt-4 pb-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-emerald-200/85">
              {roleLabel} • UNSRI TRAVEL
            </span>

            <div className="flex items-center gap-2">
              {notificationHref && (
                <Link
                  href={notificationHref}
                  aria-label="Notifikasi"
                  className={`relative p-1.5 rounded-lg transition-colors ${
                    pathname === notificationHref
                      ? "bg-white text-forest"
                      : "bg-white/10 hover:bg-white/20 text-emerald-50"
                  }`}
                >
                  <NavIcon iconKey="bell" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-stone-950 font-mono text-[10px] font-bold flex items-center justify-center shadow-sm">
                      {formattedBadge}
                    </span>
                  )}
                </Link>
              )}
            </div>
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-base font-bold text-white truncate">
                {userName}
              </p>
              <p className="text-[11px] text-emerald-100/75">
                Palembang ↔ Kampus Indralaya
              </p>
            </div>
            {statusBadge && (
              <span
                className={`shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full border ${getBadgeClasses(
                  statusBadge.tone
                )}`}
              >
                {statusBadge.text}
              </span>
            )}
          </div>
        </header>

        {/* Konten Utama */}
        <main className="flex-1 min-w-0 px-3 sm:px-4 py-4 pb-6">{children}</main>

        {/* Navigasi Bawah */}
        {navItems.length > 0 && (
          <nav
            aria-label="Navigasi bawah"
            className="sticky bottom-0 z-30 bg-cream-card/95 backdrop-blur border-t border-cream-border px-2 sm:px-2.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
          >
            <div
              className="grid gap-1"
              style={{
                gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
              }}
            >
              {navItems.map((item) => {
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

                const effectiveBadge =
                  item.iconKey === "bell"
                    ? unreadCount
                    : item.badgeCount ?? 0;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex flex-col items-center justify-center py-1.5 px-1.5 rounded-xl transition-colors ${
                      isActive
                        ? "bg-forest text-white shadow-sm"
                        : "text-stone-600 hover:bg-cream hover:text-forest"
                    }`}
                  >
                    <div className="relative">
                      <NavIcon iconKey={item.iconKey} />
                      {effectiveBadge > 0 && (
                        <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-stone-950 font-mono text-[9px] font-bold flex items-center justify-center">
                          {effectiveBadge > 99 ? "99+" : effectiveBadge}
                        </span>
                      )}
                    </div>
                    <span className="mt-1 font-mono text-[10px] font-semibold tracking-wide truncate">
                      {item.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
