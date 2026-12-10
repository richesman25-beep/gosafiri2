# Démarrage et déploiement

## Valeurs à configurer

| Variable | Rôle |
| --- | --- |
| `APP_ID` | Identifiant de l'application Kimi. |
| `APP_SECRET` | Secret OAuth et clé de signature de session utilisés côté serveur. |
| `DATABASE_URL` | Connexion MySQL privée, avec accès restreint à la base dédiée. |
| `APP_ORIGIN` | Origine publique GoSafiri en HTTPS. |
| `KIMI_AUTH_URL` et `KIMI_OPEN_URL` | Hôtes Kimi pour les jetons et le profil. |
| `KIMI_AUTHORIZE_URL` | URL d'autorisation exacte fournie pour l'application Kimi, sur la même origine que `KIMI_AUTH_URL`. |
| `OWNER_UNION_ID` | Identité Kimi du titulaire à qui attribuer le rôle admin à la création du compte. |
| `PORT` | Port d'écoute. Valeur par défaut de 3000. |
| `VITE_GEOCODER_URL` | URL publique d'un service Photon compatible. Facultative, lue à la compilation. |

Le callback OAuth à déclarer chez Kimi se termine par `/api/oauth/callback`. Les variables préfixées `VITE_` sont visibles dans le navigateur.

## Préparation d'un environnement d'essai

1. Installer avec `npm ci` et lancer les vérifications du README.
2. Utiliser un schéma MySQL de test dédié. Le journal Drizzle référence des fichiers SQL manquants. Reconstituer et tester les migrations avant d'utiliser `db:migrate` sur un environnement à conserver.
3. Placer les variables serveur dans le gestionnaire privé de l'hébergeur, puis construire avec `npm run build` et démarrer avec `npm start`.
4. Vérifier `/api/trpc/ping`, la navigation directe et les parcours avec plusieurs comptes de test. Le ping vérifie Hono et tRPC. La session et les requêtes persistantes ont leurs propres vérifications.

Le fichier `CNAME` mentionne `gosafiri.com`. Avant toute modification DNS, vérifier le titulaire et les enregistrements chez le fournisseur, puis prendre ceux indiqués par l'hébergeur pour l'origine retenue. Aucun changement DNS ou déploiement public dans cette phase. Un hébergement statique seul ne peut pas exécuter le serveur Hono compilé.

Avant d'appliquer des migrations, stocker un export MySQL chiffré dans un emplacement d'accès restreint, puis tester la restauration dans une base distincte. Les offres gratuites et leurs limites seront confirmées au moment de choisir l'hébergement.
