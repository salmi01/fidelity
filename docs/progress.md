# Lot 4 · Équipe et suivi

Recette du 16 décembre 2026. Migration `20261216000200_team_reporting` et droits appliqués à `127.0.0.1:55438/dima_local` après validation PostgreSQL sur un cluster temporaire. Aucune écriture sur Neon, aucun déploiement et aucune activation Wallet.

| Vérification | Résultat |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `npm run build` | Réussis |
| `pnpm test` | 22 tests unitaires réussis |
| `pnpm test:local` avec `PW_CHANNEL=chrome` | 11 tests PostgreSQL et 13 tests Playwright réussis. Quatre migrations depuis le vide, sans écart Prisma |
| `pnpm db:check` | Aucun écart de solde ou de version sur les 5 cartes isolées et sur la carte locale existante |

Deux acceptations concurrentes d’une invitation produisent une seule adhésion STAFF. Les tests vérifient les refus pour les invitations expirées, utilisées et annulées, le maintien du propriétaire, le rejet des anciens liens après révocation et le retour avec une invitation neuve. Un compte révoqué ne peut plus scanner ni créditer par HTTP. La carte bloquée conserve son historique mais toutes ses sessions sont révoquées. Les accès par QR et par récupération sont refusés.

L’instant du 9 mars 2025 à 04 h 30 UTC est compté le 9 à Casablanca et le 8 à New York. Chaque commerce reçoit une carte, deux crédits et une remise. Après correction, les chiffres d’origine indiquent une carte, deux visites et zéro cadeau. Les opérations corrigées restent identifiables.

Le premier essai navigateur a échoué lors de l’ouverture anonyme avec la configuration Clerk simulée. La page publique retire désormais le fragment avant la prévisualisation authentifiée. La recette finale vérifie le passage par la page de connexion, le retour dans le même onglet avec une session signée localement, l’acceptation, les droits, la révocation et le blocage avec motif. Elle utilise Chrome en français à 320 et 390 px. La saisie du code Clerk sur une instance distante, les téléphones physiques et la relecture par un locuteur marocain restent à vérifier pour ce parcours.

# Lot 3 · Caisse

Recette locale du 16 décembre 2026. Migration `20261216000100_checkout` et droits appliqués sur `127.0.0.1:55438/dima_local` après tests PostgreSQL isolés. Aucun déploiement, aucune écriture Neon. Les deux programmes existants restent actifs, à 10 et 5 points.

| Vérification | Résultat |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `npm run build` | Réussis |
| `pnpm test` | 22 tests unitaires réussis, dont le surplus de 2 points après remise sur 12 |
| `pnpm test:local` avec `PW_CHANNEL=chrome` | 9 tests PostgreSQL et 12 tests Playwright réussis. Trois migrations depuis une base vide, aucun écart Prisma |
| `pnpm db:check` | Aucune divergence sur 3 cartes en recette et aucune carte sur la base persistante au moment de la mise à niveau |

Le journal conserve l’acteur, la version, la clé d’idempotence et le motif des corrections. Les tests PostgreSQL couvrent l’échec de projection après insertion, le rejeu après changement du solde, la collision entre deux cartes, la concurrence entre deux employés, les droits et le blocage. Le contrôle des soldes n’écrit rien.

Dans Chrome en français, la caisse RTL a été vérifiée à 320 et 390 px avec sessions de test signées localement. Le test lit une image du QR client et un flux vidéo simulé, vérifie l’arrêt de la piste et la saisie après refus de caméra. Une réponse est volontairement perdue après le premier crédit puis rejouée après rechargement. Le parcours atteint 10 points, annule une confirmation, remet une seule récompense, vérifie zéro sur les deux écrans et corrige la remise avec motif.

La relecture linguistique et les essais sur caméras réelles Safari iPhone et Chrome Android restent à faire. Les autorisations du navigateur et le sélecteur de fichiers suivent la langue du système. Le test Clerk distant n’a pas été relancé pour ce lot. Aucun travail sur les lots 4 et 5.

# Lot 2 · Carte web

Recette locale du 15 décembre 2026. Le lot 2 utilise le cluster PostgreSQL de développement du poste. La branche Neon et le commerce CoffeeShop n’ont reçu aucune modification. L’instance Clerk de développement reste celle des commerçants. Les pages client ne chargent pas Clerk.

## Résultats vérifiés

| Vérification | Résultat |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Réussis |
| `pnpm test` | 20 tests unitaires réussis |
| `pnpm test:local` | 8 tests PostgreSQL et 11 tests Playwright réussis. Deux migrations à partir du vide et aucune différence avec le schéma Prisma |
| Mise à niveau de la base locale existante | Seconde migration et droits appliqués. Deux rôles OWNER actifs vérifiés avec le compte indiqué et le rôle SQL applicatif |
| `pnpm audit --prod` | Aucune vulnérabilité connue signalée lors de l’installation |

Le navigateur en français a exercé le parcours RTL à 320 et 390 px. Les tests ont décodé le QR public affiché et le PNG téléchargé, puis le QR personnel avant et après récupération dans un contexte de navigation isolé. Deux cartes de programmes distincts coexistent dans le même profil. La lecture de l’autre carte a été refusée dans le second profil. L’impression a été contrôlée avec l’émulation du média print. Les essais SQL vérifient les contraintes composites, le gel du programme, les activations concurrentes et les sessions invalides. Les droits HTTP commerçant sont exercés avec des jetons de test signés localement et vérifiés par le middleware.

Le [guide de recette](../README.md) décrit les deux commerces fictifs et le redémarrage. Le café est actif avec dix points pour un café offert. La boulangerie est disponible pour personnaliser puis activer un second programme. Le solde de départ est nul. Aucune opération de caisse du lot 3 n’est disponible.

Les essais de ce lot n’incluent ni scan papier sur téléphone réel, ni livraison de courriel Clerk, ni déploiement public. Le QR du poste utilise localhost. Un domaine de test HTTPS sera nécessaire pour un autre appareil. La relecture linguistique reste à effectuer avant le pilote.

---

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
