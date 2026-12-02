import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";

export function AdminLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="admin-shell">
      <aside className="admin-side">
        <h2>Admin</h2>
        <NavLink to="/admin" end>Overview</NavLink>
        <NavLink to="/admin/spaces">Spaces</NavLink>
        <NavLink to="/admin/bookings">Bookings</NavLink>
        <NavLink to="/admin/activity">Activity</NavLink>
        <NavLink to="/admin/simulation">Simulation</NavLink>
        <button onClick={logout}>Logout ({user?.name})</button>
      </aside>
      <main className="admin-main"><Outlet /></main>
    </div>
  );
}
