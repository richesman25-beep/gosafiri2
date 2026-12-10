import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";

export default function AdminApp() {
  const { user } = useAuth();
  const stats = trpc.admin.stats.useQuery(undefined, { enabled: user?.role === "admin" });
  return (
    <DashboardLayout title="Administration">
      <h1 className="mb-4 text-2xl font-bold">Administration</h1>
      {user?.role !== "admin" ? <p role="alert">Accès réservé aux administrateurs.</p> : (
        <>
          {stats.isPending && <p role="status">Chargement…</p>}
          {stats.isError && <p role="alert">Les statistiques sont indisponibles.</p>}
          {stats.data && <dl className="grid grid-cols-2 gap-3">
            <dt>Utilisateurs</dt><dd>{stats.data.users}</dd>
            <dt>Chauffeurs à valider</dt><dd>{stats.data.pendingDrivers}</dd>
            <dt>Courses actives</dt><dd>{stats.data.activeRides}</dd>
          </dl>}
        </>
      )}
    </DashboardLayout>
  );
}
