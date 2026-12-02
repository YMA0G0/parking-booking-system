const stub = (title: string) => () => <section><h1>{title}</h1><p className="muted">Coming in a later phase.</p></section>;
export const AdminOverview = stub("Overview");
export const AdminSpaces = stub("Spaces");
export const AdminBookings = stub("Bookings");
export const AdminActivity = stub("Activity log");
export const AdminSimulation = stub("Simulation");
