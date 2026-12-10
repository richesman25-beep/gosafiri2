# Vérifications de restauration

Exécutées sous Node 24.22.3 avec npm et Chromium. Les vérifications locales utilisent une nouvelle branche issue de `1870530`.

| Vérification | Avant | Après |
| --- | --- | --- |
| `npm ci` | Installation réussie avec le verrou existant | Verrou identique |
| `npm run build` | Échec, point d'entrée manquant | Build Vite et serveur Node réussis |
| `npm run check` | Échec, imports absents et erreurs de typage en cascade | Réussi |
| `npm run lint` | Échec, 11 erreurs | Réussi |
| `npm run test` | Échec, aucun fichier de test | 5 tests réussis |
| `npm audit` | 29 alertes, dont 14 hautes et 1 critique | Corrections des dépendances à traiter |
| APK existant | SHA-256 comparé au fichier du dépôt | Correspondance confirmée |

Les tests Vitest couvrent la procédure publique de santé, la session anonyme refusée, les routes API inconnues, l'administration anonyme refusée et l'interdiction de valider un chauffeur pour un rôle non administrateur. Ce dernier test construit un contexte tRPC en mémoire et vérifie le refus avant l'accès à MySQL.

Chromium en mode headless a vérifié deux largeurs, 360 et 1 280 px, sur Vite et sur le serveur Node compilé. L'accueil s'affiche et son lien passager redirige vers la connexion. Les accès directs à `/app`, `/driver` et `/admin` redirigent également les visiteurs anonymes. La connexion sans configuration affiche un retour d'erreur et une URL inconnue affiche le message de page introuvable. Aucun débordement horizontal ni exception JavaScript lors de ces vérifications. Le test de production a utilisé des paramètres locaux de démarrage sans appeler Kimi ou MySQL.

## Vérifications en attente

La création d'un compte réel, la connexion Kimi, l'approbation persistante d'un chauffeur, les écritures et transitions de course et les écrans authentifiés nécessitent une application Kimi de test et une base MySQL dédiée. La recherche d'adresse exige un fournisseur configuré. Le schéma ne définit aucun abonnement chauffeur à tester. Aucun essai sur téléphone physique.

La vérification HTTPS de gosafiri.com a reçu un refus 403 du tunnel Cloud et la résolution locale n'a renvoyé aucune adresse. L'état actuel du domaine et son titulaire restent à confirmer.
