# Cliyan V2 — Principes d’architecture

Repères relevés le 22 décembre 2026 dans salmi01/fidelity, à confronter à la branche de travail. Lire AGENTS.md, les guides Next.js locaux indiqués, README.md, docs/admin.md, prisma/schema.prisma, les migrations, les permissions SQL et les tests avant modification. Les choix ci-dessous orientent les évolutions. Seul le goal courant définit les changements à livrer.

## Responsabilités

| Existant | Convention pour la suite |
|---|---|
| Next.js, TypeScript, Clerk | Identifier le commerçant côté serveur. Vérifier rôle, appartenance au commerce et restrictions effectives à chaque mutation. Conserver les sessions client distinctes de Clerk. |
| Merchant, Membership, Program | Un programme par commerce actuellement. Séparer identité commerciale, présentation et conditions de fidélité. Réutiliser le nom officiel du commerce et le titre de carte dans leurs rôles respectifs. |
| Card, Operation | La présentation lit la progression. Seules les opérations métier autorisées modifient les points. Ne jamais recalculer un historique lors d’un changement visuel. |
| WalletPass, WalletJob | Conserver la liaison des cartes et la reprise des traitements. Distinguer version du design du programme et version du solde individuel. |
| PilotAccess, PlatformUser, Subscription, Payment | Réutiliser les décisions d’accès existantes. Un abonnement par commerce et des autorisations plateforme séparées. Aucun nouveau niveau tarifaire dans le lot 03. |

## Présentation et données

Construire un modèle de présentation typé partagé par l’éditeur, la carte web et les aperçus. Résoudre dans l’ordre les valeurs enregistrées, puis les valeurs historiques de repli. Copier les valeurs du modèle lors de sa sélection. Une modification ultérieure du catalogue ne doit jamais modifier les cartes publiées.

Conserver Program.title, color, rewardLabel et threshold. Ajouter seulement les données manquantes par migration additive, par exemple identifiant de secteur, icône autorisée, référence de logo et révision. Rester compatible avec les anciennes lignes et les couleurs existantes. Éviter la duplication par carte. Le contrat public expose uniquement les champs affichables.

Préserver les droits minimaux PostgreSQL, les contraintes par commerce, les transactions et les éventuelles fonctions SQL de lecture. Vérifier prisma/grants.sql. Garder le rôle administratif séparé. Réserver DIRECT_URL aux opérations prévues par le dépôt. Ne jamais réinitialiser une base ni exécuter la migration sur la production pendant ce goal.

## Wallet et coûts

Le chemin actuel utilise une classe Google par programme et un objet par carte. Vérifier les identifiants et les champs réellement envoyés avant de modifier la classe. Mapper seulement les propriétés compatibles, notamment programLogo et hexBackgroundColor. Référence [LoyaltyClass](https://developers.google.com/wallet/reference/rest/v1/loyaltyclass). Garder GOOGLE_WALLET_LOGO_URL comme repli et les bannières communes de progression là où elles sont utilisées.

Enregistrer la révision souhaitée dans la même transaction que le design. Regrouper les changements successifs d’un programme. Synchroniser la classe existante en tâche de fond avec reprise, puis uniquement les objets portant une surcharge concernée. Un changement commun ne doit pas provoquer un appel par carte sans nécessité. Préserver les travaux de solde et de désactivation. Réutiliser le traitement Netlify existant, avec lots bornés, sans nouveau service permanent. La future intégration Apple aura son propre rendu.

## Exploitation

- Conserver l’interface commerçant et client en darija arabe RTL, les valeurs techniques en LTR et /admin en français. Respecter le système de traduction en place.
- Utiliser un stockage durable compatible Netlify pour les logos. Documenter volume, nettoyage, configuration et coût éventuel. Éviter les écritures à chaque frappe et les appels externes à chaque aperçu.
- Journaliser erreurs et compteurs de synchronisation sans token, QR, lien privé, code manuel ni image brute. Prévoir une reprise idempotente et une procédure de retour à la version précédente.
- Pour les lots futurs, traiter les montants en centimes de MAD, les horaires métier en Africa/Casablanca et les instants en UTC. Ne créer aucune table anticipée pour la roadmap.
