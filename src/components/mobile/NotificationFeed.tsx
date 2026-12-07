"use client";

import { useCallback, useEffect, useState } from "react";

type NotificationItem = {
  id: number;
  userId: number;
  pesan: string;
  sudahDibaca: boolean;
  createdAt: string;
};

function formatWaktuNotifikasi(iso: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function NotificationFeed() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [readingId, setReadingId] = useState<number | "ALL" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadNotifications = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await fetch("/api/notifications", {
        cache: "no-store",
      });
      const data = await response.json();

      if (!response.ok) {
        setErrorMessage(data.error || "Gagal memuat notifikasi.");
        return;
      }

      setNotifications(data.notifications ?? []);
      setUnreadCount(data.unreadCount ?? 0);
      setErrorMessage(null);
    } catch {
      if (!silent) {
        setErrorMessage("Tidak dapat terhubung ke server.");
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications(false);

    const intervalId = window.setInterval(() => {
      loadNotifications(true);
    }, 15_000);

    return () => window.clearInterval(intervalId);
  }, [loadNotifications]);

  async function handleMarkRead(id: number) {
    setReadingId(id);
    try {
      const response = await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
      });
      if (!response.ok) {
        const data = await response.json();
        setErrorMessage(data.error || "Gagal memperbarui status baca.");
        return;
      }

      setNotifications((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, sudahDibaca: true } : item
        )
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      window.dispatchEvent(new Event("notifications:updated"));
    } catch {
      setErrorMessage("Kesalahan jaringan saat memperbarui notifikasi.");
    } finally {
      setReadingId(null);
    }
  }

  async function handleMarkAllRead() {
    const unreadItems = notifications.filter((n) => !n.sudahDibaca);
    if (unreadItems.length === 0) return;

    setReadingId("ALL");
    try {
      await Promise.all(
        unreadItems.map((item) =>
          fetch(`/api/notifications/${item.id}/read`, { method: "PATCH" })
        )
      );
      await loadNotifications(true);
      window.dispatchEvent(new Event("notifications:updated"));
    } catch {
      setErrorMessage("Gagal menandai seluruh notifikasi.");
    } finally {
      setReadingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="bg-cream-card border border-cream-border rounded-2xl p-4 shadow-sm flex items-center justify-between gap-3">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-widest text-forest font-semibold">
            PUSAT NOTIFIKASI
          </span>
          <h1 className="mt-0.5 text-lg font-bold text-stone-900">
            Notifikasi
          </h1>
          <p className="text-xs text-stone-500">
            {unreadCount > 0
              ? `${unreadCount} pesan belum dibaca`
              : "Semua pesan sudah dibaca"}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={readingId !== null}
            onClick={handleMarkAllRead}
            className="shrink-0 px-3 py-2 rounded-xl border border-cream-border bg-cream hover:bg-stone-200/70 text-stone-800 font-mono text-[10px] font-semibold transition-colors disabled:opacity-50"
          >
            {readingId === "ALL" ? "Memproses..." : "Baca Semua"}
          </button>
        )}
      </div>

      {errorMessage && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => loadNotifications(false)}
            className="shrink-0 font-mono text-[10px] font-semibold underline"
          >
            Muat Ulang
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={`notif-skel-${idx}`}
              className="bg-cream-card border border-cream-border rounded-2xl p-4 space-y-2.5 animate-pulse"
            >
              <div className="flex justify-between">
                <div className="h-4 w-24 rounded-full bg-stone-200" />
                <div className="h-3 w-28 rounded bg-stone-200" />
              </div>
              <div className="h-3.5 w-full rounded bg-stone-200" />
              <div className="h-3.5 w-3/4 rounded bg-stone-200" />
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-cream-card border border-cream-border rounded-2xl p-8 text-center space-y-1.5">
          <p className="text-sm font-semibold text-stone-800">
            Belum ada notifikasi
          </p>
          <p className="text-xs text-stone-500">
            Pemberitahuan booking, pembatalan, dan verifikasi akan muncul di
            sini.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((notif) => {
            const isUnread = !notif.sudahDibaca;
            const isUpdating = readingId === notif.id || readingId === "ALL";

            return (
              <div
                key={notif.id}
                className={`rounded-2xl border p-4 shadow-sm transition-colors space-y-2.5 ${
                  isUnread
                    ? "bg-cream-card border-forest/40 ring-1 ring-forest/10"
                    : "bg-cream-card/75 border-cream-border opacity-85"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {isUnread && (
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                    )}
                    <span
                      className={`font-mono text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                        isUnread
                          ? "bg-amber-100 text-amber-900"
                          : "bg-stone-200/80 text-stone-600"
                      }`}
                    >
                      {isUnread ? "BELUM DIBACA" : "SUDAH DIBACA"}
                    </span>
                  </div>

                  <span className="font-mono text-[10px] text-stone-500">
                    {formatWaktuNotifikasi(notif.createdAt)}
                  </span>
                </div>

                <p className="text-xs text-stone-800 leading-relaxed">
                  {notif.pesan}
                </p>

                {isUnread && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => handleMarkRead(notif.id)}
                      className="px-3 py-1.5 rounded-lg bg-forest hover:bg-forest-dark text-white font-mono text-[10px] font-semibold transition-colors disabled:opacity-50"
                    >
                      {isUpdating ? "..." : "Tandai Dibaca"}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
