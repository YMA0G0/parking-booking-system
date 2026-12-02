-- Appended to the initial migration (see README). Enforces key invariants at DB level.
CREATE UNIQUE INDEX "Booking_one_active_per_user"
  ON "Booking"("userId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "Booking_one_active_per_space"
  ON "Booking"("spaceId") WHERE "status" = 'ACTIVE';
