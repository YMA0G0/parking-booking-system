export type Role = "USER" | "ADMIN";
export interface SessionUser { id: string; name: string; email: string; role: Role; car?: { id: string; name: string } | null }
export type SpaceStatus = "AVAILABLE" | "OCCUPIED" | "CLOSED";
export type BookingStatus = "ACTIVE" | "COMPLETED" | "CANCELLED";
