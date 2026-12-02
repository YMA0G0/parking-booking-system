import { Navigate, Route, Routes } from "react-router-dom";
import { RedirectIfAuthed, RequireRole } from "../guards/RouteGuards";
import { UserLayout } from "../layouts/UserLayout";
import { AdminLayout } from "../layouts/AdminLayout";
import { LoginPage, RegisterPage } from "../features/auth/AuthPages";
import { UserBooking, UserHome } from "../features/user/UserPages";
import { AdminActivity, AdminBookings, AdminOverview, AdminSimulation, AdminSpaces } from "../features/admin/AdminPages";

export function App() {
  return (
    <Routes>
      <Route element={<RedirectIfAuthed />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RequireRole role="USER" />}>
        <Route path="/app" element={<UserLayout />}>
          <Route index element={<UserHome />} />
          <Route path="booking" element={<UserBooking />} />
        </Route>
      </Route>
      <Route element={<RequireRole role="ADMIN" />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminOverview />} />
          <Route path="spaces" element={<AdminSpaces />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="activity" element={<AdminActivity />} />
          <Route path="simulation" element={<AdminSimulation />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
