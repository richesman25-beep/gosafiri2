import { Link } from "react-router";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-5">
      <header className="flex items-center justify-between border-b border-border py-4">
        <Logo size={40} />
        <nav className="flex items-center gap-2" aria-label="Navigation principale">
          <ThemeToggle />
          <Link to="/login" className={buttonVariants({ variant: "outline" })}>Connexion</Link>
        </nav>
      </header>
      <section className="max-w-2xl space-y-5 py-16 sm:py-24">
        <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">Votre course, en un clic</h1>
        <p className="text-lg text-muted-foreground">GoSafiri met en relation passagers et chauffeurs indépendants.</p>
        <div className="flex flex-wrap gap-3">
          <Link to="/app" className={buttonVariants()}>Espace passager</Link>
          <Link to="/driver" className={buttonVariants({ variant: "outline" })}>Espace chauffeur</Link>
        </div>
      </section>
    </main>
  );
}
