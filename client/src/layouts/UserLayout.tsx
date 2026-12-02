import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";

export function UserLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="user-shell">
      <header className="user-header"><strong>Parking</strong><span>{user?.car?.name}</span></header>
      <main className="user-main"><Outlet /></main>
      <nav className="user-nav">
        <NavLink to="/app" end>Map</NavLink>
        <NavLink to="/app/booking">My booking</NavLink>
        <button onClick={logout}>Logout</button>
      </nav>
    </div>
  );
}
