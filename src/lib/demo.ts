// DEMO ONLY: Helper konfigurasi dan konstanta akun mode demo
export function isDemoModeEnabled(): boolean {
  // DEMO ONLY: Aktif hanya jika DEMO_MODE=true di .env
  return process.env.DEMO_MODE?.trim().toLowerCase() === "true";
}
