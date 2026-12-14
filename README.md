# ديما · Socle de fidélité

Le lot 1 permet à un commerçant de s’inscrire, de se connecter, de retrouver ses commerces et, après autorisation, d’en créer un. L’interface est en darija marocaine, en écriture arabe de droite à gauche. « ديما » est un nom de travail.

Le dépôt contient le [cahier des charges](CODEX_MVP_FIDELITE.md) et le [bilan de recette](docs/progress.md). Aucune route de configuration de programme, de carte, d’affiche, de scan ou de Wallet n’est ouverte.

## Vérifier le projet sans compte externe

Utiliser Node 22.24.0 LTS, pnpm 10.34.10 et PostgreSQL 18 avec ses outils en ligne de commande. Le fichier `.nvmrc` et le champ `packageManager` indiquent les versions testées. Le fichier `pnpm-lock.yaml` verrouille les résolutions. Si pnpm manque, installer `npm install --global pnpm@10.34.10` ou utiliser Corepack.

```sh
pnpm install --frozen-lockfile
pnpm db:generate
pnpm lint
pnpm typecheck
pnpm test
pnpm exec playwright install chromium
pnpm test:local
```

Avec Chrome déjà installé, définir `PW_CHANNEL=chrome` à la place du téléchargement Chromium. Sous PowerShell, pour choisir explicitement les binaires PostgreSQL et Chrome, utiliser les lignes suivantes.

```powershell
$env:PG_BIN = 'C:\Program Files\PostgreSQL\18\bin'
$env:PW_CHANNEL = 'chrome'
pnpm test:local
```

Le script utilise `initdb` et `pg_ctl` comme utilisateur normal. Il démarre un cluster temporaire sur 127.0.0.1 avec mots de passe aléatoires et port libre. Il applique la migration sur une base vide, accorde les droits, lance deux fois le jeu de démonstration, contrôle les commandes pilote puis exécute les tests PostgreSQL. `pnpm test:db` s’arrête à ce stade.

La suite complète compile Next.js dans `.next-qa`, démarre le serveur sur localhost et lance Playwright. Les identités sont fictives. Le middleware Clerk vérifie les signatures RSA avec une clé publique éphémère. Aucune route de test ni dérogation à l’authentification n’existe dans l’application. Les captures locales sont sous `.qa/home-*.png`. Le script arrête PostgreSQL et retire son répertoire temporaire à la fin. Ne pas exécuter deux compilations Next simultanément.

## Préparer le développement interactif

### 1. PostgreSQL local

Sur un cluster de développement dédié, ouvrir `psql` avec l’administrateur et exécuter une fois les commandes suivantes. Utiliser trois mots de passe distincts. Les commandes `\password` ouvrent une saisie masquée.

```sql
CREATE ROLE dima_migrate LOGIN;
CREATE ROLE dima_app LOGIN;
CREATE ROLE dima_operator LOGIN;
\password dima_migrate
\password dima_app
\password dima_operator
CREATE DATABASE dima_local OWNER dima_migrate;
```

Le rôle applicatif ne doit posséder aucune table, hériter d’aucun des deux autres rôles ni avoir les privilèges superutilisateur ou BYPASSRLS. Sur Neon, vérifier les privilèges des rôles. Utiliser une branche ou une base isolée par environnement et une connexion mutualisée au runtime. Conserver la connexion directe uniquement dans l’étape de migration.

### 2. Variables locales

Copier `.env.example` dans `.env`. Renseigner les valeurs servant à Next.js puis placer les connexions d’exploitation dans les deux fichiers séparés ci-dessous. Aucun de ces fichiers privés ne doit être versionné. Encoder les caractères spéciaux des mots de passe dans les URL.

| Fichier | Variable | Valeur ou usage |
| --- | --- | --- |
| `.env` | `APP_ORIGIN` | `http://localhost:3000` sans chemin ni barre finale. HTTPS hors boucle locale. Utiliser exactement cette origine dans le navigateur |
| `.env` | `DATABASE_URL` | `postgresql://dima_app:MOT_DE_PASSE@127.0.0.1:5432/dima_local` |
| `.env` | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clé publique de développement `pk_test_…`, disponible au build |
| `.env` | `CLERK_SECRET_KEY` | Clé serveur `sk_test_…` de la même instance |
| `.env` | `CLERK_JWT_KEY` | Facultative. Clé publique PEM de cette instance pour la vérification locale, à renouveler lors des rotations. Vide par défaut pour utiliser le mécanisme de clés de Clerk |
| `.env.migration` | `DIRECT_URL` | URL directe de `dima_migrate` sur la même base, lue par Prisma CLI |
| `.env.operator` | `PILOT_DATABASE_URL` | URL de `dima_operator` sur cette base. Ce rôle administre uniquement les autorisations pilote |
| `.env.operator` | `SEED_DATABASE_URL` | URL locale du propriétaire des tables pour les données fictives. Hôte 127.0.0.1, base `dima_local`, sans paramètres |
| `.env.operator` | `DEMO_OWNER_A`, `DEMO_STAFF_A`, `DEMO_OWNER_B`, `DEMO_STAFF_B` | Facultatives. Identifiants Clerk des comptes de développement pour les deux commerces |
| `.env` | `CARD_QR_SIGNING_KEY`, `RATE_LIMIT_KEY`, `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` | Réservées, laisser vides |
| `.env` | `GOOGLE_WALLET_ENABLED` | Conserver `false` |

L’instrumentation Node valide les variables du lot 1 au démarrage et indique seulement les noms incorrects. Les variables de l’opérateur et du propriétaire de base restent hors du processus web. Ne jamais fournir de secrets de production aux tests ni aux prévisualisations.

### 3. Clerk et démarrage

Configurer une instance de développement Clerk avec adresse électronique obligatoire, vérification par code à l’inscription et code comme méthode de connexion. Le formulaire accepte aussi le mot de passe si Clerk le réclame à l’inscription. Prévoir un minimum de 15 caractères dans ce cas. Le parcours du lot 1 ne traite pas les autres champs obligatoires, le second facteur ou les tâches de session supplémentaires. Désactiver les exigences supplémentaires sur l’instance dédiée à la recette.

```sh
pnpm db:migrate
psql -h 127.0.0.1 -U dima_migrate -d dima_local -v ON_ERROR_STOP=1 -f prisma/grants.sql
pnpm db:seed
pnpm dev
```

Ouvrir [l’accueil local](http://localhost:3000). Les commandes de droits sont réexécutables. Elles séparent le propriétaire de migration, le serveur web et l’opérateur. `pnpm db:migrate` exécute `prisma migrate deploy`. En déploiement, réserver cette commande à une seule étape contrôlée avant la bascule. Le build ne migre aucune base.

Pour contrôler le build et le démarrage hors mode développement, arrêter le serveur de développement puis lancer `pnpm build` et `pnpm start -H localhost`. Après un changement de clé publique, reconstruire le client.

## Recette fonctionnelle

1. Ouvrir « حل حساب جديد », saisir un e-mail de test, vérifier le code et terminer les éventuelles exigences du formulaire. Un compte sans commerce et sans accès pilote voit un état vide. Relever son identifiant `user_…` dans le tableau de bord Clerk.
2. Depuis le poste de l’opérateur, exécuter `pnpm pilot enable user_IDENTIFIANT`. Recharger `/app`, saisir un nom comme « Café النخيل » et valider. Le commerce s’ouvre sous `/app/[merchantId]` avec le rôle propriétaire, un slug aléatoire et le fuseau Africa/Casablanca. Un propriétaire peut répéter cette opération.
3. Exécuter `pnpm pilot disable user_IDENTIFIANT`. Vérifier que la création est refusée dès la prochaine requête. Cette commande ne révoque pas les adhésions existantes.
4. Pour comparer les rôles, affecter quatre comptes Clerk de développement distincts aux variables `DEMO_*` puis relancer `pnpm db:seed`. Le jeu de démonstration est additif. Un changement d’identifiant n’efface pas les comptes déjà liés et une nouvelle exécution ne réactive pas une autorisation retirée. Les identifiants fictifs par défaut ne permettent aucune connexion.
5. Dans la session STAFF du café, ouvrir les deux URL API ci-dessous. La première doit répondre 200 avec le rôle STAFF. La seconde doit répondre 404, sans nom ni indication sur l’existence du commerce. Répéter en sens inverse avec le personnel de la boulangerie. Vérifier aussi le refus sans session dans un profil vierge.
6. Avec des clés de développement et les adresses de test Clerk activées, lancer `pnpm test:clerk`. Ce test utilise une nouvelle adresse fictive `+clerk_test@example.com` et le code de test Clerk. Il crée un utilisateur sur l’instance de développement, teste la déconnexion, la reconnexion, l’accès pilote, la création et les lectures HTTP. Utiliser une instance jetable. La base PostgreSQL est éphémère. Aucun courriel réel n’est attendu.

| Commerce de démonstration | URL relative |
| --- | --- |
| Café النخيل | `/api/merchants/51c91c28-e271-4477-9eb0-c10ffbba1001` |
| مخبزة الياسمين | `/api/merchants/51c91c28-e271-4477-9eb0-c10ffbba1002` |

## Architecture et limites du lot

- Next.js App Router, TypeScript strict, Node et Prisma avec `@prisma/adapter-pg`. Une instance Prisma réutilisable par processus. Le proxy Clerk vérifie la session, puis les routes et pages obtiennent l’acteur côté serveur.
- Les routes valident les entrées avec Zod. Les pages serveur appellent les mêmes services dans `src/modules/merchants`. Chaque lecture filtre sur l’acteur, l’adhésion active et le commerce actif. PostgreSQL ajoute des politiques RLS avec une identité locale à la transaction. Le serveur constitue la frontière de confiance pour cette identité. Ne jamais donner la connexion SQL à un navigateur.
- Les créations passent par la fonction SQL `public.open_merchant`. Elle verrouille l’autorisation pilote, crée le commerce, l’adhésion OWNER et un brouillon vide dans la même transaction. L’application n’a pas d’accès direct en écriture aux tables. Le brouillon n’est ni consultable ni modifiable dans ce lot.
- `GET /api/merchants?after=UUID` liste au plus 20 commerces. `GET /api/merchants/[merchantId]` lit une fiche. Ces deux lectures du socle permettent la vérification HTTP sans anticiper les routes programme. `POST /api/merchants` accepte un objet JSON avec `name`, éventuellement `slug` normalisé et `timezone` IANA. L’origine doit correspondre à `APP_ORIGIN`. Les champs supplémentaires sont rejetés. Les réponses privées ne sont pas mises en cache partagé.
- Les erreurs métier exposent `code` et `requestId`. Les composants affichent le catalogue `src/i18n/ary.ts`. Les courriels de vérification et les éventuels défis anti-robots dépendent de Clerk. Personnaliser les modèles de l’instance en darija avant le pilote. Les interfaces du navigateur restent externes.

Les choix d’intégration suivent les guides de [Clerk pour les codes](https://clerk.com/docs/guides/development/custom-flows/authentication/email-sms-otp), de [Clerk pour la session serveur](https://clerk.com/docs/reference/nextjs/app-router/auth), de [Prisma pour PostgreSQL](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql), de [Neon pour Prisma](https://neon.com/docs/guides/prisma) et de [Netlify pour Next.js](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/).
