import { runWriteTx } from "../../db/transaction.js";
import { conflict, notFound } from "../../shared/errors.js";
import { Actions } from "../../shared/constants.js";
import { logActivity } from "../activity-logs/activity-logs.service.js";
import { Events, publishEvent, rooms } from "../realtime/events.js";

type Next = "CLOSED" | "AVAILABLE";

async function changeStatus(adminId: string, spaceId: string, from: "AVAILABLE" | "CLOSED", to: Next) {
  const space = await runWriteTx(async (tx) => {
    const s = await tx.parkingSpace.findUnique({ where: { id: spaceId } });
    if (!s) throw notFound("Space not found");

    if (to === "CLOSED") {
      // Defence in depth: a space with an ACTIVE booking can never be closed, whatever its status says.
      if (s.status === "OCCUPIED" || (await tx.booking.findFirst({ where: { spaceId, status: "ACTIVE" }, select: { id: true } })))
        throw conflict("An occupied space (or one with an active booking) cannot be closed", "SPACE_OCCUPIED");
    }
    // Atomic conditional transition; count 0 means the state is not valid for this action.
    const upd = await tx.parkingSpace.updateMany({ where: { id: spaceId, status: from }, data: { status: to } });
    if (upd.count === 0)
      throw conflict(to === "CLOSED" ? `Only AVAILABLE spaces can be closed (space is ${s.status})` : `Only CLOSED spaces can be reopened (space is ${s.status})`, "INVALID_STATUS_TRANSITION");

    await logActivity(tx, {
      actorId: adminId, action: to === "CLOSED" ? Actions.SPACE_CLOSED : Actions.SPACE_REOPENED,
      entityType: "ParkingSpace", entityId: spaceId, metadata: { from, to, locationId: s.locationId, spaceCode: s.spaceCode },
    });
    return { id: s.id, locationId: s.locationId, spaceCode: s.spaceCode, status: to };
  });

  // after commit
  const payload = { spaceId: space.id, locationId: space.locationId, status: space.status };
  const r = [rooms.spaces, rooms.location(space.locationId), rooms.admin];
  publishEvent({ name: Events.SPACE_STATUS_UPDATED, rooms: r, payload });
  publishEvent({ name: to === "CLOSED" ? Events.SPACE_CLOSED : Events.SPACE_REOPENED, rooms: r, payload });
  return space;
}

export const closeSpace = (adminId: string, spaceId: string) => changeStatus(adminId, spaceId, "AVAILABLE", "CLOSED");
export const reopenSpace = (adminId: string, spaceId: string) => changeStatus(adminId, spaceId, "CLOSED", "AVAILABLE");
