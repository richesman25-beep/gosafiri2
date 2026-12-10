import DashboardLayout from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/providers/trpc";

export default function DriverApp() {
  const { user } = useAuth();
  const profile = trpc.driver.myProfile.useQuery(undefined, { enabled: !!user });
  const utils = trpc.useUtils();
  const status = trpc.driver.setStatus.useMutation({ onSuccess: () => utils.driver.myProfile.invalidate() });

  return (
    <DashboardLayout title="Chauffeur">
      <h1 className="mb-4 text-2xl font-bold">Espace chauffeur</h1>
      {profile.isPending && <p role="status">Chargement…</p>}
      {profile.isError && <p role="alert">Le profil chauffeur est indisponible.</p>}
      {profile.data === null && <p>Aucun profil chauffeur enregistré.</p>}
      {profile.data && !profile.data.approved && <p>Le profil chauffeur attend une validation.</p>}
      {profile.data?.approved && (profile.data.status === "busy" ? <p>Course en cours</p> :
        <Button disabled={status.isPending} onClick={() => status.mutate({ status: profile.data?.status === "online" ? "offline" : "online" })}>
          {profile.data.status === "online" ? "Passer hors ligne" : "Passer en ligne"}
        </Button>
      )}
      {status.isError && <p role="alert">Impossible de modifier la disponibilité.</p>}
    </DashboardLayout>
  );
}
