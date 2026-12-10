import { Component, type ReactNode } from "react";

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="mx-auto max-w-lg space-y-4 p-6" role="alert">
          <h1 className="text-xl font-semibold">GoSafiri a rencontré une erreur</h1>
          <a href="/" className="underline">Retour à l’accueil</a>
          <button className="block underline" onClick={() => window.location.reload()}>
            Recharger la page
          </button>
        </main>
      );
    }
    return this.props.children;
  }
}
