function parseFloatEnv(
  raw: string | undefined,
  defaultValue: number,
  min: number,
  max: number
): number {
  if (!raw || raw.trim() === "") return defaultValue;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < min || parsed >= max) {
    return defaultValue;
  }
  return parsed;
}

function parsePositiveIntEnv(
  raw: string | undefined,
  defaultValue: number
): number {
  if (!raw || raw.trim() === "") return defaultValue;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) {
    return defaultValue;
  }
  return parsed;
}

function parsePositiveNumberEnv(
  raw: string | undefined,
  defaultValue: number
): number {
  if (!raw || raw.trim() === "") return defaultValue;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return defaultValue;
  }
  return parsed;
}

function parseBoolEnv(raw: string | undefined, defaultValue: boolean): boolean {
  if (!raw || raw.trim() === "") return defaultValue;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "false" || normalized === "0") return false;
  if (normalized === "true" || normalized === "1") return true;
  return defaultValue;
}

export const CONFIG = {
  get COMMISSION_RATE(): number {
    return parseFloatEnv(process.env.COMMISSION_RATE, 0.08, 0, 1);
  },
  get PAYMENT_HOLD_MINUTES(): number {
    return parsePositiveIntEnv(process.env.PAYMENT_HOLD_MINUTES, 10);
  },
  get MAX_SEATS_PER_BOOKING(): number {
    return parsePositiveIntEnv(process.env.MAX_SEATS_PER_BOOKING, 3);
  },
  get CANCEL_CUTOFF_HOURS(): number {
    return parsePositiveNumberEnv(process.env.CANCEL_CUTOFF_HOURS, 2);
  },
  get DEMO_MODE(): boolean {
    return parseBoolEnv(process.env.DEMO_MODE, true);
  },
};
