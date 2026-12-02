import { env } from "../../config/env.js";
import { SECONDS_PER_DAY } from "../../shared/constants.js";

/**
 * Money is stored as whole EGP in INTEGER columns and computed with integer arithmetic only,
 * so there is no floating-point rounding. (SQLite has no DECIMAL type.)
 */
let runtimeRate: number | null = null;
/** Current rate for NEW bookings. Existing bookings always use their own saved dailyRateAtBooking. */
export const getCurrentDailyRate = (): number => runtimeRate ?? env.DAILY_RATE_EGP;
/** Hook for a future admin "change rate" feature and for tests. Pass null to restore the env value. */
export const setCurrentDailyRate = (rate: number | null) => {
  if (rate !== null && (!Number.isInteger(rate) || rate <= 0)) throw new Error("rate must be a positive integer");
  runtimeRate = rate;
};

/** billableDays = ceil(durationSeconds / 86400): any started 24h period is a full day. Integer math only. */
export function calculateBillableDays(durationSeconds: number): number {
  if (!Number.isInteger(durationSeconds) || durationSeconds < 0) throw new Error("durationSeconds must be a non-negative integer");
  return Math.floor((durationSeconds + SECONDS_PER_DAY - 1) / SECONDS_PER_DAY);
}

/** Uses the SAVED booking rate, never the current global one. */
export function calculateFinalCost(durationSeconds: number, dailyRateAtBooking: number) {
  const billableDays = calculateBillableDays(durationSeconds);
  return { billableDays, finalCost: billableDays * dailyRateAtBooking };
}

/** Display-only estimate for an ACTIVE booking (at least one day, since completing requires > 60s). */
export function estimateCost(elapsedSeconds: number, dailyRateAtBooking: number) {
  const days = Math.max(1, calculateBillableDays(Math.max(0, elapsedSeconds)));
  return days * dailyRateAtBooking;
}
