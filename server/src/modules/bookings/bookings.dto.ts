import type { Booking } from "@prisma/client";
import { CANCEL_WINDOW_MS } from "../../shared/constants.js";
import { estimateCost } from "../pricing/pricing.service.js";

/** Shape returned to the frontend. Uses saved snapshots, so history stays readable. */
export function toBookingDto(b: Booking, at: Date) {
  const active = b.status === "ACTIVE";
  const endRef = b.endedAt ?? b.cancelledAt ?? at;
  const elapsedMs = Math.max(0, endRef.getTime() - b.startedAt.getTime());
  const canCancel = active && elapsedMs <= CANCEL_WINDOW_MS;
  const canComplete = active && elapsedMs > CANCEL_WINDOW_MS;
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  return {
    id: b.id,
    status: b.status,
    location: { id: b.locationId, name: b.locationNameSnapshot },
    space: { id: b.spaceId, spaceCode: b.spaceCodeSnapshot },
    car: { id: b.carId, name: b.carNameSnapshot },
    startedAt: b.startedAt.toISOString(),
    endedAt: b.endedAt?.toISOString() ?? null,
    cancelledAt: b.cancelledAt?.toISOString() ?? null,
    elapsedSeconds,
    durationSeconds: b.durationSeconds,
    canCancel,
    canComplete,
    secondsUntilCancelExpires: canCancel ? Math.max(0, Math.ceil((CANCEL_WINDOW_MS - elapsedMs) / 1000)) : 0,
    dailyRateAtBooking: b.dailyRateAtBooking,
    billableDays: b.billableDays,
    finalCost: b.finalCost,
    estimatedCost: active ? estimateCost(Math.ceil(elapsedMs / 1000), b.dailyRateAtBooking) : null,
    serverTime: at.toISOString(), // lets the client correct clock skew for its live timer
  };
}
export type BookingDto = ReturnType<typeof toBookingDto>;
