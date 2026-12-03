import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { Button } from "../shared/ui";

const NAV_ITEMS = [
  { to: "/app/locations", label: "Locations" },
  { to: "/app/map", label: "Map" },
  { to: "/app/active", label: "Active" },
  { to: "/app/bookings", label: "Bookings" },
  { to: "/app/profile", label: "Profile" },
];

export function UserLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="user-shell">
      <header className="user-header">
        <strong className="user-header__brand">Parking</strong>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", minWidth: 0 }}>
          <span className="user-header__car">{user?.car?.name ?? user?.name ?? ""}</span>
          <Button
            variant="ghost"
            onClick={() => void logout()}
            aria-label="Log out"
            style={{ minHeight: 44, minWidth: 44 }}
          >
            Log out
          </Button>
        </div>
      </header>
      <main className="user-main">
        <Outlet />
      </main>
      <nav className="bottom-nav" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} className="bottom-nav__link">
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
