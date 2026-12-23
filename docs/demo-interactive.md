# Cliyan V2 · Essayer la carte avant l’inscription

Pour la variante Apple du lot 05, suivre le [guide Apple Wallet](apple-wallet.md). Les paramètres, sessions et quotas Google ci-dessous concernent uniquement la variante Google. Lorsque les deux options sont disponibles, une simulation liée utilise un seul fournisseur à la fois.

La page `/#demo` est prérendue. La simulation web est disponible sans compte et sans configuration Google. Le café démarre à 7/9. Deux visites, une remise puis une nouvelle simulation donnent 8, 9, 0 puis 7. Le nom vide affiche Café Atlas. Les dix activités, suggestions, tampons, couleurs et règles de présentation viennent du [lot 03](personnalisation.md). Au-delà de douze points, le compteur utilise une barre.

Les modifications restent dans le navigateur. Le panneau facultatif se charge à son ouverture. Le changement d’activité demande confirmation si les suggestions ont été modifiées. La remise débite une fois, le redémarrage conserve le design, la remise à zéro complète restaure l’exemple. Le pictogramme ne contient aucune donnée. Le lien vers `/sign-up` redirige les comptes connectés vers `/app`. Les règles pilote restent en vigueur. Aucune création automatique, aucun transfert de données de démonstration.

## Préparer uniquement un environnement de recette

1. Isoler le site HTTPS et sa base. Utiliser un contexte Netlify de recette à accès restreint, une branche Neon dédiée, un émetteur et un projet Cloud d’essai. Vérifier les rôles du [README](../README.md) et du [guide d’administration](admin.md). Sauvegarder la base, vérifier la restauration sur une copie, relever les effectifs métier et les soldes. Ne jamais lancer de reset.
2. Installer Node 22 et pnpm 10, puis les dépendances verrouillées. Avec le propriétaire de migration, vérifier que `psql` et `DIRECT_URL` dans `.env.migration` visent la même base isolée. Arrêter à la première erreur.

```sh
pnpm install --frozen-lockfile
psql -c "SELECT current_database(), current_user"
pnpm db:migrate
psql -v ON_ERROR_STOP=1 -f prisma/grants.sql
pnpm db:generate
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-04.sql
```

Le contrôle SQL en lecture seule doit afficher « Lot 04 validé ». Il vérifie les migrations `20261222000100_personnalisation`, `20261223000100_wallet_immediate` et `20261223000200_demo`, les permissions applicatives et la cohérence des soldes avec le journal. La commande `pnpm db:check` est réservée aux bases locales. Sur Neon, utiliser la connexion directe du propriétaire pour Prisma et le même hôte, rôle et nom de base pour psql. Vérifier aussi le nom de branche dans la console Neon, plusieurs branches pouvant partager le même nom de base. Comparer les effectifs avant et après. Le build ne lance aucune migration.

3. Pour un essai réel, [activer l’API et autoriser le compte de service](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/auth/rest) avec le rôle Developer sur l’émetteur de recette. En [mode test Google](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/request-publishing-access), limiter l’accès aux testeurs inscrits dans la console ou aux comptes Admin et Developer habilités. Le libellé TEST ONLY dépend de Google. Le mot Démo fait partie de la carte commerciale Cliyan même après approbation. Un éventuel pilote public exigerait une autorisation de publication Google, la validation du contenu, des coûts et de la confidentialité ainsi qu’une décision de publication distincte. Garder la démo Wallet désactivée en production pour ce lot.

4. Préparer **une seule** [LoyaltyClass](https://developers.google.com/wallet/reference/rest/v1/loyaltyclass) depuis la console Google Pay & Wallet ou via l’API de l’émetteur. Utiliser un logo Cliyan public HTTPS. Exemple de corps de création à adapter par l’opérateur de recette.

```json
{
  "id": "ISSUER_ID.cliyan_demo_v1",
  "issuerName": "Cliyan",
  "programName": "Cliyan · Démo",
  "programLogo": { "sourceUri": { "uri": "https://recette.example.org/logo-cliyan.png" } },
  "hexBackgroundColor": "#0E3E2E",
  "reviewStatus": "UNDER_REVIEW"
}
```

Remplacer ISSUER_ID par le numéro exact et le logo par un fichier conforme accessible à Google. Attendre `APPROVED`. Vérifier sur le domaine de recette que les PNG publics `/brand/progress/0.png`, `/brand/progress/78.png` et `/brand/progress/100.png` sont accessibles à Google. Si le site est protégé, prévoir l’accès public à ces seuls médias et au logo. La classe est lue à la première émission. Une classe manquante, refusée ou mal nommée ne sera jamais créée ou modifiée par le visiteur.

## Configuration Netlify

Conserver les variables habituelles du site, de Clerk et de la caisse. Paramétrer les deux interrupteurs et les quotas pour **le build et les fonctions**, worker compris. Reconstruire l’accueil après changement. Les accès secrets restent dans les variables protégées du contexte concerné, sans préfixe NEXT_PUBLIC, sans accès aux contributions non fiables. Vérifier la cohérence entre le build, le serveur Next et la fonction horaire.

| Variable | Valeur de recette et usage |
| --- | --- |
| APP_ORIGIN | Origine HTTPS exacte, sans chemin ni barre finale. Vérification des POST, images et signature Wallet |
| DATABASE_URL | Connexion mutualisée dima_app de la branche isolée. Réserver DIRECT_URL à la migration |
| RATE_LIMIT_KEY | Même clé secrète stable que pour les autres limites. Distincte de CARD_QR_SIGNING_KEY |
| GOOGLE_WALLET_ENABLED | false par défaut. Interrupteur général, y compris pour les cartes métier |
| GOOGLE_WALLET_DEMO_ENABLED | false par défaut. Autorise la démo uniquement si le précédent est true |
| GOOGLE_WALLET_ISSUER_ID | Numéro associé à la classe dédiée, stable pendant la durée des sessions |
| GOOGLE_SERVICE_ACCOUNT_JSON | JSON serveur du compte de service habilité, clé RSA de 2048 bits minimum |
| GOOGLE_WALLET_LOGO_URL | Logo HTTPS public sans paramètres, requis par la configuration Google existante |
| GOOGLE_WALLET_DEMO_IP_HOUR | 3 réservations par source et par heure |
| GOOGLE_WALLET_DEMO_DAY | 100 réservations globales par jour |
| GOOGLE_WALLET_DEMO_SESSION_MINUTE | 20 actions par session et par minute |
| GOOGLE_WALLET_DEMO_ACTIONS_IP_HOUR | 120 actions par source et par heure |
| GOOGLE_WALLET_DEMO_ACTIONS_DAY | 3 000 actions globales par jour |

Les plafonds sont des entiers de 1 à 1 000 000. Une valeur invalide coupe la démo Wallet. Fenêtres fixes UTC. Le serveur utilise l’IP de connexion fournie par Netlify lorsque `NETLIFY=true`, avec empreinte HMAC. Vérifier sa présence en recette. Sans IP de plateforme valide, un seul quota est partagé. Les en-têtes de transfert libres sont ignorés. Une réservation compte même si Google refuse ensuite l’objet. La retrouver ne compte aucune nouvelle émission. Les préparations, ouvertures, actions et reprises consomment le budget d’actions. La clôture reste possible à la limite.

## Parcours réseau et conservation

- Aucun appel à l’API de démo, Google ou Neon pendant le parcours local. Le premier clic Wallet déclenche deux POST privés à `/api/demo`. Le premier réserve ou retrouve la session. Le second utilise le cookie reçu pour préparer le pass et obtenir le [lien signé](https://developers.google.com/wallet/retail/loyalty-cards/web). Cette séparation permet une reprise même si la réponse de Google se perd. Corps JSON strict limité à 1 536 octets. Origine exacte obligatoire. Le navigateur ne choisit ni cible Google, ni solde arbitraire, ni URL, image ou notification.
- Le cookie opaque de 32 octets est HttpOnly, SameSite=Lax, Secure en production, limité à `/api/demo`. PostgreSQL conserve son empreinte SHA-256, l’empreinte de source, la génération publique, le modèle figé, l’étape, la version et les informations de reprise. La génération ne suffit jamais à autoriser une requête. Le stockage de l’onglet conserve uniquement l’affichage et la révision jusqu’à expiration ou clôture. Si ce stockage est indisponible, ouvrir le lien proposé dans un autre onglet et conserver l’original. Ne jamais journaliser les corps, noms, cookies, jetons ou URL signées. Désactiver la capture de ces champs dans tout outil externe.
- L’[objet Google](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject) porte le préfixe `ISSUER_ID.cliyan_demo_`, le nom d’exemple, le solde absolu, le seuil et la récompense. Google peut tronquer le nom et utilise la marque et la couleur communes. Aucun QR, code de caisse ou identifiant de carte réelle. L’ouverture ne prouve pas l’enregistrement. Le lien est régénéré pour le même objet. Les visites, la remise et le redémarrage utilisent PATCH. Aucun engagement de délai ni de notification.
- Le verrou du navigateur sérialise les préparations entre onglets compatibles. Le serveur verrouille la ligne et contrôle génération, version, étape et clé d’idempotence. Un conflit rend le dernier état sans appliquer la demande. La durée est de 24 h dès la réservation, sans prolongation, y compris dans `validTimeInterval.end`. Terminer efface la session et les actions en base, libère le design et arrête la synchronisation. Le pass peut rester sur le téléphone. Il expire à sa date initiale. Les données Google relèvent aussi du compte Google.
- La session porte sa propre tâche de reprise. Le solde est validé avant le réseau. Un bail de 30 secondes et la version protègent la confirmation. Budget réseau de six secondes. En cas de panne, conserver le solde et réessayer après 15, 30, 60 puis 120 secondes au premier passage éligible, au maximum cinq essais. Les modifications se regroupent sur le dernier état. Après épuisement, terminer puis recommencer une fois la cause corrigée. Les délais minimaux ne constituent pas un calendrier de livraison.
- Le secours horaire existant commence par les cartes réelles. Il peut purger 25 sessions et 250 compteurs expirés par passage, puis reprendre un seul pass si la file réelle a été drainée et que le temps le permet. Les clés d’action disparaissent en cascade. Les compteurs utiles survivent à la clôture. Une interruption du worker retarde la suppression physique. Si la démo ou Google est coupé, lancer manuellement `SELECT public.demo_clean();` avec dima_app jusqu’au retour de zéro, puis répéter après 24 h. Vérifier séparément les politiques de sauvegarde.

## Coût, activation et retour arrière

Aucun abonnement ou cron supplémentaire. Le parcours web ne consomme que des ressources statiques. Avec Wallet, compter deux invocations initiales, puis une par action ou réouverture. Une réservation demande une requête SQL. Une synchronisation demande une réservation et une confirmation SQL, hors réseau. Un premier envoi appelle OAuth, lit la classe, crée l’objet et peut effectuer un PATCH si l’objet existe déjà. Une mise à jour appelle OAuth puis PATCH. Une réouverture à jour signe localement. Le secours ajoute au plus une purge, une recherche et une confirmation SQL par passage, avec 720 passages planifiés sur 30 jours. Les plafonds applicatifs ne bloquent pas les invocations refusées, les requêtes de contrôle ou le trafic des images.

1. Commencer avec le web seul, tester la caisse et les cartes du lot 03. En recette fermée, activer les deux drapeaux avec un petit plafond journalier et des comptes autorisés. Vérifier les compteurs agrégés, les latences, erreurs 429 et 5xx, le stockage, les réveils et le temps de calcul Neon, les invocations et la bande passante Netlify. Ne pas instrumenter les textes saisis. Les volumes théoriques ne mesurent pas la facture.
2. Si les budgets, la stabilité de la caisse ou les règles du pilote sont menacés, remettre uniquement `GOOGLE_WALLET_DEMO_ENABLED=false` sur le serveur et le worker, reconstruire l’accueil et vérifier le refus API. Préserver le paramétrage général si les cartes réelles l’utilisent. Conserver la migration additive et purger les données restantes. Une version antérieure compatible avec le lot 03.1 peut être rétablie sans suppression de table. Ne pas restaurer une sauvegarde par-dessus les opérations courantes.

## Recette reproductible

Avec PostgreSQL 18 et Chrome installé, définir `PW_CHANNEL=chrome`. Exécuter successivement `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:local` et `pnpm build`. La suite locale utilise un cluster jetable, des identités locales, deux builds isolés et une clé éphémère avec HTTP Google simulé. Les captures locales se trouvent dans `.qa/brand/`. Ne pas publier ce dossier. En complément, vérifier manuellement le clavier, la lecture des libellés et des changements de score avec TalkBack, le contraste des teintes extrêmes, la réduction des animations et l’absence de défilement horizontal.

### Protocole Android autorisé

1. Sur Android, ouvrir Chrome sur le domaine HTTPS de recette avec Google Wallet installé et le compte de test habilité. Vérifier le café à 7/9, saisir un nom mixte fictif et une récompense. Contrôler le bouton arabe et la mention de démonstration. Relever les effectifs des tables métier sur la base de recette.
2. Ouvrir Wallet, annuler puis revenir. Vérifier que les choix, les commandes et le solde subsistent sans confirmation d’ajout. Rouvrir, enregistrer et vérifier dans Wallet le programme Cliyan · Démo, le nom, le solde, le cadeau et l’absence de code. Une seule réservation et un seul objet doivent exister.
3. Revenir dans Chrome. Avec TalkBack, vérifier les annonces à 8/9 puis 9/9 et la remise à 0/9. Vérifier Wallet après chaque synchronisation et relever les délais. Redémarrer à 7/9. Rejouer une commande dans un second onglet, vérifier le refus du conflit et le maintien du solde. Tester un deuxième navigateur avec le même nom et un solde indépendant.
4. Sur une caisse de recette, présenter le pictogramme et tenter de saisir l’identifiant de démonstration. Vérifier le rejet et les effectifs, historiques, abonnements et statistiques inchangés. Tester ensuite une vraie carte de recette du lot 03, son inscription, son QR, un crédit, une remise et le rafraîchissement Wallet.
5. Terminer une démo et vérifier l’arrêt des mises à jour. Sur une autre, attendre 24 heures après la réservation, contrôler l’expiration Google et le refus côté serveur, puis la purge. Vérifier que la simulation web et l’inscription restent accessibles. Consigner appareil, versions, délais et écarts sans lien privé ni capture de données personnelles.
