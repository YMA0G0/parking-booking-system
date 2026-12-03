import { useQuery } from "@tanstack/react-query";
import { locationsApi } from "../api/locations";
import { queryKeys, STALE_TIME } from "../lib/query";
import { EmptyState, ErrorState, LoadingState, Notice, PageHeader } from "../shared/ui";
import { errorMessage } from "../shared/errors";
import { DEMO_DATA_NOTICE, LocationCard } from "../features/locations/LocationCard";
import { useLocationSpaceEvents } from "../features/locations/useLocationSpaceEvents";

/**
 * Parking location discovery (Phase 3, Agent B).
 * GET /api/locations -> { locations: Location[] }; real backend data only.
 */
export function LocationsPage() {
  useLocationSpaceEvents();

  const locationsQuery = useQuery({
    queryKey: queryKeys.locations,
    queryFn: locationsApi.list,
    staleTime: STALE_TIME.locations,
  });

  const locations = locationsQuery.data?.locations ?? [];

  return (
    <section className="page" aria-label="Parking locations" style={{ minWidth: 0, overflowWrap: "anywhere" }}>
      <PageHeader title="Parking locations" subtitle="Find a location, check availability, and pick your spot." />
      <div style={{ margin: "0.75rem 0" }}>
        <Notice tone="warning">{DEMO_DATA_NOTICE}</Notice>
      </div>

      {locationsQuery.isPending ? (
        <LoadingState label="Loading parking locations…" />
      ) : locationsQuery.isError ? (
        <ErrorState
          message={errorMessage(locationsQuery.error)}
          onRetry={() => void locationsQuery.refetch()}
          retryLabel="Retry"
        />
      ) : locations.length === 0 ? (
        <EmptyState
          title="No parking locations"
          description="There are no parking locations to show right now. Check back later."
        />
      ) : (
        <ul
          className="stack"
          aria-label="Parking locations list"
          style={{
            listStyle: "none",
            padding: 0,
            margin: 0,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))",
            gap: "0.75rem",
            minWidth: 0,
          }}
        >
          {locations.map((location) => (
            <li key={location.id} style={{ minWidth: 0, display: "flex" }}>
              <LocationCard location={location} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
