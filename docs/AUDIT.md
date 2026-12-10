# Audit des phases 1 et 2

Base auditée : `main` à `1870530c44c4068632f22acf92321cc0cd95b6f2`. Le dépôt contient 104 fichiers suivis. Son historique principal comporte trois commits. La branche distante `fix/blank-screen` et la référence Git de la [PR nº 1](https://github.com/richesman25-beep/gosafiri2/pull/1) pointent sur `e8d6e73`.

## Démarrage et livraison

| Gravité | Constat et cause | Traitement |
| --- | --- | --- |
| Bloquante | `index.html` référence `src/main.tsx`, absent. Vite échoue avant la transformation des modules. | Monter React dans un navigateur avec React Router, les fournisseurs de contexte et un écran de repli. |
| Bloquante | Six imports de pages sans fichier. Fournisseur tRPC, hooks, CSS global, utilitaires et primitives UI également absents. Aucun commit accessible ne contient les pages d'origine. | Réutiliser les composants suivis et restaurer les modules nécessaires. |
| Bloquante | Le JWKS Kimi construit son URL au chargement, ce qui fait échouer le backend local sans configuration OAuth. | Initialiser le JWKS lors de la vérification d'un jeton et conserver les exigences de production. |
| Haute | La PR nº 1 monte React, mais remplace les espaces métier par des écrans d'attente et laisse les autres imports cassés. Son manifeste Render omet les prérequis OAuth/MySQL. | Retenir le principe du montage, sans fusion. |
| Haute | Les migrations Drizzle contiennent trois instantanés et un journal, sans SQL associé. Le seed est un squelette. | Reconstituer une chaîne de migrations sur une base jetable avant toute intervention sur une base existante. |
| Moyenne | Aucun workflow CI ni configuration de production sur main. Le fichier CNAME mentionne gosafiri.com. | Documenter le mode Node et vérifier séparément DNS, propriété et hébergement avant publication. |
| Moyenne | Vitest ne trouve aucune suite et ESLint signale onze erreurs. | Ajouter des tests de démarrage et de permissions et corriger les diagnostics. |

Le README initial est celui du modèle Vite. `npm ci` réussit avec le verrou npm sous Node 24. L'APK compilé est documenté comme une démonstration sans réservation ni connexion, et le commit qui le livre précise que ses sources restaurées se trouvent dans un autre environnement. L'archive contient du JS compilé, sans fichiers TypeScript d'origine.

## Fonctionnalités repérées

| Domaine | État à la base auditée |
| --- | --- |
| Identité | OAuth Kimi, session JWT en cookie et utilisateurs MySQL. Inscription et réinitialisation locales absentes. |
| Passager | Procédures persistantes pour profil, demande, historique, annulation et note. L'écran correspondant est absent. |
| Chauffeur | Profil et véhicule, validation, disponibilité, position, acceptation, étapes de course, historique et estimation des gains côté API. Téléversement de documents et propositions de prix absents. |
| Administration | Rôle contrôlé par tRPC côté serveur. API pour utilisateurs, validation des chauffeurs, courses, pays, barèmes, promotions et statistiques. Signalements, journaux d'audit et gestion des abonnements absents. |
| Cartographie | Leaflet et composants d'adresse conservés, sans module de géocodage. L'explorateur calcule une proximité à vol d'oiseau. Aucun calcul routier fiable identifié. |
| Messagerie et notifications | Tables et procédures persistantes. Notifications internes et rafraîchissement par polling côté composants, sans preuve de push. |
| Paiement | Espèces et portefeuille interne. La recharge crédite directement sans paiement vérifié. Commission existante, avec défaut de 15 % dans les contrats. Aucun abonnement chauffeur à 1 USD. |

## Sécurité avant pilote

- **Critique pour la mise en service.** Le portefeuille crédite des soldes sans confirmation de paiement. Vérifier les transitions et opérations monétaires atomiquement et réserver la recharge à un mécanisme autorisé.
- **Haute.** Le callback OAuth décode un état fourni par le navigateur sans vérifier qu'il correspond à une demande de cette session. L'identifiant d'application extrait du jeton n'est pas rapproché de l'application attendue. Valider l'état, l'émetteur, le destinataire et les contraintes prises en charge par Kimi avant exposition.
- **Haute.** Les API de découverte exposent des coordonnées précises et un numéro de téléphone aux comptes connectés. Les messages peuvent être envoyés hors relation de course. Limiter les données et les destinataires côté serveur.
- **Haute.** L'acceptation lit l'état puis écrit sans condition sur l'état lu. Les transitions et écritures du portefeuille présentent aussi des risques de concurrence. Ajouter des opérations conditionnelles et des tests avec concurrence réelle.
- **Haute.** Distance et durée fournies par le client participent au calcul du tarif. Vérifier les coordonnées, calculer les mesures routières de façon fiable et protéger le devis.
- **Haute.** `npm audit` remonte 29 alertes sur le verrou de départ, dont 14 hautes et une critique concernant `cross-spawn`. Examiner l'exposition et les mises à jour séparément, avec tests de régression.
- **Moyenne.** Session d'un an, cookie intersite hors localhost et aucune limitation générale de débit repérée. Réduire la durée, revoir CSRF/révocation et limiter les appels sensibles.

Analyse défensive du code et du verrou. La propriété du domaine, un fournisseur OAuth actif et une base de test compatible restent à confirmer. Les secrets et les enregistrements existants ne sont pas requis pour examiner le code.

GitHub confirme que la PR nº 1 est ouverte et vise `main` depuis `fix/blank-screen`. Le SHA-256 de l'APK correspond à celui livré dans le dépôt. Le tunnel Cloud refuse la requête vers gosafiri.com avec un statut 403 et la résolution locale n'a renvoyé aucune adresse. Cela ne permet pas d'établir le statut du domaine.
