# Cliyan · كليان · Carte de fidélité web

## Cliyan V2 · lot 06

Le propriétaire peut publier ses coordonnées sur les cartes web, Google Wallet et Apple Wallet. Le client peut ajouter, modifier ou effacer son prénom. La migration, les vérifications et la recette sur téléphone figurent dans le [guide des cartes enrichies](docs/cartes-enrichies.md).

## Cliyan V2 · lot 05

[Apple Wallet](docs/apple-wallet.md) ajoute un pass storeCard depuis la carte web et une démo de 24 heures sans code de caisse. Les émissions et la maintenance sont désactivées par défaut. La migration additive `20261223000300_apple` et les droits de `prisma/grants.sql` précèdent toute activation. Les tables du schéma privé `apple` sont gérées par SQL. Google et la caisse gardent leurs parcours indépendants. Les tests locaux utilisent OpenSSL 3, une autorité temporaire, PostgreSQL isolé, Chrome et des doublures réseau. La recette iPhone reste à effectuer avec Apple Developer sur un site HTTPS isolé.

## Cliyan V2 · lot 04

La [démo interactive](docs/demo-interactive.md) permet de tester les dix modèles du lot 03 sur l’accueil. Le mode web fonctionne seul. L’essai Google Wallet reste facultatif et désactivé par défaut. La classe dédiée, la migration `20261223000200_demo`, les droits, les quotas, la recette Android et le retour arrière sont détaillés dans le guide. Aucun déploiement dans ce lot.

## Cliyan V2 · lot 03

Le [guide de personnalisation](docs/personnalisation.md) décrit l’éditeur, la migration additive, les droits SQL, les logos, la synchronisation des classes Google et le retour arrière. Il complète les procédures historiques ci-dessous. Appliquer les migrations et les droits avant d’utiliser cette version sur un nouvel environnement.

Les lots 1 à 5 couvrent l’espace commerçant, le programme, l’affiche, la carte web sans compte, la caisse, l’équipe, le suivi quotidien et une copie facultative dans Google Wallet. L’interface est en darija marocaine, en écriture arabe de droite à gauche.

Le dépôt contient le [cahier des charges](CODEX_MVP_FIDELITE.md) et le [bilan de recette](docs/progress.md). Google Wallet est désactivé par défaut.

## Site commercial Cliyan

[Identité visuelle](docs/brand/README.md) · [Identité V2](docs/GOAL_CLIYAN_V2.md) · [Objectif initial](docs/CODEX_GOAL_CLIYAN.md) · [Vérifications avant lancement](docs/launch-checklist.md)

Dans l’installation locale configurée, lancer `npm run dev` avec Node 22. Le script predev vérifie PostgreSQL local, voir plus bas. Garder `APP_ORIGIN=http://localhost:3000` et `GOOGLE_WALLET_ENABLED=false`. Aucun nouveau secret, service, changement DNS ou migration nécessaire pour la refonte. Les quatre pages sont prérendues. Le serveur vérifie toujours sa configuration existante au démarrage.

1. Sur [l’accueil](http://localhost:3000/#demo), choisir « جرّب الكارط ديال محلك ». Entrer « قهوة Atlas », conserver le café, ajouter deux points, remettre le cadeau à 9/9 puis recommencer à 7/9. Effacer le nom pour retrouver Café Atlas. L’essai local ne crée ni carte, ni session, ni opération. Seul un clic explicite sur un bouton Wallet peut ouvrir une session de démo isolée de 24 h. Les liens et la FAQ restent utilisables sans JavaScript.
2. Tester la connexion et l’inscription. Un compte seul ne donne pas le droit de créer un commerce. Les [demandes d’activation, d’aide, de support Google Wallet et de confidentialité](http://localhost:3000/contact) ouvrent le logiciel de messagerie vers support@cliyan.com. Voir le [dossier de publication Google Wallet](docs/google-wallet/publication.md).
3. Lire les projets de [confidentialité](http://localhost:3000/privacy) et de [conditions](http://localhost:3000/terms) depuis le pied de page, l’inscription et l’obtention de carte. Les textes sont dans `src/i18n/`.
4. Pour la recette isolée, exécuter successivement `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` puis `pnpm test:local` avec `$env:PW_CHANNEL = "chrome"` sous Windows. Les captures du site sont sous `.qa/brand/`. Ne pas publier le dossier de recette.

Les URL de partage et canoniques ciblent https://cliyan.com indépendamment de la configuration locale. Un build local ou de prévisualisation interdit l’indexation. Le contexte Netlify `CONTEXT=production` et l’origine publique exacte sont tous deux nécessaires au build de production pour autoriser uniquement l’accueil.

## Lot 5 · Google Wallet

### Recette sans compte Google

Sur ce poste, la cinquième migration et les droits ont été appliqués à la base de développement. Sur une autre base locale déjà configurée, vérifier la cible de `DIRECT_URL`, lancer `pnpm db:migrate`, appliquer `prisma/grants.sql` avec le propriétaire de migration et lancer `pnpm db:generate`. Ne pas réinitialiser la base.

```powershell
$env:PW_CHANNEL = "chrome"
pnpm test
pnpm test:local
```

La recette recrée une base jetable. Un fournisseur en mémoire vérifie les crédits, les débits, les corrections, les pannes et le blocage. Chrome vérifie d’abord la carte web seule. Un deuxième serveur de test utilise une clé RSA éphémère et des réponses HTTP Google simulées. Il contrôle le bouton arabe, la session de carte, la validation des entrées et le lien signé. La navigation vers Google est interceptée. Aucun faux fournisseur n’est activable dans le serveur normal.

### Essai réel avec un émetteur de démonstration

1. Créer ou utiliser un [émetteur Google Wallet](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/issuer-onboarding) dédié aux essais. Vérifier le [mode démo et le compte de test](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/request-publishing-access). Le choix du mode démo dépend du compte Google. Le commutateur de l’application ne le garantit pas.
2. Activer l’API Google Wallet dans le projet Cloud de test. Autoriser le [compte de service avec le rôle Developer](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/auth/rest) chez l’émetteur. Garder le fichier JSON hors du dépôt. Ne pas partager la clé dans une conversation.
3. Dans l’environnement serveur de test, renseigner les quatre variables du tableau ci-dessous. Pour un fichier dotenv, mettre le JSON compact sur une ligne entre apostrophes en conservant les séquences `\n` de la clé PEM. Utiliser un logo public HTTPS conforme aux [consignes de Google](https://developers.google.com/wallet/retail/loyalty-cards/resources/brand-guidelines). La classe utilise le nom du commerce, le titre, la couleur et le logo du programme. Le logo commun sert de repli. Ne pas utiliser de données réelles.
4. Redémarrer avec `npm run dev`. Ouvrir [la carte du café](http://localhost:3000/join/demo-nakhil) avec une carte fictive, conserver le lien de récupération et utiliser le bouton officiel. Le compte test doit voir la carte, le QR personnel et le nombre de points. La classe est créée à la première émission avec `UNDER_REVIEW`. Vérifier son statut si Google refuse la création de l’objet.
5. Créditer la carte en caisse puis lancer `pnpm wallet:run` pour exécuter un passage local. Comparer le solde web et la copie Wallet. Répéter avec une remise et une correction. Sur une carte jetable, tester le blocage, le refus immédiat en caisse puis la désactivation côté Google après reprise. Utiliser une origine HTTPS de test accessible pour les téléphones réels. Consigner séparément Android et iPhone, l’état de la classe et le délai observé.
6. Remettre `GOOGLE_WALLET_ENABLED=false` et redémarrer pour masquer le bouton et suspendre les appels. Les objets déjà émis ne sont pas retirés par cette action. Terminer les désactivations avant de suspendre le traitement. Conserver l’identifiant d’émetteur stable pour les cartes liées.

### Synchronisation et reprise

Le POST `/api/cards/[id]/wallet/google` requiert une session de cette carte, la même origine et un corps JSON vide `{}`. Les demandes sont limitées à dix par minute par carte. La liaison PENDING et le travail à faire sont enregistrés avant le premier appel. Une classe correspond à un programme et un objet à une carte. Le [lien signé](https://developers.google.com/wallet/retail/loyalty-cards/web) référence l’objet existant. Ne journaliser ni le lien ni le QR. La copie contient le QR personnel, le solde, le nom du commerce et les informations du programme. Elle ne contient ni le lien de récupération ni les identifiants Clerk.

Les mises à jour de version et le blocage alimentent la file dans PostgreSQL. Les appels réseau se font hors transaction avec un délai global de 9 secondes par objet. Les synchronisations utilisent un solde absolu et le QR signé avec la clé courante. Un bail de 60 secondes et un jeton empêchent une confirmation tardive d’effacer une mise à jour. Un blocage est prioritaire. Un passage de réconciliation est prévu 24 heures après une synchronisation réussie. Une désactivation confirmée retire la tâche.

La [fonction Netlify planifiée](https://docs.netlify.com/build/functions/scheduled-functions/) `netlify/functions/wallet-sync.ts` passe toutes les heures, soit 24 passages par jour et 720 sur 30 jours. Chaque passage traite jusqu’à douze lots de quatre objets et une classe. La première émission peut aussi initialiser sa classe. Le processus réutilise sa connexion locale au pool. Sur Netlify, fournir les variables serveur aussi aux fonctions. Même désactivée, une fonction planifiée déployée peut être invoquée mais ne contacte ni PostgreSQL ni Google. En local, lancer la commande manuellement. Le rapport donne la durée et les compteurs de résultats. Comparer les consommations réelles Netlify et PostgreSQL à ces volumes avant le pilote.

En cas d’échec, les quatre nouvelles tentatives deviennent éligibles après 5, 10, 20 puis 40 minutes, au prochain passage. Après le cinquième échec, surveiller `WALLET_RETRY_LIMIT`. Corriger la cause, puis utiliser les commandes suivantes avec le rôle opérateur séparé. Une reprise ne crédite aucun point.

```sh
pnpm wallet:admin list
pnpm wallet:admin retry <merchantId> <cardId>
pnpm wallet:run
```

## Essayer le lot 4 sur ce poste

Lancer `npm run dev` à la racine. Aucun nouveau secret. Sur une autre base locale déjà configurée, contrôler `DIRECT_URL` dans `.env.migration`, exécuter `pnpm db:migrate`, appliquer `prisma/grants.sql` avec le rôle de migration et lancer `pnpm db:generate`. Le serveur web conserve le rôle restreint `dima_app`. Le lot 4 n’utilise aucun service de courriel supplémentaire.

### Ajouter puis retirer un employé

1. Se connecter comme propriétaire et ouvrir [l’équipe du café](http://localhost:3000/app/51c91c28-e271-4477-9eb0-c10ffbba1001/team). Cliquer sur « وجد رابط الدعوة ». Copier le lien affiché une seule fois. Le communiquer en privé. Il reste valable 24 heures, sauf révocation ou utilisation.
2. Ouvrir le lien dans un autre profil de navigateur sur le même ordinateur. Utiliser un second compte Clerk de développement. Le profil doit autoriser le stockage de session. Se connecter ou créer un compte et terminer le parcours dans le même onglet. Vérifier le nom du commerce avant d’accepter. L’accès pilote ne sert qu’à créer un commerce.
3. Vérifier que le nouveau membre peut utiliser la caisse et ne voit ni les chiffres ni la gestion de l’équipe. Les comptes sont identifiés par leur identifiant Clerk. Actualiser la page équipe du propriétaire, choisir « حبس الدخول » sur le compte de test et confirmer. Une nouvelle requête de caisse doit être refusée, même sans déconnexion. Les opérations existantes restent dans le journal.
4. Pour tester l’annulation avant acceptation, créer une nouvelle invitation, cliquer sur « حبس الدعوة », confirmer et essayer le lien. Un compte révoqué a besoin d’une invitation créée après sa révocation. Un propriétaire ne peut pas être rétrogradé par ces liens.

Le jeton aléatoire de 32 octets reste dans le fragment du lien jusqu’à l’ouverture. Le navigateur efface ce fragment, conserve le jeton dans le stockage de l’onglet pendant la connexion et le transmet uniquement dans le corps des POST de prévisualisation et d’acceptation. La base garde son empreinte SHA-256. La prévisualisation nécessite une session et ne consomme pas la demande. L’acceptation impose STAFF. Le premier compte éligible qui accepte obtient l’accès. La limite commune est de 20 essais par minute et par compte.

### Suivre et bloquer

Ouvrir [le tableau de bord du café](http://localhost:3000/app/51c91c28-e271-4477-9eb0-c10ffbba1001) comme propriétaire. Choisir une date ou actualiser les chiffres. Une journée va de minuit inclus au minuit suivant exclu, dans le fuseau du commerce. Les créations de cartes, les visites créditées et les cadeaux remis sont distincts. Les corrections retirent les opérations des chiffres de leur journée d’origine. Le journal conserve les deux écritures.

Utiliser uniquement une **carte fictive jetable** pour tester « حبس الكارط ». La retrouver par date de création ou de mouvement et vérifier les quatre derniers caractères. Saisir un motif sans donnée personnelle et confirmer. Le blocage est définitif dans cette version. Il invalide les sessions de cette carte, le lien de récupération, le QR et la saisie manuelle. Une page déjà ouverte peut garder son dernier affichage jusqu’à l’actualisation. Le solde et le journal sont conservés.

Les lectures propriétaire `GET /api/merchants/[merchantId]/summary` et `GET /api/merchants/[merchantId]/operations` acceptent `day=YYYY-MM-DD` et le curseur `after` renvoyé par la page précédente. Une requête couvre une journée, avec dix lignes par page. Pour la recette automatisée, lancer `pnpm test:local` avec `PW_CHANNEL=chrome` si Chrome est installé. Les tests utilisent un cluster jetable et des sessions signées localement.

## Essayer la caisse du lot 3

Sur ce poste, lancer `npm run dev`. La base de travail utilise le port 55438. Le lot 3 reprend les clés de signature et de limitation du lot 2, sans nouvelle variable. Pour mettre à niveau une autre base locale, appliquer `pnpm db:migrate` puis `prisma/grants.sql` avec le rôle de migration et le port de cette base avant le démarrage. Ne pas réinitialiser les données.

1. Ouvrir [la carte du café](http://localhost:3000/join/demo-nakhil) dans un onglet et prendre une carte à zéro. Garder cet onglet pour vérifier le solde.
2. Avec le compte commerçant, ouvrir [la caisse du café](http://localhost:3000/app/51c91c28-e271-4477-9eb0-c10ffbba1001/scan). Le bouton « سكاني الكارط ديال الكليان » apparaît sur la page des programmes actifs pour OWNER et STAFF.
3. Saisir les 16 caractères de la carte, choisir une capture du QR personnel ou démarrer la caméra. Le navigateur décode les images localement. La caméra nécessite localhost ou HTTPS. Le scan ne donne aucun point. Une copie du QR reste utilisable, réserver le pilote aux cadeaux de faible valeur.
4. Choisir « زيد نقطة » dix fois. Confirmer chaque nouvelle visite à moins de deux minutes de la précédente. Actualiser la carte pour vérifier les 10 points. Appuyer sur « عطي الهدية », annuler puis confirmer la remise. Vérifier le retour à zéro. Avec 12 points, il en reste 2.
5. Comme propriétaire, ouvrir « العمليات ديال الكارط » sous les boutons. Choisir « صحّح » sur la remise, saisir un motif et confirmer pour rétablir les 10 points. Chaque correction ajoute une écriture et ne peut pas être répétée. Ne saisir aucune donnée personnelle dans le motif.
6. En cas de coupure, garder le même onglet et choisir « عاود جرّب ». La demande en attente et sa clé UUID restent dans `sessionStorage` jusqu’à résolution, sans QR ni code manuel. Si le stockage est désactivé, éviter de recharger. En cas de conflit de version, rescanner puis confirmer une nouvelle intention.

Le serveur limite le scan à 40 tentatives par minute et par compte. Le rôle web dispose de SELECT et INSERT sur `operations`, sous RLS. Le déclencheur de projection vérifie le delta et met à jour la carte dans la transaction. La commande locale `pnpm db:check` utilise `DIRECT_URL` en lecture seule pour comparer soldes et versions au journal, cartes sans mouvement incluses. Un nombre de divergences positif fait échouer la commande. Dans ce cas, suspendre les écritures et examiner le journal avant toute réparation.

## Retrouver les cartes du lot 2 sur ce poste

La configuration active cible uniquement le cluster local `127.0.0.1:55438/dima_local`. La configuration Neon du lot 1 est sauvegardée dans `.qa/neon-lot1`, ignoré par Git. Ne pas lancer `neon deploy` ni `neon env pull` pendant cette recette. L’instance de développement Clerk reste utilisée pour les comptes commerçants.

1. Ouvrir [les commerces](http://localhost:3000/app) avec le compte Clerk associé aux deux exemples. « الكود ديال حسابك » indique l’identifiant du compte connecté en local. Pour associer un autre compte, renseigner les variables `DEMO_OWNER_A` et `DEMO_OWNER_B` de `.env.operator` puis lancer `pnpm db:seed`. Les rôles du serveur distant sont indépendants.
2. [Café النخيل](http://localhost:3000/app/51c91c28-e271-4477-9eb0-c10ffbba1001) est activé avec un café offert pour dix points. Imprimer l’affiche ou télécharger son PNG. Son QR public pointe vers [l’inscription au café](http://localhost:3000/join/demo-nakhil). Le nom du commerce, le titre et le design restent modifiables.
3. [مخبزة الياسمين](http://localhost:3000/app/51c91c28-e271-4477-9eb0-c10ffbba1002) est déjà active à 5 points sur ce poste. Sur un nouveau brouillon, choisir un titre, une couleur, une récompense et un seuil entier de 2 à 100. Sauvegarder le brouillon ou choisir « راجع وفعّل الكارط ». Vérifier la confirmation avant d’activer. **La récompense et le seuil sont ensuite figés**, y compris en base.
4. Ouvrir le lien public dans un navigateur sans compte Clerk. La visite seule ne crée rien. Choisir « ناخد الكارط ديالي » pour obtenir une carte à zéro. Le bouton « نحتافظ بالرابط ديالي » permet de copier le lien privé à la création. Le sauvegarder avant de quitter la page, car il ne peut pas être relu depuis la base.
5. Coller ce lien dans un autre profil du même ordinateur. Vérifier que le fragment disparaît, que le QR reste identique et que le code manuel comporte 16 caractères. L’adresse de la carte sans le fragment ne donne aucun accès dans un profil vierge.
6. Après activation de la boulangerie, ouvrir [sa page publique](http://localhost:3000/join/demo-yasmin) dans le premier navigateur. Revenir à l’affiche du café et appuyer sur le bouton pour retrouver la première carte. Les deux sessions coexistent. Le bouton d’agrandissement du QR déclenche quatre actualisations au maximum sur 20 secondes quand la page est visible. Le retour au premier plan et le bouton manuel relisent aussi le solde.

Les liens en `localhost` fonctionnent sur cet ordinateur. Un téléphone qui scanne l’affiche chercherait le serveur sur le téléphone. Pour une recette physique ultérieure, utiliser une origine HTTPS de test accessible depuis les deux appareils et régénérer l’affiche. Les cookies restent Secure.

Depuis la racine du projet, même après un redémarrage de Windows, lancer simplement

```powershell
npm run dev
```

Sous Windows, `predev` vérifie la connexion à `127.0.0.1:55438/dima_local` avant Next.js. Si nécessaire, il démarre PostgreSQL 18 avec le dossier existant `.qa/devpg`. Préserver ce dossier de données. Les autres adresses, dont Neon, sont ignorées. PostgreSQL reste actif après Ctrl+C. En cas d’échec, consulter `.qa/devpg.log` et relancer `npm run predev` pour vérifier la connexion seule.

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

### Ancienne configuration Neon du lot 1

Le projet `fancy-violet-23934683` utilise uniquement PostgreSQL sur la branche `production`. Clerk reste le fournisseur d’identité. Le serveur Node utilise Prisma et `@prisma/adapter-pg` avec le rôle `dima_app`, une URL mutualisée et `sslmode=verify-full`. La connexion directe du propriétaire reste dans `.env.migration` et celle de `dima_operator` dans `.env.operator`. Les clés Clerk sont dans `.env`.

**Attention aux prochains déploiements Neon.** `neon deploy` et `neon env pull` peuvent remplacer `DATABASE_URL` par celle du propriétaire et ajouter `DATABASE_URL_UNPOOLED`. Arrêter le serveur et sauvegarder les fichiers privés avant ces commandes. Réserver l’URL directe à `DIRECT_URL` dans `.env.migration`, restaurer l’URL mutualisée du rôle applicatif et retirer l’URL du propriétaire de `.env` avant de redémarrer. Conserver les identifiants hors du dépôt. La configuration locale précédente est sauvegardée sous `.qa/pre-neon` sur ce poste.

La branche Neon reste au schéma du lot 1. Les étapes PostgreSQL ci-dessous s’appliquent à une nouvelle installation locale, distincte de la configuration existante sur le port 55438.

### 1. PostgreSQL local

Sur un cluster de développement dédié, ouvrir `psql` avec l’administrateur et exécuter une fois les commandes suivantes. Utiliser quatre mots de passe distincts. Les commandes `\password` ouvrent une saisie masquée.

```sql
CREATE ROLE dima_migrate LOGIN;
CREATE ROLE dima_app LOGIN;
CREATE ROLE dima_operator LOGIN;
CREATE ROLE dima_platform LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
\password dima_migrate
\password dima_app
\password dima_operator
\password dima_platform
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
| `.env` | `ADMIN_CLERK_IDS`, `ADMIN_DATABASE_URL` | Liste des identifiants habilités et URL serveur du rôle `dima_platform`. Voir [Administration](docs/admin.md) |
| `.env.migration` | `DIRECT_URL` | URL directe de `dima_migrate` sur la même base, lue par Prisma CLI |
| `.env.operator` | `PILOT_DATABASE_URL` | URL de `dima_operator` sur cette base. Autorisations pilote, consultation et reprise des anomalies Wallet |
| `.env.operator` | `SEED_DATABASE_URL` | URL locale du propriétaire des tables pour les données fictives. Hôte 127.0.0.1, base `dima_local`, sans paramètres |
| `.env.operator` | `DEMO_OWNER_A`, `DEMO_STAFF_A`, `DEMO_OWNER_B`, `DEMO_STAFF_B` | Facultatives. Identifiants Clerk des comptes de développement pour les deux commerces |
| `.env` | `CARD_QR_SIGNING_KEY`, `RATE_LIMIT_KEY` | Deux valeurs secrètes indépendantes de 32 octets, chacune représentée par 64 caractères hexadécimaux minuscules |
| `.env` | `CARD_QR_PREVIOUS_KEY` | Facultative, ancienne clé de signature pendant une rotation. Les nouveaux QR utilisent la clé courante. Le vérificateur accepte une liste de clés |
| `.env` | `GOOGLE_WALLET_ENABLED` | `false` par défaut. Passer à `true` uniquement pour un environnement configuré |
| `.env` | `GOOGLE_WALLET_ISSUER_ID` | Identifiant numérique de l’émetteur de test |
| `.env` | `GOOGLE_SERVICE_ACCOUNT_JSON` | JSON privé du compte de service Google, clé RSA de 2048 bits minimum, uniquement côté serveur |
| `.env` | `GOOGLE_WALLET_LOGO_URL` | URL HTTPS publique du logo sans paramètres ni fragment |

Sur une installation neuve, générer séparément chaque clé avec `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` dans un terminal privé. Garder ces clés stables et hors de Git. L’instrumentation Node valide les variables au démarrage et indique seulement les noms incorrects. Les variables de l’opérateur et du propriétaire de base restent hors du processus web.

### 3. Clerk et démarrage

Configurer une instance de développement Clerk avec adresse électronique obligatoire, vérification par code à l’inscription et code comme méthode de connexion. Le formulaire accepte aussi le mot de passe si Clerk le réclame à l’inscription. Prévoir un minimum de 15 caractères dans ce cas. Le parcours du lot 1 ne traite pas les autres champs obligatoires, le second facteur ou les tâches de session supplémentaires. Désactiver les exigences supplémentaires sur l’instance dédiée à la recette.

```sh
pnpm db:migrate
psql -h 127.0.0.1 -U dima_migrate -d dima_local -v ON_ERROR_STOP=1 -f prisma/grants.sql
pnpm db:seed
pnpm demo:card
pnpm dev
```

Ouvrir [l’accueil local](http://localhost:3000). Les commandes de droits sont réexécutables. Elles séparent le propriétaire de migration, le serveur web, l’administration et l’opérateur. `pnpm db:migrate` exécute `prisma migrate deploy`. En déploiement, réserver cette commande à une seule étape contrôlée avant la bascule. Le build ne migre aucune base.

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
- Les créations passent par la fonction SQL `public.open_merchant`. Elle verrouille l’autorisation pilote, crée le commerce, l’adhésion OWNER et un brouillon vide dans la même transaction. Le rôle applicatif peut mettre à jour uniquement les colonnes autorisées du programme, avec politiques RLS. Appliquer `prisma/grants.sql` après les migrations.
- `GET /api/merchants/[merchantId]/program` est ouvert aux membres actifs. Les mutations exigent un propriétaire autorisé et la révision courante. `POST …/program/activate` vérifie le brouillon complet. Après activation, le seuil et la récompense sont figés.
- `POST /api/join/[slug]` reçoit `{}`. Le navigateur vérifie d’abord le couple programme/carte sans secret conservé dans le stockage local, puis la session par `GET /api/cards/[id]`. Le cookie opaque HttpOnly, Secure et SameSite=Lax est limité à cette API et expire après 90 jours. Le lien privé contient un secret de 32 octets dans le fragment, échangé par `POST /api/cards/recover`. Seules les empreintes SHA-256 des secrets de session et de récupération sont stockées. La possession du lien donne accès à la carte.
- L’inscription et la récupération sont limitées respectivement à 20 et 10 requêtes par minute. Les compteurs PostgreSQL expirés sont purgés par petits lots. Le serveur local partage une limite par action publique. Sur Netlify, le calcul utilise l’en-tête IP de la plateforme. Aucun droit SQL direct sur les cartes, sessions ou compteurs n’est accordé au rôle web. Le QR personnel signé par HMAC-SHA256 identifie la carte en caisse. Toute modification du solde exige une session commerçant autorisée.
- `GET /api/merchants?after=UUID` liste au plus 20 commerces. `GET /api/merchants/[merchantId]` lit une fiche. Ces deux lectures du socle permettent la vérification HTTP sans anticiper les routes programme. `POST /api/merchants` accepte un objet JSON avec `name`, éventuellement `slug` normalisé et `timezone` IANA. L’origine doit correspondre à `APP_ORIGIN`. Les champs supplémentaires sont rejetés. Les réponses privées ne sont pas mises en cache partagé.
- Les erreurs métier exposent `code` et `requestId`. Les composants affichent le catalogue `src/i18n/ary.ts`. Les courriels de vérification et les éventuels défis anti-robots dépendent de Clerk. Personnaliser les modèles de l’instance en darija avant le pilote. Les interfaces du navigateur restent externes.

Les choix d’intégration suivent les guides de [Clerk pour les codes](https://clerk.com/docs/guides/development/custom-flows/authentication/email-sms-otp), de [Clerk pour la session serveur](https://clerk.com/docs/reference/nextjs/app-router/auth), de [Prisma pour PostgreSQL](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql), de [Neon pour Prisma](https://neon.com/docs/guides/prisma) et de [Netlify pour Next.js](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/).
## Carte Cliyan et progression Google Wallet

Avant de déployer cette version, appliquer la migration additive `20261220000100_wallet_display` avec `pnpm db:migrate` sur la base ciblée par `DIRECT_URL`, puis exécuter `prisma/grants.sql` avec le propriétaire. Le rôle applicatif appelle `wallet_claim_display` qui retourne le code manuel pour les seules cartes réservées par le traitement. L’ancienne fonction reste compatible avec la version précédente. Ne jamais journaliser le résultat brut.

Sans nouvelle variable, le serveur utilise le domaine de `APP_ORIGIN` pour publier les bannières PNG sous `/brand/progress/0.png` à `/brand/progress/100.png`. Ces images communes ne contiennent aucun identifiant. Après déploiement, vérifier que `/brand/progress/20.png` répond en HTTPS sans authentification. Le traitement planifié synchronise les changements de solde et réconcilie les cartes inchangées après 24 h. Le [lot V2-03](docs/personnalisation.md) ajoute la synchronisation du design des classes existantes.

Tester sur une carte fictive avec un compte Wallet autorisé. Scanner le QR Wallet en caisse, comparer le code manuel à celui de la carte web, créditer jusqu’au seuil, attendre la synchronisation, remettre la récompense puis vérifier le nouveau solde. La barre reste pleine tant qu’une récompense est disponible. La suite `pnpm test:local` simule Google et utilise PostgreSQL éphémère.

## Administration Cliyan · lots 1 et 2

Consulter [le guide d’installation et de recette](docs/admin.md) avant de lancer les migrations ou de modifier les droits. Le rôle PostgreSQL dédié `dima_platform` est requis par la section administration de `prisma/grants.sql`. Les variables d’administration restent exclusivement côté serveur. Les nouvelles migrations donnent un pilote gratuit et préservent les commerces existants. Aucun traitement de paiement en ligne.
