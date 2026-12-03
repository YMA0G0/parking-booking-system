import { useQuery } from "@tanstack/react-query";
import { isApiError } from "../../shared/api";
import { Link } from "react-router-dom";
import { profileApi } from "../../api/profile";
import { queryKeys } from "../../lib/query";
import { useAuth } from "../auth/AuthContext";
import { Button, Notice } from "../../shared/ui";
import { formatEgp } from "../../shared/format";
import type { Car, Location, Space } from "../../shared/types";
import { NOT_AVAILABLE_MESSAGE, type BookingError } from "./booking-error";
import { useCreateBooking } from "./useCreateBooking";

const BOOKING_STARTS_IMMEDIATELY = "Booking starts immediately";
const DAILY_RATE_MESSAGE = `${formatEgp(10)} per started 24-hour period`; // "10 EGP per started 24-hour period"
const BILLING_BEGINS_MESSAGE = "Billing begins at confirmation";
const NO_CAR_MESSAGE =
  "No car is associated with your account, so you can't book a space. Add a car to your account first.";

export interface BookingConfirmationProps {
  location: Location;
  space: Space;
  onBack: () => void;
}

/**
 * Confirmation view for a selected AVAILABLE space: location + space, associated car
 * (`useAuth().user?.car`, falling back to `profileApi.getCar`), the booking terms, and
 * Back + Confirm. Without a car, explains and disables Confirm.
 */
export function BookingConfirmation({ location, space, onBack }: BookingConfirmationProps) {
  const { user } = useAuth();
  const authCar: Car | null = user?.car ?? null;

  // Fallback when the auth profile doesn't carry a car: fetch GET /cars/me. 404 -> no car.
  const carQuery = useQuery({
    queryKey: queryKeys.car,
    queryFn: async (): Promise<Car | null> => {
      try {
        return (await profileApi.getCar()).car;
      } catch (error) {
        // Only a missing car (404) means "no car"; network/server failures must surface, not lie.
        if (isApiError(error) && error.status === 404) return null;
        throw error;
      }
    },
    enabled: authCar === null,
    retry: false,
  });

  const car: Car | null = authCar ?? carQuery.data ?? null;
  const carLoading = authCar === null && carQuery.isLoading;
  const noCar = !carLoading && car === null;

  const booking = useCreateBooking(location.id, space.id);
  const { isBusy } = booking;
  const isAvailable = space.status === "AVAILABLE";

  return (
    <section className="card stack booking-confirmation" aria-label="Confirm booking">
      <h2 className="card__title">Confirm booking</h2>

      <dl className="details">
        <dt>Location</dt>
        <dd>{location.name}</dd>
        <dt>Address</dt>
        <dd>{location.address}</dd>
        <dt>Space</dt>
        <dd>{space.spaceCode}</dd>
        <dt>Car</dt>
        <dd>{carLoading ? "Checking your car…" : car ? car.name : "No car on your account"}</dd>
      </dl>

      <ul className="stack booking-terms">
        <li>{BOOKING_STARTS_IMMEDIATELY}</li>
        <li>{DAILY_RATE_MESSAGE}</li>
        <li>{BILLING_BEGINS_MESSAGE}</li>
      </ul>

      {noCar && <Notice tone="warning">{NO_CAR_MESSAGE}</Notice>}

      {!isAvailable && booking.error?.kind !== "not-available" && (
        <Notice tone="warning">{NOT_AVAILABLE_MESSAGE} Choose another space.</Notice>
      )}

      {booking.error && <BookingErrorNotice error={booking.error} />}

      <div className="toolbar">
        <Button variant="ghost" onClick={onBack} disabled={isBusy}>
          Back
        </Button>
        <Button
          variant="primary"
          disabled={isBusy || noCar || carLoading || !isAvailable}
          onClick={() => {
            void booking.confirm();
          }}
        >
          Confirm
        </Button>
      </div>
    </section>
  );
}

function BookingErrorNotice({ error }: { error: BookingError }) {
  return (
    <div className="notice notice--warning" role="alert">
      <p>{error.message}</p>
      {error.serverMessage && error.serverMessage !== error.message && (
        <p className="muted">Server message: {error.serverMessage}</p>
      )}
      {error.kind === "no-car" && <p className="muted">{NO_CAR_MESSAGE}</p>}
      {error.kind === "active-booking" && (
        <p>
          <Link to="/app/active">View your active booking</Link>
        </p>
      )}
    </div>
  );
}
