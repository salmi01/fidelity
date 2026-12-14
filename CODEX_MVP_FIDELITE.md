# MVP de fidélité pour commerces indépendants

## Mission pour Codex

Construire une application web mobile en darija marocaine écrite en caractères arabes, avec une interface de droite à gauche, qui permet à un commerçant de lancer un programme, d’inscrire un client par QR code et de récompenser ses visites. Le client peut retrouver et présenter sa carte sans installer d’application ni créer de compte. Un employé utilise la caméra du téléphone du commerce. Le compteur affiché en caisse provient toujours de PostgreSQL.

Lire le dépôt et ses instructions avant toute modification. Respecter le gestionnaire de paquets, le code existant et les changements locaux. Si le dépôt est vide, initialiser Next.js App Router, TypeScript strict, pnpm et une version LTS de Node compatible avec les dépendances et Netlify. Verrouiller les versions testées. Livrer par lots dans l’ordre de la section 9. En l’absence de précision, commencer par le lot 1 uniquement. Documenter les choix dans le README et la progression dans docs/progress.md. Ne créer aucun compte payant et ne déployer en production que sur demande.

## Langue et interface obligatoires dès le lot 1

La seule langue de l’application au lancement est la darija marocaine en alphabet arabe. Le français sert à rédiger ce cahier des charges. Conserver les identifiants techniques, chemins et contrats API existants. Aucun sélecteur de langue au MVP.

### Ton et vocabulaire

S’inspirer du ton de proximité de [Tappy](https://tappy.ma/) et de son [parcours d’inscription](https://app.tappy.ma/start). Écrire des phrases courtes et naturelles pour les commerçants et leurs clients au Maroc. Éviter l’arabe administratif, la traduction littérale du français et la darija en lettres latines. Conserver les noms propres, marques et données saisies tels quels. Employer كارط الوفاء pour la carte, نقطة pour le point et هدية pour la récompense. Ne pas introduire un second système de tampons.

| Situation | Texte à afficher |
|---|---|
| Accueil commerçant | وجد كارط الوفاء ديال محلك |
| Connexion | دخل لحسابك |
| Création de compte | حل حساب جديد |
| Nom du commerce | شنو سميت المحل ديالك؟ |
| Configuration du seuil | شحال من نقطة خاص الكليان يجمع باش ياخد الهدية؟ |
| Choix de la récompense | شنو هي الهدية اللي غادي تعطي للكليان؟ |
| Affiche en caisse | سكاني هاد الكود وخد كارط الوفاء ديالك |
| Présentation de la carte | ورّي هاد الكود فاش تخلّص |
| Progression | باقي ليك غير نقطة وحدة باش تاخد الهدية |
| Cadeau disponible | مبروك! تقدر تاخد الهدية ديالك دابا |
| Lien privé | خبي هاد الرابط عندك وما تشاركو مع حتى واحد |
| Scanner en caisse | سكاني الكارط ديال الكليان |
| Caméra indisponible | ما قدرناش نشعلو الكاميرا. دخل الكود بيدك |
| Point crédité | تزادت نقطة فالكارط |
| Confirmation pour un seuil de 10 | واش عطيت الهدية للكليان؟ إلا أكدتي، غادي ننقصو 10 نقاط |
| Confirmation et annulation | إييه، عطيتو الهدية / رجع |
| Solde modifié | الرصيد تبدّل. شوف شحال بقى قبل ما تأكد |
| Connexion interrompue | تقطع الاتصال. عاود جرّب باش نتأكدو واش دازت العملية |

### Mise en œuvre

- Déclarer `<html lang="ary" dir="rtl">` dans le layout racine. Garder la même langue quelle que soit la langue du navigateur. Utiliser une police arabe lisible, par exemple Noto Sans Arabic, avec un interligne suffisant et sans espacement artificiel des lettres.
- Centraliser les messages dans `src/i18n/ary.ts`. Couvrir accueil, connexion, invitations, tableau de bord, équipe, scanner, carte, affiche imprimée, textes Wallet personnalisables, notifications, courriels maîtrisés par le produit, métadonnées, libellés accessibles, chargement, états vides, erreurs et pages 404. Transformer les codes API et erreurs Zod ou Clerk en messages darija avec un message générique en dernier recours.
- Personnaliser les textes Clerk. Si les composants intégrés ne permettent pas de tout localiser, utiliser des écrans sur mesure avec les flux sécurisés de Clerk. Distinguer les écrans externes imposés par Google, le système ou le navigateur. Respecter les boutons officiels Wallet et signaler au bilan toute chaîne externe non modifiable.
- Employer les propriétés CSS logiques et vérifier le sens des menus, tableaux, étapes, flèches et barres de progression. Ne jamais inverser les QR, logos ou images de caméra. Isoler noms mixtes avec `<bdi dir="auto">` et codes, adresses, URL et ratios comme `3/10` avec `dir="ltr"`. Accepter les noms de commerces et cadeaux en arabe, y compris dans les formulaires. Générer le slug indépendamment du libellé.
- Utiliser les chiffres 0–9 et le format régional `ar-MA-u-nu-latn` pour les nombres et dates numériques. Calculer les quantités selon les données réelles. Tester notamment ما بقات حتى نقطة، نقطة وحدة، جوج نقط، 3 نقاط، 10 نقاط، 11 نقطة. Si le seuil est atteint, annoncer le cadeau disponible avant la progression vers le suivant.

## 1. Périmètre proposé pour le pilote

- Un commerce correspond à un espace de données isolé. Un propriétaire peut gérer plusieurs commerces. Un employé peut appartenir à plusieurs équipes.
- Un seul programme actif par commerce. Le propriétaire choisit le nom, la couleur, le libellé du cadeau et le seuil entier de 2 à 100 points avant activation. Exemple de démonstration avec 10 points pour un café offert.
- Une validation en caisse ajoute un point. Le scan seul ne modifie rien. Un cadeau consomme exactement le seuil et conserve le surplus. Avec 12 points et un seuil de 10, le client garde 2 points. Il peut continuer à cumuler après le seuil.
- Figer seuil et récompense dès l’activation pour protéger les droits acquis. La couleur et le nom restent modifiables. La clôture d’un programme avec des soldes existants est hors périmètre.
- Inscription anonyme. Une carte représente un support de fidélité, sans garantie d’unicité par personne. Aucun bonus à l’inscription. Plusieurs cartes ne se fusionnent pas automatiquement.
- Carte web prioritaire. Google Wallet activable par configuration après les tests. Reporter Apple Wallet, les paiements SaaS, les campagnes, le calcul selon le montant du ticket, les intégrations caisse et le mode hors ligne.
- Les commerçants pilotes sont autorisés par l’exploitant via une commande documentée utilisant leur identifiant Clerk. Pas d’administration globale dans l’interface pilote.

## 2. Architecture et responsabilités

Un seul dépôt et une application Next.js. Aucun serveur Express, Redis ou service de messagerie requis. Les fonctions serveur sont sans état. Les sessions client, les limites de débit et les opérations à reprendre reposent sur PostgreSQL.

| Élément | Rôle | Limite à respecter |
|---|---|---|
| Next.js sur Netlify | Pages, rendu serveur et endpoints HTTP sous Node.js | Aucune clé privée dans le navigateur |
| Clerk | Connexion des propriétaires et employés | Le serveur vérifie aussi les droits dans PostgreSQL |
| Neon PostgreSQL | Programmes, cartes, droits, historique et tâches Wallet | Une base ou branche isolée par environnement |
| Prisma | Modèles, requêtes, transactions et migrations | SQL paramétré pour les contraintes ou verrous nécessaires |
| Google Wallet | Copie de la carte, QR et points | Une panne externe ne bloque aucune opération de caisse |

Organisation suggérée, à adapter au dépôt.

~~~text
src/app/                         pages, layouts et api/**/route.ts
src/modules/merchants/           commerce, équipe, invitations, droits
src/modules/programs/            configuration et activation
src/modules/cards/               inscription, sessions, QR
src/modules/loyalty/             opérations, journal, solde
src/modules/wallet/              interface, Google, simulation et reprise
src/server/                      Prisma, authentification, limites, logs
src/i18n/                        catalogue darija et formatage des quantités
src/components/                  caméra, carte, progression, formulaires
netlify/functions/               exécution planifiée des reprises
prisma/                          schéma, migrations SQL et données de démo
tests/                           unitaires, intégration PostgreSQL et E2E
~~~

Les routes décodent et valident les entrées avec Zod, identifient l’acteur, appellent un cas d’usage et traduisent le résultat en HTTP. Les composants serveur appellent directement les mêmes services. Le domaine calcule les règles de points sans dépendre de Clerk ou Google. Toutes les lectures et écritures métier passent par des fonctions exigeant le contexte du commerce ou une session de carte valide.

## 3. Parcours et écrans

### Propriétaire

1. Se connecter via Clerk. Créer son commerce et son rôle OWNER dans la même transaction après vérification de son accès pilote.
2. Configurer et prévisualiser le programme. Afficher clairement les règles figées avant confirmation.
3. Télécharger une affiche imprimable avec le QR public vers /join/[slug], le nom du commerce et les conditions de la récompense.
4. Consulter /app/[merchantId] avec les cartes créées, visites créditées, récompenses remises et dernières opérations. Calculer la journée selon le fuseau IANA du commerce. Une carte créée ne vaut pas une visite.
5. Générer une invitation STAFF à usage unique, valable 24 h. Partager le lien manuellement. Le destinataire se connecte avec Clerk et accepte. Révocation immédiate depuis la page équipe.

### Client

1. Scanner l’affiche et voir le nom du commerce, le seuil, le cadeau et le bouton « ناخد الكارط ديالي ». Le simple chargement de la page ne crée aucune carte.
2. Réutiliser la carte du programme si une session valide existe. Sinon, créer la carte à zéro et afficher son QR, ses points, le nombre de cadeaux disponibles et les points restants pour le suivant.
3. Proposer « نحتافظ بالرابط ديالي » et, si disponible, « زيد الكارط فـ Google Wallet ». Expliquer que perdre à la fois le navigateur et le lien peut faire perdre l’accès web. Ne jamais afficher le lien privé sur l’affiche.
4. Sur la page carte, actualiser au retour au premier plan et via un bouton. Après présentation, proposer une actualisation courte, bornée et uniquement lorsque la page est visible. Éviter le polling permanent.

### Employé en caisse

1. Ouvrir /app/[merchantId]/scan sur HTTPS. Demander la caméra après action de l’utilisateur. Prévoir lecture depuis une image si autorisée et saisie d’un code de secours aléatoire affiché sur la carte.
2. Lire le QR localement. Arrêter la caméra après détection. Afficher le solde, la récompense et les derniers caractères du numéro de carte. Refuser toute carte d’un autre commerce.
3. Présenter « زيد نقطة » et « عطي الهدية ». Exiger une confirmation distincte pour le cadeau. Bloquer le bouton pendant la requête.
4. Afficher le nouveau solde confirmé par le serveur. En cas de coupure, proposer « عاود جرّب » avec la même clé d’opération. Ne jamais annoncer un crédit sans confirmation. Revenir au scanner uniquement sur action explicite.

## 4. Modèle PostgreSQL

Identifiants UUID générés côté serveur, dates timestamptz en UTC, quantités entières. Ajouter created_at aux tables. Utiliser des migrations SQL versionnées pour les contraintes absentes du schéma Prisma.

| Table | Champs principaux et contraintes |
|---|---|
| pilot_access | clerk_user_id PK, enabled |
| merchants | id, name, slug unique normalisé, timezone, status |
| memberships | merchant_id, clerk_user_id, role OWNER ou STAFF, active, unique sur commerce et utilisateur |
| invitations | id, merchant_id, token_hash unique, expires_at, consumed_at, revoked_at, created_by |
| programs | id, merchant_id unique, title, color, reward_label, threshold CHECK 2..100, status DRAFT ou ACTIVE, activated_at |
| cards | id, merchant_id, program_id, status ACTIVE ou BLOCKED, balance CHECK >= 0, version >= 0, qr_version, recovery_hash unique, lookup_code unique, blocked_by, blocked_at, block_reason, last_earn_at |
| card_sessions | session_hash PK, merchant_id, card_id, expires_at, revoked_at |
| operations | id, merchant_id, card_id, actor_clerk_id, key, request_hash, kind, delta, balance_after, version_after, reverses_id nullable unique, reason, created_at |
| wallet_passes | merchant_id, card_id, provider, external_id unique, synced_version, state, unique sur carte et fournisseur |
| wallet_jobs | merchant_id, card_id, provider, target_version, attempts, due_at, lease_until, lease_token, last_error_code, unique sur carte et fournisseur |
| rate_limits | bucket_hash, window_start, count, expiration, clé composée sur bucket et fenêtre |

- Ajouter UNIQUE(merchant_id,id) sur programs et cards. Imposer les FK composites (merchant_id,program_id) et (merchant_id,card_id) partout où applicables. Relier l’acteur d’une opération à son membership conservé après révocation. Aucune suppression en cascade de l’historique.
- Contraindre operations par UNIQUE(merchant_id,key), UNIQUE(card_id,version_after), delta non nul et balance_after >= 0. Pour les corrections, référencer une opération de la même carte et du même commerce. Limiter le rôle SQL applicatif à SELECT et INSERT sur ce journal. Utiliser un rôle séparé pour les migrations.
- Indexer memberships(clerk_user_id,active), operations(merchant_id,created_at DESC), operations(card_id,created_at DESC), cards(merchant_id,created_at), wallet_jobs(due_at) et les expirations. Paginer les listes par curseur.
- Le journal est la référence pour reconstruire le solde. cards.balance est sa projection transactionnelle. Fournir une commande de contrôle en lecture seule comparant SUM(delta) et balance, y compris les cartes à zéro.

## 5. API minimale et accès

Préfixe M = /api/merchants/[merchantId]. Toutes les mutations sont des POST ou PATCH protégés. Les requêtes métier renvoient des DTO limités aux champs utiles.

| Route | Accès et contrat |
|---|---|
| POST /api/merchants | Compte Clerk autorisé, nom, slug, fuseau. Crée le commerce, son propriétaire et un programme brouillon |
| GET M/program | OWNER ou STAFF, lecture du programme du commerce |
| PATCH M/program | OWNER, champs autorisés selon l’état |
| POST M/program/activate | OWNER, validation et activation atomique |
| POST M/invitations, POST M/invitations/[id]/revoke | OWNER, création ou révocation |
| POST /api/invitations/accept | Compte Clerk connecté, jeton unique, rôle STAFF imposé par le serveur |
| POST M/staff/[id]/revoke | OWNER, désactive un STAFF du commerce |
| GET M/summary, GET M/operations | OWNER, période bornée et pagination |
| POST /api/join/[slug] | Public limité, programme actif, session de carte et lien à conserver lors de la création |
| POST /api/cards/recover | Jeton privé dans le corps, nouvelle session restreinte à la carte |
| GET /api/cards/[id] | Session de cette carte, QR et solde |
| POST M/scan | OWNER ou STAFF, QR ou code de secours, renvoie cardId, balance, version, cadeaux disponibles |
| POST M/operations | OWNER ou STAFF, cardId, kind EARN ou REDEEM, expectedVersion et en-tête Idempotency-Key |
| POST M/operations/[id]/reverse | OWNER, motif obligatoire, expectedVersion et même mécanisme d’idempotence |
| POST M/cards/[id]/block | OWNER, motif, invalide sessions et accès au scan, déclenche retrait Wallet si applicable |
| POST /api/cards/[id]/wallet/google | Session de cette carte, génère le lien d’ajout si activé |

Pour une mutation de points, répondre avec operationId, balanceAfter, versionAfter et rewardsAvailable. En cas de rejeu, renvoyer le résultat initial et relire le solde courant avant une nouvelle action. Utiliser 401 sans session, 403 pour rôle insuffisant, 404 pour ressource étrangère ou inconnue, 409 pour conflit, 422 pour entrée invalide, 429 pour limite atteinte. Exposer un code stable et un requestId sans détails internes.

## 6. Garanties métier à implémenter avant le scanner

Exemple de commande après lecture de la version 8.

~~~http
POST /api/merchants/{merchantId}/operations
Idempotency-Key: 8c9cbc35-45e3-4b04-9476-36859f3bb427
Content-Type: application/json

{"cardId":"b231537e-8020-47c0-91ec-ceab119887ac","kind":"REDEEM","expectedVersion":8}
~~~

1. Vérifier la session Clerk côté serveur. Dans une transaction PostgreSQL courte, contrôler le commerce actif et le rôle actif. Verrouiller les lignes pertinentes dans un ordre constant. Chercher la carte par commerce et identifiant avec SELECT FOR UPDATE paramétré.
2. Rechercher la clé d’idempotence avant de comparer la version. Si elle existe, comparer l’empreinte canonique de l’acteur, la cible, l’action, la version et les paramètres. Même empreinte, même résultat. Sinon renvoyer 409 KEY_REUSED. Traiter aussi la collision d’unicité entre cartes en annulant la transaction puis en relisant la clé.
3. Vérifier carte et programme actifs, puis expectedVersion. En cas de version obsolète, renvoyer 409 STALE_CARD et demander une nouvelle confirmation. Ne jamais relancer automatiquement avec une version différente.
4. EARN ajoute 1. REDEEM soustrait le seuil uniquement si le solde le permet. REVERSE compense une seule opération EARN ou REDEEM, une seule fois, avec motif et solde final non négatif. Aucune édition directe du solde. Le navigateur ne choisit jamais le delta.
5. Insérer le journal, modifier solde et version, puis enregistrer la version Wallet à synchroniser si la carte est liée. Tout valider ensemble. Aucun appel réseau externe dans la transaction.
6. Conserver la même clé UUID dans le navigateur jusqu’à résolution d’une tentative. Une nouvelle intention confirmée génère une nouvelle clé. En cas de deux scans rapprochés, signaler la dernière visite et demander confirmation supplémentaire pour un nouveau crédit.

### Sécurité des cartes

- Distinguer trois éléments. Le QR de l’affiche ouvre l’inscription. Le QR personnel identifie la carte en caisse. Le lien privé redonne accès à la carte. Aucun QR ne suffit à modifier les points.
- QR personnel stable entre deux visites, format versionné contenant un identifiant opaque, qr_version et une signature HMAC-SHA256 côté serveur. Vérifier la signature en temps constant, le commerce, la version et le statut. Prévoir une rotation de clé. Le code manuel aléatoire d’au moins 16 caractères base32 sert uniquement au personnel authentifié, avec limitation des essais.
- Jetons privés et invitations aléatoires de 32 octets, empreinte SHA-256 en base. Pour récupérer une carte, placer le secret dans le fragment du lien, l’échanger par POST même origine puis effacer le fragment de l’historique. Cookie opaque HttpOnly, Secure, SameSite=Lax, limité au chemin /api/cards/[id] avec un nom propre à la carte. Servir la page /card/[id] comme une coquille sans données privées qui interroge cette API. Prévoir un index local sans secret par programme pour retrouver l’identifiant des cartes sur un appareil. Tester deux commerces dans un même navigateur.
- Un QR statique peut être photographié et réutilisé. Réserver le pilote à des cadeaux de faible valeur. Pour des récompenses importantes, prévoir une preuve supplémentaire avant remise. L’accès anonyme ne permet pas de prouver l’identité du détenteur.
- Vérifier les origines des mutations par cookie, interdire les accès interorigines par défaut, désactiver le cache partagé des pages et API privées. Limiter les tentatives d’inscription, récupération et scan côté serveur. Purger les compteurs expirés. Ne journaliser aucun QR, secret, cookie, JWT, corps de récupération ou URL signée. Exclure les scripts de suivi des pages sensibles.

## 7. Google Wallet découplé

Prévoir une interface WalletProvider avec createSaveLink, syncCard et deactivate. Implémenter un faux fournisseur pour les tests, puis Google. Si désactivé, masquer le bouton et ne charger aucune clé Google.

- Créer une classe de fidélité par programme et un objet par carte avec identifiants déterministes dans l’espace de l’émetteur. Vérifier la configuration et l’autorisation de diffusion pour les enseignes pilotes avant ouverture publique.
- Lors du premier ajout, enregistrer le lien carte-fournisseur en état PENDING avant tout appel. Créer ou retrouver la classe et l’objet, renseigner le QR personnel et les points. Générer côté serveur le lien signé « زيد الكارط فـ Google Wallet ». Un double clic doit retrouver le même objet. Relire la carte après création et planifier une reprise si sa version a changé.
- Sur chaque opération, faire un upsert de wallet_jobs en conservant la version cible la plus récente. Une fonction planifiée prend un petit lot avec bail expirant et verrou SQL SKIP LOCKED. Lire le dernier solde, envoyer une valeur absolue par PATCH, puis confirmer uniquement avec le bon jeton de bail. Si une version plus récente existe, garder le travail en attente. Prévoir un délai réseau inférieur au bail et une réconciliation périodique.
- En cas d’erreur transitoire, réessayer avec délais croissants et plafond. Après cinq échecs, signaler l’anomalie et permettre une reprise manuelle. Traiter un blocage en priorité. La caisse refuse toujours une carte bloquée, même si Wallet affiche encore son QR.
- Tester la fréquence et le coût de la fonction planifiée. Démarrer avec un passage toutes les cinq minutes en pilote et mesurer. Préciser sur la carte que l’affichage Wallet peut être décalé. La carte web et la caisse peuvent relire le solde immédiatement.
- Valider sur téléphones réels le parcours complet depuis le navigateur, y compris sur iPhone dans le pays cible. La présence de l’application ne garantit pas le fonctionnement du lien émetteur. Conserver la carte web dans tous les cas.

## 8. Environnements et exploitation

- Local et tests avec PostgreSQL isolé, données fictives, compte Clerk de développement et Wallet simulé. Ne jamais faire tourner les tests sur la production. Les prévisualisations ne reçoivent aucun secret de production.
- Production sur Netlify avec le support Next.js et une région de calcul proche de Neon si disponible. Connexion mutualisée au runtime et connexion directe séparée pour les migrations. Une seule instance de client Prisma par processus réutilisable. Vérifier la configuration de l’adaptateur pour la version installée.
- Fournir .env.example sans valeur sensible avec DATABASE_URL, DIRECT_URL, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY, APP_ORIGIN, CARD_QR_SIGNING_KEY, RATE_LIMIT_KEY, GOOGLE_WALLET_ENABLED, GOOGLE_WALLET_ISSUER_ID et GOOGLE_SERVICE_ACCOUNT_JSON. Valider au démarrage selon l’environnement. Réserver DIRECT_URL à la tâche de migration.
- Déployer avec migrations compatibles avec la version précédente via prisma migrate deploy dans une étape unique contrôlée. Tester restauration sur une base isolée avant le pilote. Documenter le retour à la version précédente et les limites de rétention du forfait choisi.
- Surveiller crédits Netlify, capacité Neon, temps de réponse du scan, erreurs et ancienneté des reprises. Fixer des alertes avant épuisement. Le forfait gratuit peut suspendre le service. Prévoir une procédure de continuité en caisse et un budget avant de promettre une disponibilité commerciale.
- Documenter les données traitées, les durées de conservation retenues, l’information des clients et le traitement des demandes de suppression avant ouverture publique. Les durées dépendent du marché et des engagements du commerce.

## 9. Lots de développement et critères de sortie

| Lot | Travail | Preuve attendue |
|---|---|---|
| 1. Socle | Projet, interface darija RTL, catalogue de textes, Prisma, migrations, Clerk, deux commerces fictifs, rôles, accès pilote | Base recréée à vide, connexion, accès autorisé au bon commerce et refus intercommerce via HTTP |
| 2. Carte web | Programme, affiche, inscription, récupération, QR | Deux commerces dans le même navigateur, récupération sur un second navigateur, aucun compte client |
| 3. Caisse | Journal, transactions, scan caméra et secours, récompense et correction | Démo complète de 10 passages, cadeau et solde à zéro, tests de concurrence PostgreSQL |
| 4. Équipe et suivi | Invitations, révocation, blocage, tableau de bord | Employé révoqué refusé dès la requête suivante, totaux vérifiés sur deux fuseaux |
| 5. Wallet | Fournisseur simulé puis Google en mode test, reprise et activation conditionnelle | Panne simulée sans perte de points, synchronisation du dernier solde et test réel consigné si accès disponible |
| 6. Pilote | Tests mobiles, limites, restauration, supervision, guide d’exploitation | Rapport de recette avec tests réussis, non exécutés, risques et conditions restantes |

À chaque lot, exécuter lint, vérification TypeScript, tests concernés et build de production. Utiliser Vitest ou l’existant pour le domaine, PostgreSQL réel pour transactions et contraintes, Playwright pour les parcours. Fournir commandes reproductibles et résultats. Séparer explicitement simulation, validation locale et essai sur appareil. Si des identifiants manquent, continuer les parties indépendantes sans introduire de contournement d’authentification en production.

### Recette linguistique à chaque lot

- Vérifier avec Playwright la langue et la direction du document, les boutons et les messages d’erreur même avec un navigateur réglé en français. Refuser les textes français ou anglais par défaut dans les composants maîtrisés par le produit.
- Contrôler à 320 et 390 px les retours à la ligne, les formulaires, la navigation clavier, un nom mixte comme Café النخيل, les codes et les montants de points. Tester le scan de l’affiche imprimée et de la carte RTL dès le lot 2. Faire relire les parcours par un locuteur marocain avant le pilote.

### Cas bloquants avant ouverture du pilote

- Deux requêtes identiques simultanées donnent une seule écriture. La même clé avec une autre action donne 409.
- Deux employés tentent de remettre un cadeau avec exactement 10 points. Un seul débit aboutit. Le solde reste à zéro.
- Une panne après insertion du journal mais avant modification du solde annule les deux changements. Une réponse perdue après commit peut être rejouée sans doublon.
- Un employé du commerce A ne peut lire, créditer, corriger ou bloquer une carte B, même en modifiant toutes les valeurs envoyées. Un STAFF ne peut accéder aux fonctions OWNER.
- Une invitation consommée ou expirée est refusée. Un QR altéré, un lien invalide et une carte bloquée sont refusés. Aucun secret n’apparaît dans les journaux.
- Une correction répétée ne peut compenser deux fois la même opération. Un cadeau sur 12 points laisse 2 points. Un échec Wallet ne change jamais le journal.
- Sur Safari iPhone et Chrome Android, contrôler lisibilité du QR, refus de caméra, reconnexion, retour au premier plan et affichage sur petit écran.

## 10. Références techniques

- [Next.js sur Netlify](https://docs.netlify.com/build/frameworks/framework-setup-guides/nextjs/overview/) et [fonctions planifiées](https://docs.netlify.com/build/functions/scheduled-functions/)
- [Crédits et suspension Netlify](https://docs.netlify.com/manage/billing/billing-for-credit-based-plans/billing-faq-for-credit-based-plans/)
- [Connexion de Prisma à Neon](https://neon.com/docs/guides/prisma)
- [Clerk auth côté serveur](https://clerk.com/docs/reference/nextjs/app-router/auth) et [contrôles d’accès OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html)
- [Google Wallet, émission web](https://developers.google.com/wallet/retail/loyalty-cards/web), [mise à jour](https://developers.google.com/wallet/retail/loyalty-cards/use-cases/updates) et [accès à la publication](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/request-publishing-access)
