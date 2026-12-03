import { useQuery } from "@tanstack/react-query";
import { profileApi } from "../api/profile";
import { useAuth } from "../features/auth/AuthContext";
import { queryKeys, STALE_TIME } from "../lib/query";
import { errorMessage } from "../shared/errors";
import { Button, ErrorState, LoadingState, PageHeader } from "../shared/ui";
import { EditCarForm } from "../features/profile/EditCarForm";
import { EditNameForm } from "../features/profile/EditNameForm";

export function ProfilePage() {
  const { logout } = useAuth();

  const query = useQuery({
    queryKey: queryKeys.me,
    queryFn: profileApi.getMe,
    staleTime: STALE_TIME.profile,
  });

  if (query.isLoading) {
    return (
      <section className="page">
        <PageHeader title="Profile" />
        <LoadingState label="Loading profile…" />
      </section>
    );
  }

  if (query.isError || !query.data) {
    return (
      <section className="page">
        <PageHeader title="Profile" />
        <ErrorState
          message={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          retryLabel="Retry"
        />
      </section>
    );
  }

  const user = query.data.user;
  const carName = user.car?.name ?? "—";

  return (
    <section className="page stack">
      <PageHeader title="Profile" subtitle="Your account and car" />

      <dl className="card details">
        <dt>Name</dt>
        <dd>{user.name}</dd>

        <dt>Email</dt>
        <dd>{user.email}</dd>

        <dt>Role</dt>
        <dd>{user.role}</dd>

        <dt>Car</dt>
        <dd>{carName}</dd>
      </dl>

      <EditNameForm currentName={user.name} />

      {user.car && <EditCarForm currentCar={user.car} currentUser={user} />}

      <Button variant="danger" onClick={() => void logout()}>
        Logout
      </Button>
    </section>
  );
}
