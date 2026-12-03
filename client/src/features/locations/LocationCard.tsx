import { Link } from "react-router-dom";
import type { Location } from "../../shared/types";
import { locationDetailsPath } from "./locationDetailsPath";

/** Shared prominent notice: locations/coordinates are demo data, not verified real facilities. */
export const DEMO_DATA_NOTICE =
  "Demonstration data: locations and coordinates are demo data, not verified real facilities.";

/**
 * One parking location: name, address, available/occupied/closed counts, total capacity,
 * and a link to the location details page. Wraps long text so nothing overflows at 320px.
 */
export function LocationCard({ location }: { location: Location }) {
  const counts = location.spaceCounts ?? { AVAILABLE: 0, OCCUPIED: 0, CLOSED: 0 };
  const available = counts.AVAILABLE ?? 0;
  const occupied = counts.OCCUPIED ?? 0;
  const closed = counts.CLOSED ?? 0;
  const total = location.total ?? available + occupied + closed;

  return (
    <article className="card" aria-label={location.name} style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <h2 className="card__title" style={{ marginTop: 0 }}>
        {location.name}
      </h2>
      {location.code && <p className="card__meta">{location.code}</p>}
      <p style={{ margin: "0.25rem 0 0.5rem" }}>{location.address}</p>
      <ul
        aria-label={`Space counts for ${location.name}`}
        style={{
          listStyle: "none",
          padding: 0,
          margin: "0.5rem 0",
          display: "flex",
          flexWrap: "wrap",
          gap: "0.5rem 1rem",
        }}
      >
        <li>
          <span className="muted">Available</span> <strong>{available}</strong>
        </li>
        <li>
          <span className="muted">Occupied</span> <strong>{occupied}</strong>
        </li>
        <li>
          <span className="muted">Closed</span> <strong>{closed}</strong>
        </li>
      </ul>
      <p style={{ margin: "0.25rem 0 0.75rem" }}>
        <span className="muted">Total capacity</span> <strong>{total}</strong>
      </p>
      <Link className="btn btn--primary" to={locationDetailsPath(location.id)} style={{ minWidth: 0, maxWidth: "100%" }}>
        View spaces
      </Link>
    </article>
  );
}