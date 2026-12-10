# Architecture actuelle

React 19 initialise la navigation React Router. Vite compile le frontend et Tailwind 3 compile les styles. Leaflet et React Leaflet fournissent des composants cartographiques. TanStack Query et le client tRPC envoient leurs appels vers le même hôte, sous `/api/trpc`. SuperJSON préserve notamment les dates dans les échanges.

En développement, Vite exécute Hono pour les routes `/api/`. Le build produit les pages et ressources sous `dist/public` et le serveur Node sous `dist/boot.js`. En production, Hono sert les deux. Les navigations directes vers les routes web atteignent React Router.

Le serveur utilise Kimi OAuth pour l'identité et un cookie de session signé. Les règles administratives résident dans les procédures tRPC. Drizzle encode le schéma MySQL et mysql2 établit les connexions à la demande.

Les écrans restaurés chargent l'historique passager, le profil et la disponibilité chauffeur, les notifications internes et les compteurs administratifs. Le code de réservation, de messagerie, de cartographie et de gestion des chauffeurs reste dans le projet. Revoir les conditions de sécurité et l'intégration avant d'ouvrir ces parcours.

La comparaison détaillée de MySQL, Firebase et Supabase relève de la phase 3. La restauration conserve MySQL et le modèle de données.
