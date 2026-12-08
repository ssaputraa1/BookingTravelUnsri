// DEMO ONLY: Helper konfigurasi dan konstanta akun mode demo
import { CONFIG } from "@/lib/config";

export function isDemoModeEnabled(): boolean {
  // DEMO ONLY: Aktif hanya jika DEMO_MODE=true di .env (via CONFIG)
  return CONFIG.DEMO_MODE;
}
