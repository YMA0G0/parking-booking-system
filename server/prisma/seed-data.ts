// DEMONSTRATION DATA ONLY — not verified real-world parking locations.
// Edit freely; re-running the seed upserts by `code`.
export const SPACES_PER_LOCATION = 10;

export const DEMO_LOCATIONS = [
  { code: "DEMO-01", name: "Demo Garage – Downtown", address: "Demo address 1, Cairo", latitude: 30.0444, longitude: 31.2357 },
  { code: "DEMO-02", name: "Demo Garage – Nile Corniche", address: "Demo address 2, Cairo", latitude: 30.0561, longitude: 31.2394 },
  { code: "DEMO-03", name: "Demo Lot – Zamalek", address: "Demo address 3, Cairo", latitude: 30.0626, longitude: 31.2197 },
  { code: "DEMO-04", name: "Demo Lot – Nasr City", address: "Demo address 4, Cairo", latitude: 30.0511, longitude: 31.3656 },
  { code: "DEMO-05", name: "Demo Lot – Heliopolis", address: "Demo address 5, Cairo", latitude: 30.0875, longitude: 31.3225 },
] as const;
