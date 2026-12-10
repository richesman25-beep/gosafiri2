# Sécurité

Les rôles administratifs sont appliqués par les procédures tRPC côté serveur. Le cookie de session est inaccessible à JavaScript. Le démarrage public local fonctionne sans secret et la vérification de session exige une clé configurée. La restauration ajoute un état OAuth aléatoire lié à un cookie de courte durée et vérifie que le jeton retourné correspond à l'identifiant client. Le flux reste à valider avec un compte Kimi réel, y compris les contraintes d'émetteur et d'audience.

Conserver les secrets serveur dans l'environnement privé. Si une valeur a déjà été publiée, la révoquer chez le fournisseur, la renouveler et examiner les accès concernés.

Les principaux blocages avant pilote concernent l'exposition des positions, les contacts hors course, la recharge du portefeuille, les transitions concurrentes, la durée et la révocation des sessions et les dépendances signalées par npm. Les causes et traitements sont détaillés dans l'audit. [Audit](AUDIT.md)
