# Goal Codex V2-04 — Essayer Cliyan avant de s’inscrire

Dans salmi01/fidelity, implémente et teste la démonstration interactive de la page d’accueil. Un commerçant doit pouvoir personnaliser une carte, l’ajouter réellement à Google Wallet si disponible, simuler deux visites puis remettre une récompense. Le parcours web fonctionne sans compte Cliyan, téléphone, e-mail ni appel à Google. L’ajout Wallet est facultatif et peut nécessiter une connexion Google.

## Point de départ vérifié sur master

Lis AGENTS.md, les guides Next.js locaux pertinents, README.md, docs/ROADMAP_CLIYAN.md, docs/ARCHITECTURE_CLIYAN.md et docs/personnalisation.md. Vérifie les éventuels écarts sur ta branche. Poursuis jusqu’à l’implémentation complète du lot 04.

- src/app/page.tsx intègre Demo dans la première section. src/components/demo.tsx affiche un café à 7/10, un champ de nom limité à 36 caractères, un bouton et un pictogramme QR. Fais évoluer cette expérience en conservant les liens vers #demo, le référencement et le prérendu.
- Réutilise les dix modèles de src/modules/programs/presentation.ts, la présentation et les validations du lot 03. Évite d’importer le tableau de bord, Clerk ou des modules serveur dans le composant public.
- Inspecte l’émetteur Google, les signatures, les bannières de progression, le traitement Netlify, les limites de débit et les tests existants. Réutilise les fonctions sûres sans ouvrir les routes privées des cartes.

## 1. Parcours mobile en darija

1. Garde la promesse commerciale et l’aperçu téléphone visibles. Propose « جرّب الكارط ديال محلك » pour accéder directement à la démo. Sur mobile, amène le formulaire à l’écran sans ouvrir le clavier automatiquement.
2. Affiche un exemple utilisable immédiatement. Demande seulement le nom et l’activité pour personnaliser. Propose les dix secteurs sous forme de choix compacts avec icône et libellé. Préremplis couleur, tampon, seuil et récompense. Range les options facultatives dans « بدّل شكل الكارط » avec palette, HEX, cadeau et seuil entier de 2 à 100. Pas de téléversement anonyme de logo.
3. Actualise localement la carte à chaque changement valide. Utilise « غير للتجربة، ماشي كارط حقيقية » et un pictogramme non scannable. Préserve les saisies au retour de Wallet. Un changement de modèle remplace les suggestions après avertissement si elles ont été personnalisées.
4. Commence à seuil moins deux. « زيد نقطة » simule une visite. À une visite du cadeau, affiche « بقات غير نقطة وحدة ». Au seuil, affiche « مبروك! الهدية واجدة » avec la récompense choisie. « سلّم الهدية » déduit le seuil une seule fois et affiche zéro. « عاود جرّب » restaure le solde de départ et conserve le design. Distingue remise, nouvelle simulation et effacement complet.
5. Propose en parallèle le bouton officiel Google Wallet dès que la configuration est valide. Explique que les prochaines visites simulées mettront à jour cette carte. Après le retour, montre les commandes sans obliger à refaire le parcours.
6. Termine par « صايب الكارط ديالك » vers le parcours d’inscription existant ou l’espace commerçant si connecté. Conserve les éventuelles restrictions pilote. Aucun compte ou commerce créé automatiquement. Ne transfère jamais points, pass ou jetons vers un vrai commerce.

Respecte le style Cliyan, la darija arabe RTL dans le système de traduction existant, les noms mixtes avec bdi, les chiffres lisibles et les messages accessibles. Tester clavier, lecteur d’écran, contraste, animations réduites et écran de 360 px. Garder une page informative si JavaScript manque. Charger à la demande les options lourdes. Ne pas ajouter un deuxième simulateur.

## 2. Google Wallet réel et facultatif

- Prévois un interrupteur serveur dédié GOOGLE_WALLET_DEMO_ENABLED, faux par défaut, en complément de GOOGLE_WALLET_ENABLED. Ne touche pas à l’émission normale. Si l’un manque, si la classe est indisponible ou si le quota est épuisé, garder la simulation web et expliquer brièvement l’indisponibilité. Aucun bouton factice.
- Distingue une démo commerciale Cliyan du mode test Google. En mode test de l’émetteur, réserver les essais réels aux comptes autorisés dans un environnement de recette. Documenter le prérequis de publication pour les visiteurs publics. Ne pas activer en production dans ce lot.
- Sur clic explicite seulement, créer ou retrouver une session de démonstration et préparer un objet LoyaltyObject propre à cette session. Utiliser une classe dédiée « Cliyan · Démo » préconfigurée, avec identifiants distincts des classes réelles. Ne jamais modifier une classe partagée selon la saisie d’un visiteur. Éviter la création d’une classe par prospect.
- Sur l’objet, afficher le nom saisi comme exemple, le solde, le seuil et la récompense dans les champs compatibles. Utiliser les bannières communes si adaptées. Garder l’identité Cliyan et la mention de démonstration visibles, sans QR de caisse ni code manuel valide. Expliquer les écarts de rendu avec la carte web. N’accepter aucun lien, image externe ou contenu de notification libre.
- Utiliser le lien d’enregistrement signé côté serveur et le bouton officiel. Une ouverture du lien ne prouve pas l’ajout. Après retour ou annulation, permettre de continuer et de rouvrir le même pass. Ne jamais promettre une notification ni un délai instantané.
- Après préparation du pass, figer son design pendant la simulation. Pour le modifier, proposer de terminer la démo liée puis de recommencer. Réutiliser le même objet pour les visites, la remise et le redémarrage à design constant. Mettre à jour le solde sans réémission. Prévoir expiration après 24 h dès la création dans les données Google et côté serveur. Ne pas promettre la suppression de l’appareil.

Références à vérifier lors du développement — [objet de fidélité](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject), [émission web](https://developers.google.com/wallet/retail/loyalty-cards/web).

## 3. Isolation, fiabilité et coûts

- Avant toute demande Wallet, garder la simulation dans le navigateur. Aucune écriture Neon et aucun appel Google à la frappe, au chargement ou lors des visites locales. Préserver temporairement les choix non sensibles dans sessionStorage si utile. Ne jamais exposer un secret de session au JavaScript.
- Après demande, employer un espace de données de démonstration séparé, avec une session aléatoire opaque en cookie HttpOnly, Secure en production, SameSite adapté au retour Google et expiration courte. Conserver uniquement son empreinte serveur et les données strictement nécessaires. Aucun Merchant, Program, Card, Operation, abonnement, paiement ou statistique métier fictif. Ne pas réutiliser les fixtures locales en production.
- Contrôler côté serveur origine, session, expiration, taille, valeurs et transitions. Générer les identifiants côté serveur. Aucune route publique ne doit accepter une cible Wallet arbitraire. Isoler deux visiteurs même s’ils saisissent le même nom. Réponses privées non mises en cache. Exclure noms saisis, cookies, JWT et liens d’ajout des journaux et mesures.
- Avant tout appel externe, appliquer des plafonds atomiques configurables par session, IP et journée globale. Valeurs initiales proposées pour le pilote, ajustables après mesure — 3 émissions par IP par heure, 100 par jour au total et 20 actions par session par minute. Réessayer le même objet sans consommer une nouvelle émission. En cas de limite, expliquer et maintenir le mode web.
- Pour une session liée, le serveur applique les actions autorisées avec version et clé d’idempotence. Empêcher doubles clics, remises répétées, réponses anciennes et écritures hors ordre. En cas de panne Google, garder le dernier solde, afficher la synchronisation en attente et reprendre avec temporisation bornée. Éviter toute reconstruction de classe ou boucle de requêtes. Préserver la priorité des cartes réelles.
- Purger les données expirées par lots, y compris les tâches obsolètes, sans supprimer les compteurs encore utiles. Documenter la durée de conservation. Ne pas ajouter de service payant. Si nécessaire, fournir une migration Prisma additive et les droits SQL minimaux.

## 4. Recette et livraison

| Test | Résultat attendu |
|---|---|
| Visiteur anonyme, Google désactivé | Personnalisation et cycle complet accessibles, zéro écriture métier |
| Café à 9, puis nouveau test à 2 et 100 | 7 → 8 → 9 → remise à 0 pour le café. Même logique aux bornes |
| Retour Google, annulation puis nouvel essai | Configuration conservée, aucune duplication ni fausse confirmation |
| Deux navigateurs et deux onglets, double clic | Aucun accès croisé, une seule action par intention et même pass lors des reprises |
| Panne, quota, expiration à 24 h et purge | Mode web disponible, session expirée refusée, reprise bornée |
| Tentative de scan en caisse | Aucun crédit ni cadeau réel. Statistiques et historiques inchangés |
| Carte réelle du lot 03 | Design, inscription, scan, remise et synchronisation inchangés |
| Mobile et ordinateur | Aucun débordement, liens #demo et inscription utilisables, parcours RTL lisible |

Ajoute des tests unitaires, tests PostgreSQL isolés et intégration Google simulée. Exécute les scripts pertinents de package.json avec pnpm, dont lint, typecheck, test, test:local et build. Vérifie le rendu à 360, 390 et 1440 px. Fournis des captures si possible. Effectue une recette sur appareil Android autorisé si disponible, sinon donne le protocole exact. Distingue clairement tests simulés, vérifications réelles et points bloqués.

Livre le code, les tests, .env.example sans secrets, docs/demo-interactive.md avec préparation de la classe, variables Netlify, quotas, migration, coûts, activation progressive et retour arrière. Mets à jour le README et le statut du lot dans la roadmap selon les vérifications réellement effectuées. Résume fichiers modifiés et résultats. Aucun déploiement, aucune modification des comptes ou données de production. Apple Wallet reste au lot 05.
