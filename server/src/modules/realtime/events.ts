/**
 * Domain events are published ONLY by services, and only AFTER the DB transaction has committed.
 * Sockets are a notification channel, never the source of truth: clients must refetch via REST (see API.md).
 */
export const Events = {
  BOOKING_CREATED: "booking:created",
  BOOKING_CANCELLED: "booking:cancelled",
  BOOKING_COMPLETED: "booking:completed",
  SPACE_STATUS_UPDATED: "parking:space-status-updated",
  SPACE_CLOSED: "parking:space-closed",
  SPACE_REOPENED: "parking:space-reopened",
} as const;

export const rooms = {
  user: (id: string) => `user:${id}`,
  admin: "admin",
  spaces: "spaces", // every authenticated socket: public availability updates (no private data)
  location: (id: string) => `location:${id}`,
};

export interface DomainEvent { name: string; rooms: string[]; payload: unknown }
export interface Publisher { publish(e: DomainEvent): void }

const noop: Publisher = { publish: () => undefined };
let publisher: Publisher = noop;
export const setPublisher = (p: Publisher) => { publisher = p; };
export const resetPublisher = () => { publisher = noop; };

/** Never throws: a socket problem must not turn a committed operation into an error response. */
export function publishEvent(e: DomainEvent) {
  try { publisher.publish(e); } catch (err) { console.error("event publish failed", err); }
}
