/**
 * Mengekstrak pesan error API (termasuk detail field error dari Zod)
 * menjadi teks Bahasa Indonesia yang jelas bagi pengguna.
 */
export function extractApiError(
  payload: unknown,
  fallbackMessage: string
): string {
  if (!payload || typeof payload !== "object") {
    return fallbackMessage;
  }

  const record = payload as {
    error?: unknown;
    details?: Record<string, string[] | undefined>;
  };

  if (record.details && typeof record.details === "object") {
    for (const messages of Object.values(record.details)) {
      if (Array.isArray(messages) && messages.length > 0 && messages[0]) {
        return messages[0];
      }
    }
  }

  if (typeof record.error === "string" && record.error.trim().length > 0) {
    return record.error;
  }

  return fallbackMessage;
}
