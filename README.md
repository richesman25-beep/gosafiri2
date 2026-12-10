# GoSafiri

GoSafiri développe une plateforme de transport pour passagers et chauffeurs indépendants. La branche de restauration rétablit le démarrage web et les écrans de base. Les parcours authentifiés complets exigent une configuration OAuth et MySQL.

## Démarrer en développement

Utilisez Node.js 22.12 ou supérieur. Cette restauration a été vérifiée avec Node.js 24 et npm.

```sh
npm ci
npm run dev -- --host 0.0.0.0 --strictPort
```

Vite écoute sur le port 3000 et sert aussi l'API. L'accueil, les redirections vers la connexion et la procédure publique `/api/trpc/ping` fonctionnent sans compte de service. Les valeurs privées peuvent être renseignées dans un fichier local `.env` à partir de `.env.example`.

```sh
npm run check
npm run lint
npm run test
npm run build
```

Pour démarrer le build complet avec sa configuration serveur, utilisez `npm start`. Consultez les prérequis avant de connecter une base ou de publier le service. [Déploiement](docs/DEPLOYMENT.md)

## Documentation

- [Audit du dépôt et de la PR nº 1](docs/AUDIT.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Feuille de route](docs/ROADMAP.md)
- [Sécurité](docs/SECURITY.md)
- [Vérifications et résultats](docs/TESTING.md)
- [Journal des modifications](docs/CHANGELOG.md)
