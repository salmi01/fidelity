# Apple Wallet · guide de recette Cliyan V2-05

Pour publier sur le domaine principal, suivre [la procédure cliyan.com](apple-production.md).

Le code est livré éteint. Aucun compte Apple, abonnement, changement Google, accès public ou déploiement ne fait partie de la recette locale. La carte web reste utilisable seule. Le client n’a besoin ni de compte Cliyan ni d’application native. Seule la caisse, avec ses contrôles habituels, peut attribuer ou débiter des points.

## 1. Vérifier le lot sans compte externe

Utiliser Node 22, pnpm 10, PostgreSQL 18, OpenSSL 3 et Chrome local (`PW_CHANNEL=chrome`) ou Chromium Playwright. Sous Windows le test cherche aussi OpenSSL dans Git for Windows. Ne pas utiliser de vraies clés. Exécuter séparément les commandes depuis la racine, sur une copie de développement avec les variables locales de test du README.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm test
pnpm test:local
pnpm build
```

La suite crée un cluster temporaire et une base historique avec un pass Google et une démo en cours. Les deux builds Chrome couvrent le web seul puis les deux boutons activés. Les combinaisons de drapeaux sont aussi exercées en tests unitaires. `tests/test-apple.ts` crée une autorité et un certificat éphémères hors du dépôt, décompresse avec fflate, recalcule le manifeste et fait vérifier le CMS détaché par OpenSSL. La clé est générée à chaque exécution. Les captures privées dans `.qa` et les téléchargements de test ne doivent pas être partagés.

La chaîne locale est acceptée uniquement avec `ISOLATED_BUILD=1`, localhost HTTP avec port et `pass.test.cliyan`. Le pass pointe alors sur un domaine réservé et le transport APNs est désactivé. Les tests injectent les réponses APNs dans le traitement PostgreSQL. Les signatures, transactions, PNG, GET et POST locaux sont réels. Ni Chrome, ni la simulation de retour après téléchargement ne prouvent une installation, un refus dans Safari ou une notification iOS.

### Bilan de la recette locale

Les 45 tests unitaires, 22 tests sur PostgreSQL et 29 scénarios Chrome ont réussi. Les contrôles de soldes ont trouvé zéro écart sur 13 cartes de test. Le build Next isolé sans certificat a réussi. Les traces serveur des trois routes de signature incluent Sharp et le PNG de repli. Le worker a été assemblé en mémoire avec esbuild pour Node 22 au format ESM sans avertissement. En CommonJS, esbuild signale que le client Prisma généré utilise import.meta. Vérifier le format et le démarrage de la fonction dans le contexte Netlify de recette. Aucun bundle distant testé.

### Installer une copie locale avec un vrai certificat

Sous Windows, vérifier que `.env.development.local` et `.env.local` pointent tous deux vers le PostgreSQL de développement pour DATABASE_URL et ADMIN_DATABASE_URL. Contrôler séparément DIRECT_URL dans `.env.migration`. Les variables du processus sont prioritaires. Ne lancer aucun script qui charge seulement `.env` si sa cible reste distante. Pour les commandes ci-dessous, utiliser un nouveau terminal sans variables de connexion héritées, Node 22 et pnpm 10.

1. Garder APP_ORIGIN à `http://localhost:3000`, les deux drapeaux Apple activés et le certificat Apple réel avec sa clé et WWDR G4. Lancer `pnpm dev`. Le mode local sans synchronisation est limité au développement, à localhost HTTP avec port et à la base dima_local sur 127.0.0.1. La vérification du certificat reste intégrale.
2. Sur le PC, ouvrir [la démo locale](http://localhost:3000/#demo), choisir le café puis cliquer sur le badge Apple. Conserver le fichier card.pkpass sans le décompresser. Pour un test d’installation sans données client, transférer uniquement ce fichier de démonstration par [pièce jointe](https://developer.apple.com/documentation/WalletPasses/distributing-and-updating-a-pass) vers son propre compte sur l’iPhone. Dans Mail, ouvrir le fichier, toucher Ajouter, puis vérifier la carte dans Wallet. Elle expire 24 heures après la réservation.
3. Ce pass est un instantané. Il ne contient ni webServiceURL ni authenticationToken. Tester les transitions dans la page et télécharger à nouveau pour obtenir une autre copie. Pour repartir à zéro, terminer la session et retirer la carte du téléphone.
4. Pour la synchronisation, utiliser un accès HTTPS de recette sécurisé et stable vers le serveur local avec certificat TLS reconnu sur l’iPhone. Ne pas publier directement le serveur de développement. Utiliser un proxy contrôlé vers un serveur Next de recette, conserver le chemin, Origin, Authorization et les cookies. Restreindre les accès interactifs aux testeurs et laisser les routes machine /api/apple/v1 accessibles à Wallet sans écran de connexion. Définir APP_ORIGIN sur l’origine publique exacte, sans slash final, pour le build et le processus serveur, tout en maintenant les trois connexions SQL locales. Avec les variables locales vérifiées, exécuter `pnpm build` puis `pnpm start -H localhost -p 3000` après arrêt de dev. Ouvrir cette origine dans Safari, ajouter un **nouveau** pass et suivre la section 6. Ni localhost ni un changement d’origine après émission ne permettent de synchroniser la copie locale précédente.

## 2. Préparer Apple Developer

1. Prévoir une équipe Apple Developer autorisée, un administrateur ou titulaire du compte et un domaine HTTPS stable de recette. Vérifier les conditions et coûts du programme auprès d’Apple avant tout engagement. Utiliser une base, un Pass Type ID et des secrets distincts par environnement. Ne jamais réutiliser une copie de production contenant des inscriptions actives pour tester les envois.
2. Dans **Certificates, Identifiers & Profiles → Identifiers → + → Pass Type IDs**, enregistrer une description et un identifiant inversé dédié, par exemple `pass.ma.cliyan.recette`. Relever le Team ID de dix caractères dans les informations de l’équipe. Garder ces valeurs pendant toute la vie des cartes. Voir [la procédure Apple](https://developer.apple.com/help/account/capabilities/create-wallet-identifiers-and-certificates/).
3. Sur une machine de confiance, dans un répertoire privé hors Git et hors dossier synchronisé, créer une clé RSA chiffrée et une demande de signature. Saisir le mot de passe aux invites, enregistrer la clé et son mot de passe séparément dans un coffre. Compléter nom et adresse de l’équipe. Ne transmettre que le CSR à Apple.

```sh
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -aes-256-cbc -out pass.key
openssl req -new -key pass.key -out pass.csr
openssl req -in pass.csr -verify -noout
```

4. Dans **Certificates → + → Services → Pass Type ID Certificate**, sélectionner cet identifiant, déposer le CSR, générer et télécharger le certificat DER sous `pass.cer`. Si le CSR vient du Trousseau macOS, exporter l’identité correspondante en P12 chiffré, puis extraire la clé protégée avec `openssl pkcs12 -in identity.p12 -nocerts -out pass.key`. Ne jamais envoyer le P12 ni la clé à un service de création de passes.
5. Télécharger [WWDR G4 chez Apple](https://www.apple.com/certificateauthority/AppleWWDRCAG4.cer) sous `wwdr.cer`. Vérifier la [génération WWDR associée aux Pass Type IDs](https://developer.apple.com/help/account/certificates/wwdr-intermediate-certificates/). Contrôler dates, issuer, UID égal au Pass Type ID et OU égal au Team ID. Les deux empreintes des clés publiques ci-dessous doivent être identiques. Le serveur vérifie aussi la signature du certificat, sa période de validité, la correspondance de clé et l’empreinte SHA-256 du G4 épinglée dans `src/modules/apple/config.ts`.

```sh
openssl x509 -inform DER -in pass.cer -noout -subject -issuer -dates
openssl x509 -inform DER -in wwdr.cer -noout -subject -dates -fingerprint -sha256
openssl x509 -inform DER -in pass.cer -pubkey -noout | openssl dgst -sha256
openssl pkey -in pass.key -pubout | openssl dgst -sha256
openssl pkcs8 -topk8 -in pass.key -outform DER -v2 aes-256-cbc -out key.der
openssl base64 -A -in key.der -out key.b64
openssl base64 -A -in pass.cer -out cert.b64
openssl base64 -A -in wwdr.cer -out wwdr.b64
openssl rand -hex -out token.txt 32
```

Utiliser le nouveau mot de passe PKCS#8 pour la fonction. Le base64 est seulement un encodage. Importer les valeurs dans le gestionnaire de secrets sans retour ligne, sans les imprimer dans des logs. Supprimer les copies de travail après vérification de la sauvegarde sécurisée. Un futur intermédiaire différent demandera une vérification Apple et une mise à jour de l’empreinte avant rotation.

## 3. Migrer une base isolée

Sauvegarder et tester la restauration sur une copie. Vérifier branche, hôte direct, rôle et base avec le propriétaire des migrations, y compris dans la console Neon. Comparer les effectifs cartes, opérations, sessions de démo, passes et tâches Google, ainsi que la somme des soldes avant et après. Conserver les quatre rôles du [guide administration](admin.md). Utiliser `DIRECT_URL` uniquement dans le contexte migration. Configurer psql sur la même cible. Arrêter à la première erreur.

```sh
psql -c "SELECT current_database(),current_user"
pnpm db:migrate
psql -v ON_ERROR_STOP=1 -f prisma/grants.sql
pnpm db:generate
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-04.sql
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-05.sql
```

La migration `20261223000300_apple` ajoute le schéma privé `apple`, ses fonctions et déclencheurs. Prisma continue de gérer le schéma public. Inclure **les deux schémas** dans les sauvegardes et restaurations. Le rôle dima_app utilise les fonctions publiques dédiées sans droit de lecture directe sur les tables Apple. La fonction de démo conserve les règles Google et distingue les compteurs Apple. Les anciens WalletPass, WalletJob, WalletDesign et leurs contraintes Google restent inchangés. Aucun reset, aucune migration automatique au build.

## 4. Paramétrer Netlify

Sur un site de recette isolé, choisir Node 22 et installer avec le verrou pnpm. Utiliser le runtime Node des routes Next et la fonction horaire `netlify/functions/wallet-sync.ts`. Dans **Project configuration → Environment variables**, choisir le contexte de recette uniquement, marquer les secrets comme sensibles, exclure les previews non fiables. Vérifier le périmètre **Functions** pour le serveur Next **et** la fonction planifiée. Ne placer aucun secret dans `netlify.toml`, `NEXT_PUBLIC_*`, un fichier commité ou le build client. Les changements de variables nécessitent une nouvelle publication du contexte concerné.

[Netlify limite une valeur à 5 000 caractères](https://docs.netlify.com/build/environment-variables/overview/#limitations). Chaque DER est encodé séparément sur une ligne. Vérifier les longueurs localement. En [mode de compatibilité Lambda](https://docs.netlify.com/build/functions/environment-variables/), le plafond total de 4 Ko peut être dépassé rien qu’avec les identités. Utiliser les fonctions hors de ce mode, contrôler les limites de l’offre et la disponibilité des valeurs dans les deux fonctions avant activation. Si le runtime impose encore ce plafond, garder Apple éteint et prévoir un coffre serveur externe avec adaptation du chargeur. Ne jamais contourner ce plafond en injectant les clés dans le bundle.

| Variable | Valeur et portée |
|---|---|
| APP_ORIGIN | Origine HTTPS canonique exacte, sans chemin ni slash final, stable et accessible à Safari et à Wallet. Même valeur côté site et worker |
| DATABASE_URL | Connexion mutualisée dima_app à la base de recette. Garder les autres paramètres Clerk et administration du README |
| CARD_QR_SIGNING_KEY, RATE_LIMIT_KEY | Clés serveur déjà utilisées par la caisse et les limites. Ne pas les modifier |
| APPLE_WALLET_ENABLED | false par défaut. true active les émissions client et le service |
| APPLE_WALLET_DEMO_ENABLED | false par défaut. Nécessite aussi le drapeau précédent |
| APPLE_WALLET_MAINTENANCE | false par défaut. true maintient les GET, inscriptions et notifications si les émissions sont coupées |
| APPLE_TEAM_ID, APPLE_PASS_TYPE_ID | Identifiants de l’étape 2 |
| APPLE_CERT_DER, APPLE_WWDR_DER | Contenus de cert.b64 et wwdr.b64 |
| APPLE_KEY_DER, APPLE_KEY_PASSWORD | Contenu de key.b64 et mot de passe PKCS#8. Le chargeur accepte aussi une clé sans mot de passe, réserver ce cas aux essais |
| APPLE_TOKEN_KEY | Contenu de token.txt, 64 chiffres hexadécimaux minuscules distincts des clés QR et de limitation. Sauvegarde indispensable |
| APPLE_WALLET_DEMO_IP_HOUR, APPLE_WALLET_DEMO_DAY | 3 réservations par source et par heure, 100 au total par jour |
| APPLE_WALLET_DEMO_SESSION_MINUTE, APPLE_WALLET_DEMO_ACTIONS_IP_HOUR, APPLE_WALLET_DEMO_ACTIONS_DAY | 20 actions par session par minute, 120 par source par heure et 3 000 globales par jour |

Rendre les deux drapeaux d’émission et les limites de démo disponibles au build et aux fonctions. Les autres paramètres Apple restent côté fonctions. Ne pas définir ISOLATED_BUILD sur Netlify. L’accueil prérendu vérifie au runtime la disponibilité sur GET `/api/demo/apple` lorsque la démo est activée. Ce contrôle ne signe rien et n’écrit rien. Garder Google selon sa configuration existante, sans solliciter l’accès public.

Après publication **de recette autorisée séparément**, vérifier le routage de `/api/apple/v1/*` sans écran Clerk, redirection, mot de passe global ou cache CDN. Exclure ces chemins, en-têtes Authorization, cookies, corps, QR et URL privées des journaux de proxy et d’APM. Les identifiants de terminal figurent obligatoirement dans les chemins Apple. Vérifier la politique de rétention de l’hébergeur avant usage. Vérifier les PNG dans le bundle, la disponibilité de Sharp pour Linux, la sortie HTTP/2 vers api.push.apple.com:443 et les journaux agrégés du worker. Les fonctions planifiées peuvent ne pas tourner dans une simple preview. Utiliser un site de recette dédié ou un passage manuel `pnpm wallet:run` exclusivement avec ses variables isolées.

## 5. Cycle de vie et diagnostic

- Le bouton officiel [SVG Apple](https://developer.apple.com/wallet/images/add-to-apple-wallet.svg) est servi sans modification, avec libellé accessible en darija. Vérifier les [conditions du badge](https://developer.apple.com/wallet/add-to-apple-wallet-guidelines/) avant diffusion. La variante intégrée est anglaise. Le POST de formulaire exige origine exacte et cookie privé. Dix demandes par carte et par minute. Un téléchargement ou un retour Safari ne confirme jamais l’installation.
- Le [storeCard](https://developer.apple.com/documentation/walletpasses) reprend le logo, le nom du commerce, le solde absolu, le seuil, la récompense et le nombre de cadeaux. Le titre et le libellé complet sont au dos. Le QR et son texte alternatif correspondent à la carte web. Un blocage invalide le pass et retire les codes. Une suspension commerciale conserve les passes et interdit les nouvelles émissions. La caisse relit toujours les droits et le journal.
- Le [service Apple](https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes) est à `APP_ORIGIN/api/apple`, sans suffixe v1. Wallet ajoute `/v1`. L’authentification ApplePass est requise pour la lecture individuelle et les inscriptions. Le jeton est dérivé par HMAC du périmètre et du numéro aléatoire stable. Les identifiants d’appareil sont hachés avec clé, les push tokens chiffrés en AES-GCM. La liste est limitée aux inscriptions de cet appareil. Le journal client est borné puis jeté. Le service limite à 120 appels par source par minute.
- Après une écriture, la révision de carte ou celle du programme avance sous verrou transactionnel. Le curseur tient compte des nouvelles inscriptions. Les versions dans la même seconde sont départagées par ETag ou renvoyées par prudence. Le worker choisit au plus huit inscriptions en retard par page, sans réécrire toutes les cartes au changement de logo. Bail de 60 secondes, envoi APNs avec le certificat du pass et corps `{}` en environnement APNs production, même pour une recette Wallet réelle. Le téléphone revient demander la liste puis chaque pass modifié. Une acceptation APNs ne prouve ni réception ni installation.
- Une page ciblée après réponse, puis secours horaire partagé avec Google, au plus douze pages Apple avec arrêt des nouvelles pages après douze secondes. Au maximum 96 tentatives par passage horaire, 720 passages planifiés sur trente jours, plus les rappels et téléchargements. Évaluer stockage, trafic PNG, signatures, connexions HTTP/2, temps de calcul, réveils Neon et invocations Netlify sur le contrat réel. La latence va de quelques secondes à plusieurs heures, voire davantage hors connexion. Les refus temporaires attendent au moins 1, 2, 4 puis 8 minutes, au prochain passage éligible. Après cinq tentatives ou erreur permanente, corriger la cause avant reprise. Une nouvelle version rend à nouveau la ligne éligible. Un jeton invalide retire seulement l’inscription concernée.
- La démo utilise un cookie HttpOnly séparé, le même modèle et la même machine de transitions que Google. Elle ne crée aucune carte métier. Une session liée ne change pas de fournisseur. Terminer avant de tester l’autre. Le pass « Cliyan · Démo » ne contient aucun code. L’expiration est fixée à 24 h dès la réservation. Recommencer conserve la date et le numéro. Terminer supprime session, pass et inscriptions en cascade. La fin de validité interdit aussi les lectures avant purge. Le fichier peut rester visible sur le téléphone. En cas d’arrêt du worker, répéter `SELECT public.demo_clean()` sur la cible vérifiée jusqu’au retour de zéro, puis après 24 h.

| Symptôme | Contrôle |
|---|---|
| Badge absent | Drapeaux du build et des fonctions, GET de disponibilité pour la démo, dates, G4, DER, UID, OU, mot de passe, origine. Vérifier les noms des variables sans afficher les valeurs |
| Échec Safari | Origine du POST, session de la bonne carte, validité commerciale, 429, nom card.pkpass, MIME application/vnd.apple.pkpass, cache privé, certificat et ressources. Revenir à la carte web |
| 401 ou 204 | Distinguer jeton ApplePass erroné et absence de changement. Vérifier environnement, immutabilité du périmètre et inscription |
| Solde ancien | Vérifier la caisse, les mises à jour automatiques iOS, les compteurs apple-sync et wallet-sync, l’accès HTTP/2 et les baux. Vérifier la présence du certificat dans le worker et l’accessibilité publique des routes machine |
| 410 ou BadDeviceToken | Inscription supprimée. Retirer puis réajouter depuis la carte privée, contrôler la nouvelle inscription |

Avec le propriétaire de migration, contrôler uniquement des agrégats. Pour relancer les échecs après correction sur une base de recette dédiée, vérifier d’abord le périmètre et le volume, puis exécuter la seconde instruction en transaction contrôlée.

```sql
SELECT attempts, count(*) FROM apple.registrations GROUP BY attempts;
UPDATE apple.registrations SET attempts=0,due=now() WHERE attempts=5 AND lease IS NULL;
```

## 6. Recette sur iPhone physique, encore à réaliser

1. Utiliser un iPhone avec Wallet et Safari sur le domaine HTTPS de recette. Relever versions iOS, navigateur, heures et compteurs anonymes. Activer Apple seul puis vérifier une carte de test avec les deux fournisseurs. Vérifier aussi Android et le web seul. Garder l’accès Google limité aux comptes déjà habilités.
2. Ouvrir la carte privée, sauvegarder le lien hors captures, toucher le badge, annuler et revenir. Vérifier la carte web et le lien. Rouvrir, enregistrer, vérifier nom mixte, logo, contraste, texte alternatif, solde, seuil et cadeau. Contrôler les mises à jour automatiques. Tester VoiceOver. Réajouter sans doublon.
3. Scanner le QR Wallet dans la caisse du bon commerce. Vérifier aussi le code manuel et le refus dans un autre commerce. Créditer deux fois, atteindre puis dépasser le seuil, remettre le cadeau, annuler. Comparer après chaque étape au solde web et relever délais de notification et de relecture séparément.
4. Remplacer et retirer le logo, changer couleur et titre. Tester deux appareils, retirer le pass d’un seul, vérifier la mise à jour du second puis réajouter sur le premier. Vérifier suspension et réactivation, puis bloquer une carte jetable et tester le refus immédiat en caisse, même téléphone hors ligne.
5. Dans la démo, tester le refus Safari, la reprise, 7 → 8 → 9 → 0 → 7 et les mentions fictives. Vérifier la date inchangée, l’absence de code et de statistiques métier, puis terminer. Sur une deuxième session, attendre 24 h, vérifier expiration et purge. Mesurer les coûts et consigner les écarts sans données sensibles.

## 7. Renouvellement et arrêt

Planifier des rappels à 60 et 30 jours avant expiration. Générer une nouvelle clé et un CSR pour le **même** Pass Type ID, équipe, origine et base. Vérifier la chaîne, tester le nouveau certificat et remplacer ensemble certificat, clé et mot de passe dans les deux fonctions. Maintenir APPLE_TOKEN_KEY, les numéros et les inscriptions. Vérifier une ancienne carte avant retrait de l’ancien certificat. Restaurer les anciennes valeurs encore valides en cas d’échec. Une fuite du secret des jetons exige une procédure d’incident et une réémission coordonnée, une rotation aveugle rendrait les passes et les jetons chiffrés inutilisables.

Couper la démo, puis passer APPLE_WALLET_MAINTENANCE à true avant de désactiver APPLE_WALLET_ENABLED. Reconstruire l’accueil et vérifier le refus des nouveaux téléchargements et le maintien des mises à jour. Garder un binaire compatible tant que les passes sont servis. Pour un arrêt total assumé, couper ensuite la maintenance. Conserver la migration, les secrets et les historiques, sans restauration destructive. Le web et Google restent indépendants.
