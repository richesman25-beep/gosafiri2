import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";

export default function PassengerApp() {
  const { user } = useAuth();
  const rides = trpc.ride.myRides.useQuery(undefined, { enabled: !!user });
  return (
    <DashboardLayout title="Passager">
      <h1 className="mb-4 text-2xl font-bold">Espace passager</h1>
      <h2 className="mb-3 text-lg font-semibold">Historique des courses</h2>
      {rides.isPending && <p role="status">Chargement…</p>}
      {rides.isError && <p role="alert">L’historique est indisponible.</p>}
      {rides.data?.length === 0 && <p>Aucune course enregistrée.</p>}
      <ul className="space-y-2">
        {rides.data?.map((ride) => <li key={ride.id} className="rounded border p-3">{ride.pickupAddress} → {ride.dropoffAddress}</li>)}
      </ul>
    </DashboardLayout>
  );
}
