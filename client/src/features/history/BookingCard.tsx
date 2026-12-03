import { Link } from "react-router-dom";
import { StatusBadge } from "../../shared/ui";
import { formatDateTime, formatDuration, formatEgp } from "../../shared/format";
import type { Booking } from "../../shared/types";
import { useLiveElapsedSeconds } from "./useLiveElapsedSeconds";

/**
 * One booking-history card. Everything shown comes from the backend DTO;
 * nothing is re-derived client-side beyond a smooth live tick for ACTIVE duration.
 */
export function BookingCard({ booking }: { booking: Booking }) {
  const elapsedSeconds = useLiveElapsedSeconds(booking);

  const durationSeconds =
    booking.status === "COMPLETED"
      ? (booking.durationSeconds ?? booking.elapsedSeconds)
      : booking.status === "ACTIVE"
        ? elapsedSeconds
        : booking.elapsedSeconds;

  return (
    <article className="card stack" data-testid="booking-card">
      <header className="toolbar">
        <StatusBadge status={booking.status} />
        {booking.status === "ACTIVE" && (
          <Link className="btn btn--primary" to="/app/active">
            View active booking
          </Link>
        )}
      </header>

      <dl className="details">
        <dt>Location</dt>
        <dd>{booking.location.name}</dd>

        <dt>Space</dt>
        <dd>{booking.space.spaceCode}</dd>

        <dt>Car</dt>
        <dd>{booking.car.name}</dd>

        <dt>Start</dt>
        <dd>{formatDateTime(booking.startedAt)}</dd>

        <dt>End</dt>
        <dd>{booking.endedAt ? formatDateTime(booking.endedAt) : "—"}</dd>

        <dt>Duration</dt>
        <dd>{formatDuration(durationSeconds)}</dd>

        <dt>Final cost</dt>
        <dd>{booking.finalCost !== null ? formatEgp(booking.finalCost) : "—"}</dd>
      </dl>
    </article>
  );
}
