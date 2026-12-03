/**
 * Build Leaflet popup HTML for a location marker: name + available/total + link to details.
 * All user data is HTML-escaped; the link path is URL-encoded. (Leaflet renders popup HTML.)
 */

export const LOCATION_DETAILS_BASE = "/app/locations";

export function locationDetailsPath(locationId: string): string {
  return `${LOCATION_DETAILS_BASE}/${encodeURIComponent(locationId)}`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });
}

export interface MarkerPopupLocation {
  id: string;
  name: string;
  available: number;
  total: number;
}

export function markerPopupHtml(location: MarkerPopupLocation): string {
  const name = escapeHtml(location.name);
  const available = Number.isFinite(location.available) ? location.available : 0;
  const total = Number.isFinite(location.total) ? location.total : 0;
  const href = escapeHtml(locationDetailsPath(location.id));
  return (
    `<strong>${name}</strong>` +
    `<br /><span>${available}/${total} spaces available</span>` +
    `<br /><a href="${href}">View spaces</a>`
  );
}
