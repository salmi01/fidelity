# Cliyan V2 · personnalisation des cartes

Le parcours commence dans **Mes commerces**. Le propriétaire ouvre un commerce ou en crée un, puis choisit une activité. Les dix modèles de `src/modules/programs/presentation.ts` copient leur couleur, leur icône et, au choix sur un brouillon déjà rempli, leurs conditions. Le catalogue ne sert jamais à reconstituer une carte publiée. Le nom appartient à `Merchant`, le titre à `Program`. Changer le nom affecte aussi la caisse et l’affiche. Le lien public garde son slug.

Sur téléphone, « شوف الكارط ديالك » mène à l’aperçu et « رجع للتعديل » revient à l’éditeur. Les aperçus utilisent des soldes fictifs et un pictogramme QR. Google et Apple sont indicatifs. Aucune émission ni sauvegarde ne part à la sélection. « لغِي التغييرات » restaure la dernière version chargée. « رجّع الشكل الأصلي » remet le vert Cliyan et retire le modèle, le logo et le tampon personnalisé après confirmation. Le nom, le titre et les conditions sont préservés. Le bouton de sauvegarde reste nécessaire.

## Contrat et persistance

- `GET /api/merchants/[merchantId]/program` renvoie aux membres autorisés le nom, le programme, `sector`, `icon`, `logoId`, `revision` et `sync`. Les lectures client utilisent `join_design` et `web_design`, qui enveloppent les fonctions historiques. Elles ne renvoient ni la révision, ni le secteur, ni les données de traitement Google.
- `PATCH` sur cette même route accepte un JSON strict avec la révision lue et les champs modifiés. Le propriétaire peut modifier `merchantName`, `title`, `color` au format #RRGGBB, `sector`, `icon` et le logo. En brouillon il peut aussi modifier `threshold` entier de 2 à 100 et `rewardLabel`. Une visite validée vaut un point. Après activation l’envoi de l’un de ces deux champs est rejeté. Le déclencheur historique protège aussi les règles.
- Pour remplacer le logo, passer `logo` au format data URI base64 PNG, JPEG ou WebP. Pour le retirer, passer `logoId: null`. Pour le conserver, omettre les deux ou renvoyer uniquement l’identifiant actuel. Le serveur refuse toute autre référence. Le nom, l’image, le programme et la révision demandée à Google sont écrits dans la même transaction. Le rôle applicatif vérifie l’acteur Clerk, l’appartenance, le rôle OWNER, la suspension et les droits de l’abonnement. Les règles SQL de propriété restent séparées de l’administration plateforme.
- `POST …/program/activate` compare la révision et tous les champs du brouillon enregistré, y compris les trois identifiants visuels. Un conflit retourne HTTP 409 et propose de recharger. Relire la version avant de reprendre. Les identifiants, le journal, les QR, les sessions et les soldes sont indépendants de la révision.
- Le rendu partagé `Pass` garde les valeurs enregistrées. En l’absence de logo et d’icône, il utilise le symbole de boutique et les coches. La couleur enregistrée prime, y compris pour une ancienne carte. Au-delà de 12 points, la barre remplace les tampons. Les vues web déjà ouvertes changent à l’actualisation.

## Logos et coût

Le stockage durable est PostgreSQL, sans clé de stockage ni abonnement supplémentaire. Le serveur limite uniquement le corps de ce PATCH à environ 2,8 Mo pour tenir compte du base64, puis vérifie les 2 Mio décodés. Il limite les imports à 10 par minute et par compte. Sharp contrôle le format réel et les dimensions avant le décodage complet, avec un plafond de 16 millions de pixels et 12 000 par côté. Il réoriente l’image et la recadre sans déformation dans un carré blanc de 672 px, au format PNG indexé sans métadonnées. Le navigateur ne reçoit jamais de clé serveur.

Un brouillon utilise la lecture privée `…/program/logo`. La version publiée répond sur `https://<hôte APP_ORIGIN>/brand/logos/<uuid>.png`, sans session ni secret. Chaque import reçoit un nouvel identifiant. Le cache public dure un jour. Remplacer un fichier privé le supprime dans la transaction. Un fichier publié retiré reste accessible au moins sept jours. La purge ignore les fichiers courants et les commerces dont les passes attendent encore le nouveau design. Elle retire au plus 20 fichiers par passage du worker ou lors d’un remplacement ou retrait. Si Google est désactivé, exécuter périodiquement `SELECT public.clean_logos()` avec le rôle applicatif sur la base concernée jusqu’au retour de zéro. Une classe en échec peut prolonger cette rétention.

Le plafond est de 512 Kio par version. Mille versions occupent au plus 500 Mio de contenu PNG, hors index, sauvegardes et journal. Surveiller le stockage, le trafic sortant, le temps de réencodage et les fonctions Netlify dans les quotas existants. Le coût dépend de l’usage et du contrat d’hébergement. Aucun service payant supplémentaire n’est requis.

## Google Wallet et reprise

### Optimisation 03.1 à appliquer au prochain déploiement

Avant de publier le code, appliquer la migration `20261223000100_wallet_immediate` avec la procédure ci-dessous. Elle remplace uniquement la fonction SQL `wallet_claim(uuid)` en conservant sa signature et ses droits. Sans cette migration, la réservation ciblée reste limitée à la première émission. Aucune nouvelle variable n’est nécessaire.

Après validation de la transaction, les routes de crédit, remise, correction, blocage et publication d’un design actif utilisent `after` de Next.js. Cette exécution après réponse réutilise le processus serveur. Elle peut être interrompue par la plateforme. Le travail reste alors dans PostgreSQL. Sans pass, la réservation de carte est vide. Avec Google désactivé, le rappel est omis. Une réponse dépassée peut entraîner une nouvelle réservation, dans la limite de trois traitements ciblés et avec arrêt des nouvelles réservations après dix secondes.

Le secours horaire s’arrête sur un lot vide, après douze lots ou dès que douze secondes se sont écoulées avant le lancement du lot suivant. Un incident peut donc retarder la mise à jour de plus d’une heure. Utiliser `pnpm wallet:run` pour traiter un lot manuellement. Pour revenir à la cadence précédente, remettre le cron à `*/5 * * * *` et republier le worker précédent. La fonction SQL reste compatible.

Comparer dans les journaux `wallet-card`, `wallet-design` et `wallet-sync` les durées, traitements, échecs et réservations vides. Sur 30 jours, 720 passages horaires remplacent 8 640 passages planifiés. Les 7 920 déclenchements évités ne mesurent pas les crédits économisés. Le calcul après réponse, les requêtes et le trafic restent à mesurer dans Netlify. Vérifier au prochain déploiement sur une carte de test que le journal apparaît après la réponse de caisse et que le pass change avant le passage horaire.

La fonction Netlify de secours passe toutes les heures. Chaque lot réserve au plus quatre objets et une classe commune. Une première émission peut aussi avoir à initialiser sa classe. Sans pass, le programme attend la première émission. Le worker vérifie l’identifiant de la [classe Google](https://developers.google.com/wallet/reference/rest/v1/loyaltyclass) avant [mise à jour partielle](https://developers.google.com/wallet/reference/rest/v1/loyaltyclass/patch). Il utilise le nom du commerce, le titre, le logo public ou le repli, la couleur et le statut de revue. L’objet conserve le QR, le code, le solde absolu, la règle et la bannière de progression. Seuls les anciens objets portant un titre devenu obsolète sont avancés dans la file après synchronisation de la classe. Les nouvelles émissions ne recopient plus le titre dans l’objet.

La dernière révision remplace la précédente dans `wallet_designs`. Les appels réseau restent hors transaction. Le bail de 60 secondes et la comparaison de révision empêchent une réponse tardive de valider un nouveau design. Une erreur Google laisse la publication web disponible. Recharger la fiche pour relire l’état.

| État | Interprétation |
| --- | --- |
| DISABLED | Google désactivé. Aucun appel Google. |
| UNISSUED | Première émission attendue. |
| PENDING | Traitement de la classe ou des anciens titres en attente. |
| SYNCED | Mise à jour acceptée par l’API. Le téléphone peut encore conserver son cache. |
| RETRY | Rééligible après 5, 10, 20 ou 40 minutes, reprise au prochain passage disponible. |
| FAILED | Cinq échecs. Corriger la cause puis demander la reprise. |

Surveiller les compteurs du worker et les codes d’erreur. Ne pas journaliser les images, les sessions, les liens, les QR ou les codes manuels. Le rôle opérateur utilise `PILOT_DATABASE_URL` dans `.env.operator`. En cas d’échec de première émission, contrôler à la fois la classe et l’objet. Relancer uniquement les tâches en échec.

```sh
pnpm wallet:admin list
pnpm wallet:admin retry-design <merchantId>
pnpm wallet:admin retry <merchantId> <cardId>
pnpm wallet:run
```

## Mise en service à valider séparément

1. Sur une branche de test isolée, sauvegarder la base et vérifier la restauration. Relever les effectifs de cartes, opérations et passes, la somme des soldes et les tâches en échec. Vérifier les quatre rôles décrits dans le [README](../README.md) et le [guide administration](admin.md). Garder `DIRECT_URL` dans `.env.migration` chez le propriétaire des tables. Contrôler que Prisma et psql visent la même base de test. Ne jamais lancer de reset.
2. Installer les dépendances verrouillées avec Node 22 et pnpm 10. Le paquet natif Sharp doit correspondre à l’environnement des fonctions. Arrêter brièvement les écritures de programme et le worker pendant la transition. Exécuter dans l’ordre les commandes suivantes, en s’arrêtant à la première erreur.

```sh
pnpm install --frozen-lockfile
psql -c "SELECT current_database(), current_user"
pnpm db:migrate
psql -v ON_ERROR_STOP=1 -f prisma/grants.sql
pnpm db:generate
pnpm db:check
```

3. Vérifier la migration `20261222000100_personnalisation`, la conservation des effectifs, les soldes et les permissions. Les anciennes versions démarrent à la révision zéro. Lancer ensemble les routes web et le worker compatibles. Recharger les anciens onglets. La migration laisse les anciennes fonctions de lecture disponibles.
4. Aucune nouvelle variable. Conserver `DATABASE_URL` sous `dima_app`, `ADMIN_DATABASE_URL` sous `dima_platform`, les variables Clerk, les clés QR et de limitation, `APP_ORIGIN` et le paramétrage Google du README. Démarrer avec `GOOGLE_WALLET_ENABLED=false`. Pour un essai réel, employer un domaine HTTPS de test accessible et les variables serveur `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_SERVICE_ACCOUNT_JSON` et `GOOGLE_WALLET_LOGO_URL` avant activation de Google. Ne jamais changer d’émetteur sur des passes liés.
5. Rejouer la recette avant toute publication. Les comptes, l’émetteur démo, les essais sur appareil et la validation du pilote sont distincts des tests automatisés.

## Recette reproductible

Avec PostgreSQL 18 local, Chrome installé et `PW_CHANNEL=chrome` ou Chromium Playwright, lancer successivement `pnpm db:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:local` et `pnpm build`. La suite locale crée son cluster temporaire, vérifie la migration historique, les soldes et le schéma, puis utilise des identités fictives et des doublures Google. Ne pas lancer deux builds simultanés.

- Sur mobile, créer un café avec logo et couleur personnalisée. Contrôler 9 visites et « قهوة فابور » après rechargement. Modifier dans un autre onglet avant confirmation. Vérifier le conflit, recharger et activer. Ouvrir l’inscription puis la carte. Essayer un titre mixte long à 100 points.
- À 4/5, changer de modèle puis réinitialiser et enregistrer. Vérifier le lien, le QR et le solde, puis créditer une visite et remettre le cadeau. Tester les refus STAFF, propriétaire étranger, suspension, image et couleur invalides.
- Avec deux passes de test sur Android, remplacer puis retirer le logo, vérifier le repli et les soldes indépendants après reprise. Comparer l’état de la classe et le délai réel du téléphone. Le rendu Apple reste indicatif. Depuis le [lot 05](apple-wallet.md), il reprend les champs du pass signé. Le titre complet figure au dos du pass.

## Retour arrière

Geler les modifications de programme et arrêter le worker concerné. Conserver une sauvegarde datée. Pour corriger une présentation, enregistrer à nouveau les anciennes valeurs et réimporter le logo d’origine si nécessaire. Cette nouvelle révision repasse dans la file sans toucher aux points. Pour revenir au binaire précédent, conserver la migration additive et les permissions, maintenir la route publique des images déjà référencées ou avoir préalablement rétabli le logo commun sur les classes. Maintenir les mutations de programme fermées si l’ancien éditeur ne contrôle pas la révision et les restrictions. Vérifier caisse, sessions, liens et soldes avant reprise. Garder les files et reprendre avec un worker compatible. Toute restauration de base doit être répétée sur une copie isolée avec réconciliation des opérations et paiements intervenus depuis la sauvegarde.
