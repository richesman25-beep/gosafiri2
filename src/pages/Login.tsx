import { Link, useSearchParams } from "react-router";
import Logo from "@/components/Logo";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/hooks/useAuth";
import { Paths } from "@/const";

export default function Login() {
  const { user, isLoading, error } = useAuth();
  const [params] = useSearchParams();
  const serviceError = error && error.data?.code !== "UNAUTHORIZED";

  return (
    <main className="mx-auto max-w-lg space-y-5 p-6">
      <Logo size={40} />
      <h1 className="text-2xl font-bold">Connexion</h1>
      {params.has("erreur") && <p role="alert">La connexion a échoué. Réessayez depuis cette page.</p>}
      {serviceError && <p role="alert">Le service de session est indisponible.</p>}
      {isLoading ? <p role="status">Vérification de la session…</p> : user ? (
        <nav aria-label="Espaces GoSafiri" className="flex flex-wrap gap-2">
          <Link className={buttonVariants()} to="/app">Passager</Link>
          <Link className={buttonVariants()} to="/driver">Chauffeur</Link>
          {user.role === "admin" && <Link className={buttonVariants()} to="/admin">Administration</Link>}
        </nav>
      ) : !serviceError && <a className={buttonVariants()} href={Paths.oauthStart}>Continuer avec Kimi</a>}
      <Link className="block underline" to="/">Retour à l’accueil</Link>
    </main>
  );
}
