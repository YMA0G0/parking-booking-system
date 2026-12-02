export const CANCEL_WINDOW_SECONDS = 60;
/** Eligibility is compared in exact milliseconds: cancel iff elapsedMs <= 60000, complete iff elapsedMs > 60000 (complementary, no gap). */
export const CANCEL_WINDOW_MS = CANCEL_WINDOW_SECONDS * 1000;
export const SECONDS_PER_DAY = 86_400;

export const Roles = { USER: "USER", ADMIN: "ADMIN" } as const;
export type RoleName = (typeof Roles)[keyof typeof Roles];

export const SpaceStatuses = { AVAILABLE: "AVAILABLE", OCCUPIED: "OCCUPIED", CLOSED: "CLOSED" } as const;
export const BookingStatuses = { ACTIVE: "ACTIVE", COMPLETED: "COMPLETED", CANCELLED: "CANCELLED" } as const;

export const Actions = {
  USER_REGISTERED: "USER_REGISTERED",
  BOOKING_CREATED: "BOOKING_CREATED",
  BOOKING_CANCELLED: "BOOKING_CANCELLED",
  BOOKING_COMPLETED: "BOOKING_COMPLETED",
  SPACE_CLOSED: "SPACE_CLOSED",
  SPACE_REOPENED: "SPACE_REOPENED",
} as const;
