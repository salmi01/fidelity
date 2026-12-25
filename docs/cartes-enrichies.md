# Cartes enrichies · lot 06

## Utiliser le lot

Dans l’éditeur du commerce, ouvrir **معلومات المحل**, remplir les champs souhaités, cocher ceux à afficher, vérifier l’aperçu et enregistrer cette section. Une case décochée conserve la valeur dans les réglages. Effacer le champ puis enregistrer efface la valeur. Les horaires acceptent du texte libre sur une ligne. Maps accepte les liens HTTPS Google Maps, Instagram les URL de profil HTTPS. Le champ WhatsApp accepte un numéro marocain local ou un numéro international avec indicatif.

Le lien d’adhésion propose un prénom de 20 caractères maximum et le bouton **كمل بلا سمية**. Le client peut ensuite changer le prénom ou vider le champ sur sa carte web, avec sa session habituelle. Le numéro de membre est une référence publique de 20 caractères créée par PostgreSQL et protégée par un index unique. La caisse continue de scanner le QR signé ou d’utiliser le code manuel. La récupération utilise le lien privé existant.

## Modèle et adaptation

| Donnée | Source | Affichage |
|---|---|---|
| Coordonnées et visibilité | `merchants.card_profile`, édition OWNER avec révision et comparaison du profil précédent | Projection publique commune au web, à la classe Google et au dos du pass Apple |
| Modèle, couleur, logo et règle | Programme existant, choix par activité dans l’éditeur | Le seuil et la récompense restent verrouillés après activation |
| Prénom et référence publique | `cards.first_name` et `cards.member_id` | Carte web, champs individuels Google, dos du pass Apple |
| Tampons et prochaine récompense | Solde validé par la caisse, division entière et reste au seuil | Compteur et tampons jusqu’à 18, puis jauge et compteur pour les seuils jusqu’à 100 |

À un multiple exact du seuil, la rangée est pleine et la récompense est disponible. Pour 12 points avec un seuil de 10, il y a un cadeau disponible et 2 points vers le suivant. Une consommation retire 10 points et conserve les 2 points. Le modèle commun est dans `src/modules/cards/display.ts`. Le web et les aperçus emploient les composants `Pass` et `ProfileDetails`.

**Google.** La classe porte le logo, les textes du commerce, la règle et les liens. L’objet porte le QR, `accountId`, le prénom facultatif, le compteur, l’image et le texte de progression. Une suppression de prénom envoie un PATCH explicite sur l’objet. Le nom du programme et les identifiants émetteur/classe/objet gardent leurs conventions existantes. Google décide de l’ordre et de la présentation des champs. [Classe de fidélité](https://developers.google.com/wallet/reference/rest/v1/loyaltyclass) · [Objet de fidélité](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject)

**Apple.** Le pass client utilise `storeCard`, le compteur dans l’en-tête, le bandeau de tampons, la récompense, le nombre de cadeaux et les détails au dos. Les liens ont une valeur texte et une valeur cliquable. La signature, le numéro de série, le jeton et le service d’actualisation proviennent du lot 05. Le client peut aussi ouvrir sa carte web pour utiliser les liens. [Images de bandeau](https://developer.apple.com/documentation/walletpasses/creating-a-pass-with-pass-designer) · [Web service Wallet](https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes)

**Images.** Sharp génère du PNG à partir de la couleur, du seuil et du nombre de tampons acquis. Deux programmes avec les mêmes paramètres partagent les mêmes octets. Un programme de dix points a onze images possibles par couleur et format. La version du dessin figure dans l’URL publique Google. Augmenter cette version si le dessin change. Le format Google mesure 1032 × 336 pixels. Les trois résolutions Apple partent de 375 × 144 points. Le cache mémoire contient jusqu’à 64 entrées par instance, les URL immuables sont cachables un an et la route limite à huit les rendus simultanés par instance. Identité, QR, jetons et noms de clients restent hors des fichiers mutualisés.

**Synchronisation.** Une édition publique du profil avance la révision du programme dans la transaction du commerce. Le web lit la projection dès sa prochaine lecture. La tâche de classe Google et la révision Apple reprennent les mécanismes du lot 05 et de la personnalisation. Un changement de prénom réveille la seule carte concernée. Un changement pendant un envoi Google réserve une nouvelle lecture après la fin du bail. La version comptable de la carte reste égale au nombre d’opérations. Les écritures déclenchent une tentative après la réponse HTTP. Le worker horaire reprend les tâches éligibles par pages, avec baux et reprises bornées. Une image Google d’objet affectée uniquement par un changement de couleur est remplacée à la prochaine synchronisation de cet objet, y compris lors de la réconciliation périodique prévue après 24 heures. Le délai visible dépend aussi du volume en attente et du téléphone.

**Coût.** Le lot réutilise PostgreSQL, Sharp, les fonctions Netlify et le worker Wallet existants. Le coût fixe supplémentaire de service est nul. Le coût variable vient des champs en base, de l’index membre, des lectures, de la génération PNG sur défaut de cache et des téléchargements. Un changement commun produit une révision par programme et Apple réveille progressivement les appareils inscrits. Le nombre de clients et le trafic détermineront la consommation effective. Les variables d’environnement restent celles des lots Wallet précédents.

## Vérification locale

Depuis la racine, avec Node et pnpm du projet, PostgreSQL 18, Chrome et OpenSSL disponibles, lancer les commandes suivantes. Sous PowerShell, définir `$env:PW_CHANNEL = "chrome"` pour sélectionner Chrome installé.

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm test:local
```

Le dernier script crée un cluster temporaire sur 127.0.0.1, rejoue les migrations sur une base historique puis une base neuve, compare le schéma Prisma, applique les droits, teste l’intégration et contrôle le journal de caisse. Il compile deux builds Next de production pour les navigateurs locaux, avec services désactivés puis avec des fournisseurs de test. Les certificats de test permettent de vérifier le manifeste et la signature du pkpass. La livraison APNs, le rendu natif et l’approbation Google se vérifient séparément.

## Rapport de vérification du 25 décembre 2026

| Commande exécutée | Résultat local |
|---|---|
| `pnpm lint`, `pnpm typecheck` | Réussis |
| `pnpm test` | 47 tests unitaires réussis, incluant le contenu du pass signé et les dimensions des images |
| `pnpm test:db` | Migration historique, comparaison de schéma et 23 tests PostgreSQL réussis. Vérification SQL des droits et cohérence de 15 soldes avec le journal |
| `pnpm test:local` | 2 builds Next réussis, 23 scénarios Chrome du site et 6 scénarios Chrome Wallet réussis. HTTP Google, certificats Apple et livraison APNs simulés |
| Appels à l’émetteur Google, installation Android/iPhone et APNs réel | Recette physique à effectuer sur domaine HTTPS avec comptes de test habilités |

Le contrôle du journal a initialement détecté une révision de caisse modifiée par l’édition du prénom. La synchronisation du prénom utilise désormais sa propre relance. Le test d’impression vérifie que les deux sections de réglages sont masquées sur l’affiche.

**Fichiers pour la revue**

- Données et autorisations dans `prisma/schema.prisma`, `prisma/migrations/20261225000100_enriched_cards/migration.sql`, `prisma/grants.sql` et `prisma/verify-lot-06.sql`.
- Profil dans `src/modules/merchants/profile.ts`, la route API `merchants/[merchantId]/profile`, les composants `profile-editor`, `profile-details`, `program-editor` et `program-preview`, et le module `programs`.
- Parcours client dans les routes API `join/[slug]` et `cards/[id]`, les composants `join`, `pass` et `card-view`, les modules `cards`, `server/rate-limit`, `src/app/loyalty.css` et les textes dans `src/i18n`.
- Adaptateurs dans `src/modules/wallet`, `src/modules/apple` et la route publique `src/app/brand/stamps/[asset]/route.ts`.
- Tests dans `tests/unit/{enriched,wallet,apple}.test.ts`, `tests/integration/{merchants.test,apple}.ts`, `tests/browser/foundation.spec.ts`, `tests/local.ts` et `tests/migrate-admin.ts`.

La branche inclut la préparation Google Wallet et le support de Cliyan via la fusion #4.

## Recette physique sur un domaine HTTPS de test

1. Utiliser une base de recette isolée et un domaine HTTPS avec ses propres paramètres Wallet. Garder le domaine et les identifiants de signature stables pendant la recette. Utiliser un compte Android habilité par l’émetteur et le certificat Apple correspondant au Pass Type ID de recette. Le propriétaire a confirmé que Google Wallet a approuvé la demande.
2. Créer un commerce de recette et activer un programme à trois visites avec une récompense reconnaissable. Publier les horaires et WhatsApp, garder le téléphone décoché. Vérifier les trois aperçus aux états vide, partiel et cadeau.
3. Ouvrir le même lien d’adhésion dans deux profils de navigateur distincts. Continuer sans prénom dans le premier et saisir un prénom de test dans le second. Vérifier deux numéros de membre distincts et la présence des seules coordonnées cochées.
4. Installer la première carte sur Android et la seconde depuis Safari sur iPhone. Chercher les horaires et le lien WhatsApp dans les détails. Scanner chaque QR en caisse. Sur chaque carte, vérifier successivement 0/3, 1/3, 2/3, 3/3 et le cadeau disponible. Remettre le cadeau en caisse et vérifier 0/3.
5. Changer les horaires, masquer WhatsApp, publier l’adresse Maps et enregistrer. Reprendre les mêmes cartes installées et relever le délai de mise à jour. Changer puis effacer le prénom depuis le web. Vérifier la référence membre, le QR, le nouveau profil et le solde. Consigner modèle, version d’OS, résultats et délai en utilisant des données de recette.
6. Tester une carte créée avant la migration, son lien privé, une mise à jour de points et le mode web avec Wallet désactivé. Le guide Apple décrit les contrôles de réinscription, révocation et reprise. [Recette Apple](apple-wallet.md)

## Migration et mise en service ultérieures

La branche `feature/lot-06-enriched-loyalty-cards` inclut les lots Apple et Google via le commit 21aaf82. Effectuer la revue et la recette avant la bascule de production. Dans un environnement de migration distinct, sauvegarder la base cible et tester la restauration. Renseigner la connexion directe du propriétaire dans `DIRECT_URL` et configurer psql sur la même base et la même branche. Comparer avant et après les effectifs de cartes, de passes et d’opérations ainsi que la somme des soldes. La création de la référence unique pour les cartes existantes peut prendre un verrou sur la table. Mesurer sa durée sur une copie représentative.

Exécuter une ligne à la fois. Examiner le premier statut et poursuivre uniquement pour les migrations attendues.

```sh
psql -c "SELECT current_database(), current_user"
pnpm exec prisma migrate status
pnpm db:migrate
psql -v ON_ERROR_STOP=1 -f prisma/grants.sql
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-04.sql
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-05.sql
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-06.sql
pnpm exec prisma migrate status
```

Après vérification du statut et des effectifs, publier le build relu via Netlify selon le circuit habituel. Contrôler le SHA, l’adhésion web, une opération en caisse et les codes de résultat du worker sur les cartes de recette. En cas de régression applicative, restaurer le build antérieur et conserver les colonnes additives. [Procédure Wallet et reprise](apple-production.md)

## Suite du produit

Pour le lot 07, prévoir une préférence marketing explicite et révocable par commerce et canal, une désinscription, un historique, des quotas et le contrôle de l’audience par commerce. L’installation d’une carte autorise les actualisations techniques de ce pass. Un consentement aux campagnes demandera un parcours distinct. La récupération par téléphone ou email et le PIN relèvent aussi d’évolutions séparées.
