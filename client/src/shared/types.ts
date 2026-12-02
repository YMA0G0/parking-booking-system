export type Role = "USER" | "ADMIN";
export type SpaceStatus = "AVAILABLE" | "OCCUPIED" | "CLOSED";
export type BookingStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";

export interface Car {
  id: string;
  name: string;
}

/** Shape returned by POST /auth/register and POST /auth/login. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

/** Shape returned by GET /auth/me and PATCH /users/me. */
export interface ProfileUser extends SessionUser {
  createdAt: string;
  car: Car | null;
}

export interface AuthResponse {
  token: string;
  user: SessionUser;
}

export interface SpaceCounts {
  AVAILABLE: number;
  OCCUPIED: number;
  CLOSED: number;
}

export interface Location {
  id: string;
  code: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  isDemo: boolean;
  spaceCounts: SpaceCounts;
  total: number;
}

export interface MapLocation {
  id: string;
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  isDemo: boolean;
  available: number;
  total: number;
}

export interface Space {
  id: string;
  locationId: string;
  spaceCode: string;
  status: SpaceStatus;
}

export interface SpaceWithLocation extends Space {
  location: { id: string; name: string; code: string };
}

export interface Booking {
  id: string;
  status: BookingStatus;
  location: { id: string; name: string };
  space: { id: string; spaceCode: string };
  car: { id: string; name: string };
  startedAt: string;
  endedAt: string | null;
  cancelledAt: string | null;
  elapsedSeconds: number;
  durationSeconds: number | null;
  canCancel: boolean;
  canComplete: boolean;
  secondsUntilCancelExpires: number;
  dailyRateAtBooking: number;
  billableDays: number | null;
  finalCost: number | null;
  estimatedCost: number | null;
  serverTime: string;
}
