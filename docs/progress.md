# Lot 1 · Socle

Recette du 14 décembre 2026 sous Windows, avec Node 22.24.0, pnpm 10.34.10, PostgreSQL 18 et Chrome. Le dossier de départ comportait uniquement le cahier des charges, sans historique Git.

## Périmètre livré

- App Router, TypeScript strict, accueil et écrans sur mesure en darija, catalogue commun et quantités régionales. Le nom de travail est « ديما ».
- Connexion et inscription Clerk par code, déconnexion, espace de sélection, création sous autorisation pilote et consultation limitée aux adhésions actives.
- Migration Prisma, politiques PostgreSQL, droits SQL séparés, commande pilote et données de deux commerces fictifs. L’ouverture d’un commerce crée uniquement le brouillon vide prévu au contrat.
- Le lot 2 n’a pas démarré. Les écrans de configuration, la carte, les QR, les opérations de caisse, les invitations et Wallet sont hors de cette livraison.

## Vérifications

Les prérequis et commandes détaillées figurent dans le [guide local](../README.md).

| Commande ou scénario | Résultat |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm exec prisma validate` | Réussis |
| `pnpm test` | 17 tests unitaires réussis, dont les six formes de quantité, les noms mixtes, les entrées interdites et les erreurs localisées |
| `pnpm test:local` · PostgreSQL réel | Base vide, migration, contrôle de conformité avec Prisma, double chargement et 7 tests réussis |
| `pnpm test:local` · sessions simulées | 8 tests Playwright réussis. Signatures vérifiées par Clerk avec clé RSA éphémère. Contrôles HTTP et navigateur en français |
| `pnpm test:clerk` · service Clerk de développement | 1 parcours Playwright réussi avec le code de test, inscription, déconnexion, reconnexion, création et refus intercommerce |
| `pnpm build` | Compilation de production réussie. Accueil statique et routes de compte et API dynamiques |
| `pnpm audit` | Aucune vulnérabilité connue signalée lors du contrôle, après verrouillage de la dépendance transitive Effect à 3.22.1 |

### Isolation et autorisation

Les tests SQL exécutent les requêtes du serveur avec le rôle applicatif restreint. Ils vérifient le masquage des autres commerces jusque dans une lecture Prisma sans filtre, la disparition du contexte à la fin de la transaction, le refus des écritures directes sur les accès et rôles, la suspension, la désactivation et les rôles différents du même compte. Deux créations concurrentes du même slug ne produisent qu’un commerce. Un échec forcé pendant l’insertion du brouillon annule aussi la création du commerce et de son propriétaire.

Les cas HTTP couvrent le 401 sans session valide, le 403 pour origine étrangère ou création sans autorisation, le 404 hors commerce, le 409 pour slug pris et le 422 pour rôle injecté dans le JSON. Avec une session Clerk de développement, la lecture du commerce créé a répondu 200 et celle du café fictif 404.

### Interface et limites

Les contrôles Playwright vérifient la langue ary, le sens RTL, la navigation au clavier, le texte des erreurs, la page inconnue, le nom « Café النخيل », les codes de gauche à droite et l’absence de débordement horizontal à 320 et 390 px. L’accueil a aussi été contrôlé à 1440 px. Les captures sont locales et ignorées par Git.

Les essais ont utilisé un navigateur de bureau redimensionné. Aucun essai physique sur iOS ou Android, envoi réel de courriel, déploiement Netlify ou connexion Neon de production. Une relecture par un locuteur marocain reste à faire avant le pilote. Les messages fournis par Clerk hors de l’interface, notamment les courriels et les éventuels défis anti-robots, dépendent de l’instance.

L’instance Clerk temporaire a été créée sans compte payant via la CLI en mode accountless. Les clés générées sont uniquement dans le répertoire de travail ignoré `.qa/identity`. Les utilisateurs de test sont fictifs. Utiliser une instance de développement dédiée pour la suite. Les clusters PostgreSQL de recette ont été arrêtés et supprimés. La base de travail persistante reste à configurer selon le README.

ESLint 9.39.5 est conservé pour la plage de compatibilité du plugin React de la configuration Next. Cette branche ne reçoit plus de maintenance. Réévaluer lors de la mise à jour de cette configuration.
