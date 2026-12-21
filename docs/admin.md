# Administration Cliyan · accès pilotes et encaissements

L’espace `/admin` fonctionne sur le même site que `/app`. Il est en français, de gauche à droite. La boutique et les cartes gardent leur interface en darija. Chaque lecture et chaque écriture de l’espace administration repasse par la vérification serveur. Les rôles OWNER et STAFF ne donnent aucun privilège sur la plateforme.

## Préparer une installation de test

Partir de la configuration du [README](../README.md) avec Node 22, pnpm et une instance Clerk de développement. Pour un environnement Neon, sauvegarder la base, vérifier la restauration sur une branche isolée et y tester tout le parcours avant toute bascule. Garder l’environnement de test séparé des données et clés de production.

### PostgreSQL local ou branche Neon dédiée

1. Vérifier la branche, le nom de la base et le rôle de migration. Noter les effectifs de départ, les commerces suspendus, les autorisations, les programmes et les soldes. Pour une base neuve, préparer aussi les rôles du README.
2. Créer une fois le rôle PostgreSQL dédié à l’administration, avec un compte autorisé, en SQL via `psql`. Vérifier d’abord son existence avec `\du dima_platform`. Ne lui accorder ni propriété des tables, ni privilèges de contournement des politiques RLS, ni appartenance à un rôle privilégié. Sur Neon, choisir la création par SQL. Utiliser un mot de passe indépendant dans l’invite masquée.

```sql
CREATE ROLE dima_platform LOGIN NOSUPERUSER NOBYPASSRLS NOINHERIT;
\password dima_platform
```

3. Dans `.env.migration`, réserver `DIRECT_URL` au propriétaire des tables, avec connexion directe à la branche choisie. Préparer `psql` pour ce même propriétaire avec les variables de connexion PostgreSQL ou un profil de service. Contrôler sa cible avant de continuer. Depuis la racine, lancer dans l’ordre, en s’arrêtant à la première erreur.

```sh
psql -c "SELECT current_database(), current_user"
pnpm db:migrate
psql -v ON_ERROR_STOP=1 -f prisma/grants.sql
pnpm db:generate
```

4. Vérifier que les deux migrations `20261221000100_admin` puis `20261221000200_subscriptions` sont terminées, que chaque commerce a un abonnement et que les données de départ sont conservées. Ces contrôles sont à effectuer avant les premières modifications administratives.

```sql
SELECT migration_name, finished_at FROM public._prisma_migrations
WHERE migration_name LIKE '20261221%' ORDER BY migration_name;
SELECT count(*) AS anomalies FROM merchants m LEFT JOIN subscriptions s ON s.merchant_id=m.id
WHERE s.merchant_id IS NULL OR s.plan<>'Pilote' OR s.price<>0 OR s.ends IS NOT NULL OR s.suspended OR s.trial;
SELECT count(*) AS quotas_insuffisants FROM (
  SELECT x.clerk_user_id FROM memberships x LEFT JOIN platform_users u ON u.user_id=x.clerk_user_id
  WHERE x.role='OWNER' GROUP BY x.clerk_user_id,u.quota HAVING coalesce(u.quota,0)<count(*)
) q;
```

Le build ne migre aucune base. Les migrations ne réinitialisent aucune donnée. Le rôle `dima_app` reste celui des requêtes commerçant et client. Il ne lit ni les notes, ni le journal, ni les paiements. Le rôle `dima_platform` accède aux colonnes nécessaires aux statistiques sans lire les secrets de carte. Il ne peut ni modifier ni supprimer les écritures de paiement ou d’audit. L’ancien CLI `pnpm pilot` utilise un rôle d’exploitation distinct et ne passe pas par ce journal. Réserver les décisions courantes à l’interface.

### Premier administrateur Clerk

1. Créer un compte via `/sign-up` et vérifier son adresse. Copier son identifiant exact `user_…` dans Clerk → Users sur la bonne instance.
2. Ajouter cet identifiant à `ADMIN_CLERK_IDS` côté serveur puis redémarrer. Aucun droit pilote ni commerce requis.
3. Ouvrir `/admin` avec ce compte. Une session Clerk valide suffit pour un administrateur autorisé et non suspendu. Cliyan ne demande aucun facteur supplémentaire. Protéger la boîte mail associée.

### Variables locales et Netlify

Configurer dans `.env` en local et, sur Netlify, dans les variables des fonctions serveur du contexte concerné. Ne transmettre au navigateur aucune clé serveur. Les déploiements de prévisualisation doivent avoir leurs propres valeurs ou rester sans accès admin.

| Variable | Valeur attendue |
| --- | --- |
| `ADMIN_CLERK_IDS` | Identifiants séparés par des virgules. Une liste absente ou vide ferme l’accès. |
| `ADMIN_DATABASE_URL` | URL avec le rôle `dima_platform` sur la même base que `DATABASE_URL`. Sur Neon, utiliser l’hôte mutualisé et `sslmode=verify-full`. |
| `DATABASE_URL` | URL applicative habituelle avec `dima_app`. |
| `APP_ORIGIN` | Origine exacte du site, par exemple `http://localhost:3000` en local. Les mutations exigent la bonne origine. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Même instance que les identifiants autorisés. Seule la clé publiable est publique. |

Exemple de forme locale avec des valeurs fictives à remplacer.

```dotenv
ADMIN_CLERK_IDS=user_ExampleA,user_ExampleB
ADMIN_DATABASE_URL=postgresql://dima_platform:CHANGE_ME@127.0.0.1:5432/dima_local
```

Adapter le port à la base réelle. Ne jamais ajouter `DIRECT_URL` ou les identifiants opérateur à Netlify. Après configuration, redémarrer avec `npm run dev` ou relancer le déploiement de test dans son contexte. Vérifier l’origine autorisée par Clerk et la correspondance des bases. Ne pas publier les fichiers d’environnement.

## Recette et règles de gestion

### Valider, superviser, suspendre

1. Avec un nouvel inscrit, ouvrir **Utilisateurs** et rechercher l’adresse ou l’identifiant Clerk. Même sans commerce, l’inscrit apparaît. Sans décision pilote et sans suspension individuelle, il est en attente. Autoriser la création en indiquant un motif. Un refus après validation retire le droit de créer, les droits existants restent en place.
2. Fixer le plafond avant le deuxième commerce. Le quota par défaut vaut 1. À la migration, il vaut au moins 1 et couvre toutes les appartenances OWNER existantes, même sur les commerces suspendus. STAFF est exclu. Le même verrou par propriétaire protège le contrôle et la création. Abaisser le plafond ne retire aucun commerce.
3. Dans **Commerces**, ouvrir une fiche et vérifier le propriétaire, l’équipe, le programme, les opérations et les restrictions. Ajouter une note interne. Suspendre un seul établissement puis le réactiver. Suspendre ensuite un utilisateur et vérifier son refus dès la requête suivante avec sa session ouverte. Ses collègues conservent leurs droits. Les appartenances restent en place.
4. Dans **Historique**, filtrer par cible, acteur ou action. Les mutations et leur journal sont transactionnels. Le journal enregistre les changements de conditions et les références des écritures et des notes. Ne saisir aucun secret, lien de récupération, QR ou détail personnel superflu dans les champs libres.

La suspension du commerce, la suspension de l’abonnement et son expiration se cumulent. Une seule suffit à bloquer toute nouvelle carte, tout crédit, toute remise de récompense et toute annulation, y compris par API directe. Le commerçant voit le message de restriction en darija et le contact du support. Les soldes, cartes existantes, historiques et passes Wallet sont conservés.

### Lire le tableau de bord

- Les totaux actuels ne varient pas avec la période. Les inscrits sont les comptes de l’instance Clerk. Les demandes en attente excluent les retraits et les suspensions individuelles. Un propriétaire actif est un inscrit distinct non suspendu par Cliyan avec au moins une adhésion OWNER active sur un commerce actif. Les compteurs des commerces reflètent leur statut manuel, indépendamment de la facturation.
- Les inscriptions viennent de la date de création dans Clerk. L’annuaire est lu par lots de 100 pour le tableau de bord, avec pagination par 20 pour la liste. Une indisponibilité est signalée et ne doit pas être interprétée comme un zéro. Ce parcours complet de Clerk pourra nécessiter une synchronisation locale à plus grande échelle.
- Les périodes sont des journées civiles de Casablanca, du premier jour à minuit inclus au lendemain du dernier jour à minuit exclu. Les 7 et 30 jours comprennent aujourd’hui. Une plage personnalisée couvre au maximum 366 jours, sans date future.
- PostgreSQL compte les cartes à leur création, chaque EARN valide comme une visite et chaque REDEEM valide comme une récompense, indépendamment du nombre de points. Un REVERSE exclut rétroactivement l’opération d’origine, même après la fin de la période. Le top 10 suit la même règle. Les commerces sans visite ont au moins 30 jours et aucune visite valide sur les 30 derniers jours glissants, y compris ceux qui n’en ont jamais eu.

### Abonnement et paiement

- Chaque commerce existant ou créé reçoit un Pilote gratuit sans échéance à partir du jour de création. Ce choix conserve les suspensions manuelles et ne modifie ni `PilotAccess`, ni les soldes, ni les programmes.
- Dans **Abonnements**, rechercher le commerce. Utiliser **Formule et essai** pour fixer Pilote, Standard ou Premium, le prix mensuel propre au commerce, le début, le dernier jour inclus et l’essai éventuel. Seul un Pilote gratuit hors essai autorise une fin vide. Le tarif est libre. L’état est recalculé côté serveur à chaque contrôle, sans tâche planifiée. La suspension est prioritaire. Sinon l’accès expire à minuit au Maroc le lendemain de la date incluse. Les échéances proches vont d’aujourd’hui à J+7 inclus.
- **Prolonger** étend la couverture sans enregistrer d’argent. **Encaisser** enregistre le montant réellement reçu en MAD, la date, le moyen, la durée et, si besoin, la référence et la note. Saisir le motif puis contrôler le récapitulatif avant confirmation. Une entrée en espèces ou par virement et son tarif historique sont conservés en centimes entiers. Un paiement termine l’essai, sans lever une suspension. Reprendre ne décale aucune échéance.
- Un renouvellement anticipé commence le lendemain de la fin actuelle. Après expiration, la reprise proposée est aujourd’hui, modifiable après le dernier jour couvert et jusqu’à aujourd’hui. La couverture s’arrête la veille de l’anniversaire mensuel, ou le dernier jour du mois si cet anniversaire n’existe pas. Un mois à partir du 31 janvier couvre donc le 28 ou 29 février inclus. Une durée finie remplace le Pilote illimité.
- Le serveur verrouille l’abonnement, revérifie les dates et la version, puis écrit paiement, droits et audit dans la même transaction. Rejouer la même clé avec le même contenu et le même acteur ne double rien. Après une interruption, consulter **Paiements** avant d’ouvrir un nouveau formulaire.
- **Corriger** conserve l’original et ajoute une seule contre-écriture intégrale à la date locale de correction. La restauration facultative des conditions antérieures exige que les droits n’aient pas changé depuis ce paiement. Sinon, seule la correction financière est possible. Saisir ensuite le bon paiement si nécessaire. Le total net porte sur toutes les pages selon les filtres de commerce, moyen et dates d’encaissement incluses. Il peut être négatif si la correction concerne une période antérieure.

## Vérifications avant mise en service

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm test:local
pnpm build
```

La suite locale utilise PostgreSQL temporaire, des sessions signées localement et des doublures pour Clerk et Wallet. Voir le README pour les binaires PostgreSQL et Playwright. Sous PowerShell, utiliser `$env:PW_CHANNEL='chrome'` pour Chrome installé. `pnpm test:db` permet de limiter la recette aux contrôles base. Le parcours séparé `pnpm test:clerk` utilise des clés de développement réelles, à réserver à une instance dédiée.

Sur l’environnement de test, refaire à 390 et 1280 px le parcours d’enrôlement et de validation, puis l’encaissement et sa correction. Vérifier le refus en navigation privée, avec un employé, avec un propriétaire non autorisé et avec un compte suspendu. Vérifier l’accès de l’administrateur autorisé après une connexion simple. Vérifier le refus sur `/api/admin` et l’absence de notes dans les réponses client et commerçant. Contrôler la carte RTL avant et après suspension. Sur Android avec un compte test de l’émetteur, conserver le pass et vérifier son solde, puis réactiver le commerce et vérifier le prochain crédit synchronisé. Ne pas utiliser de véritables encaissements pour ces tests.

## Retour arrière

1. Geler les écritures et conserver une sauvegarde datée de l’état courant. Pour fermer seulement l’administration, vider `ADMIN_CLERK_IDS`, retirer `ADMIN_DATABASE_URL`, puis redémarrer ou republier le contexte concerné. Vérifier le refus de l’API. Les restrictions existantes restent actives.
2. Préférer le retour à une version compatible avec ces tables et restrictions. Un ancien binaire peut ignorer une suspension individuelle ou mal interpréter un commerce suspendu. Maintenir la maintenance tant que ces contrôles ne sont pas vérifiés. Conserver les tables et le journal. Pour une erreur d’encaissement, privilégier la contre-écriture.
3. Si une restauration complète s’impose, restaurer le point antérieur sur une branche isolée. Réconcilier les écritures intervenues depuis la sauvegarde, notamment points, paiements, suspensions et audit. Tester rôles, soldes, accès et versions applicatives avant de réorienter les connexions ensemble. Ne jamais lancer de reset ni supprimer les nouvelles tables pour revenir en arrière.
