import { Link } from "react-router";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg space-y-4 p-6">
      <h1 className="text-2xl font-bold">Page introuvable</h1>
      <Link to="/" className="underline">Retour à l’accueil</Link>
    </main>
  );
}
