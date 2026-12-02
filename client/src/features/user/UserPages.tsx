import { useEffect, useState } from "react";
import { api } from "../../shared/api";

interface Loc { id: string; code: string; name: string; address: string; isDemo: boolean; spaceCounts: { AVAILABLE: number; OCCUPIED: number; CLOSED: number }; total: number }

// Phase 1: read-only proof that the authenticated API + DB seed work end to end.
export function UserHome() {
  const [locs, setLocs] = useState<Loc[]>([]);
  const [err, setErr] = useState("");
  useEffect(() => { api<{ locations: Loc[] }>("/locations").then((r) => setLocs(r.locations)).catch((e) => setErr(e.message)); }, []);
  return (
    <section>
      <h1>Locations</h1>
      <p className="muted">Demonstration data — not verified real-world locations. Map and booking arrive in Phase 2.</p>
      {err && <p className="error">{err}</p>}
      {locs.map((l) => (
        <div className="card" key={l.id}>
          <strong>{l.name}</strong>
          <div className="muted">{l.address}</div>
          <div>{l.spaceCounts.AVAILABLE} / {l.total} available</div>
        </div>
      ))}
    </section>
  );
}
export const UserBooking = () => <section><h1>My booking</h1><p className="muted">Coming in Phase 2.</p></section>;
