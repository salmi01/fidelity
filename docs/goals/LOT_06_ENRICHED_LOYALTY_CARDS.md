# GOAL — LOT_06_ENRICHED_LOYALTY_CARDS

## Mission
Implémenter des cartes de fidélité enrichies pour Cliyan (cliyan.com), SaaS marocain de fidélisation. Transformer la carte en support de fidélité et de contact permanent, sans compte client obligatoire, sans application native et avec des coûts d'exploitation minimaux. Livrer du code fonctionnel et testé, pas seulement un plan.

## 1. Contexte et préparation
- Repo : `salmi01/fidelity`. Lot 04 déployé ; lot 05 Apple Wallet développé sur `feature/lot-05-apple-wallet`, validation à confirmer. Demande de publication Google Wallet soumise et en revue.
- Inspecter le code, les migrations, les modèles de données, les tests, les conventions et les goals existants avant toute modification. Vérifier l'état Git et la présence réelle des changements du lot 05. Ne pas supposer qu'il est fusionné.
- Créer `feature/lot-06-enriched-loyalty-cards` depuis la base intégrant le lot 05 validé ou, s'il reste en attente, depuis sa branche avec accord sur cette dépendance ; préserver tout travail non commité. Si la base est ambiguë, demander confirmation avant de changer de branche. Ne pas fusionner master ni déployer.
- Réutiliser l'architecture existante (PostgreSQL, Clerk, adaptateurs Wallet, PWA, Netlify) ; pas de nouveau service payant ni refonte générale.
- Toute interface visible doit rester en darija marocaine écrite en arabe, RTL, mobile-first. Respecter les composants et la charte actuels (vert #0E3E2E, jaune #F7BA01, crème #FCFBF6 pour l'identité Cliyan ; couleurs propres aux commerces pour leurs cartes).
- Consulter les références officielles Google Wallet LoyaltyClass/LoyaltyObject et Apple PassKit avant de fixer les mappings. Ne pas dépendre de l'acceptation Google pour développer ou tester la carte web.

## 2. Profil commerçant enrichi
Ajouter dans les paramètres existants une section simple, avec champs facultatifs : téléphone, WhatsApp, adresse, lien Google Maps, horaires (texte libre simple pour le MVP), site web, Instagram, courte description. Préremplir à partir des données existantes lorsqu'elles existent. Le commerçant choisit les informations publiques affichées sur les cartes ; aucune coordonnée privée de compte Clerk ne doit être publiée automatiquement.

- Centraliser ces données au niveau du commerce, indépendamment des programmes et cartes. Préparer leur réutilisation dans la future page publique du commerce.
- Valider côté serveur les longueurs, formats, URL HTTPS et numéros ; normaliser les numéros marocains et générer des liens WhatsApp valides. Empêcher XSS, URL dangereuses et accès inter-commerces. Ne pas récupérer côté serveur des URL arbitraires.
- Ne pas afficher les champs vides. Afficher des liens de contact cliquables lorsque le support le permet ; prévoir un fallback web.
- Enregistrement simple, aperçu et messages d'erreur en darija. Exemples de libellés : `معلومات المحل`، `الواتساب`، `فين كاين المحل`، `أوقات الخدمة`.

## 3. Cartes enrichies et progression graphique
Étendre l'éditeur actuel sans dupliquer ses fonctionnalités.
- Proposer des modèles par activité (café, snack/restauration, coiffure, lavage auto, beauté, pâtisserie, commerce générique) avec icônes cohérentes, valeurs initiales modifiables et respect du logo/couleurs déjà configurés. Ne pas écraser les choix existants.
- Afficher les tampons individuels acquis/non acquis et un symbole de récompense final. Le nombre de tampons doit correspondre exactement à la règle du programme. Gérer 0, progression partielle, seuil atteint, récompense consommée et seuils élevés avec rendu lisible (grille ou compteur de secours). Ne jamais inventer une progression.
- Afficher le compteur numérique en complément et la prochaine récompense calculée à partir de l'état métier serveur. Exemples : `باقي ليك جوج نقط باش تاخد الهدية` / `الهدية ديالك واجدة`. Adapter le texte au nombre réel ; ne pas afficher de valeurs contradictoires.
- Afficher une explication concise du programme issue de sa configuration réelle, sans modifier les règles d'attribution ou de consommation.
- Générer les images de progression de manière déterministe, réutilisables par programme/version visuelle/état de progression. Mettre en cache ; ne pas créer une image par client. Pour un programme de 10 tampons, viser 11 états graphiques par version. Borner les dimensions, le poids, le coût de génération et le cache. Utiliser des URL versionnées lorsque nécessaires pour éviter les images obsolètes. Ne jamais inclure de QR individuel, prénom, jeton ou autre donnée privée dans une image mutualisée.
- Préserver le QR code unique existant et ses contrôles serveur ; aucune modification du protocole de validation sans nécessité démontrée.

## 4. Identification facultative
- Permettre au client de saisir un prénom facultatif lors de la création de carte ; possibilité évidente de continuer sans prénom (`كمل بلا سمية`). Pas de compte, téléphone, email ni OTP imposé.
- Réutiliser ou générer un identifiant membre public opaque, stable, non secret et distinct du jeton d'accès/QR de validation. Ne pas exposer d'identifiant interne sensible.
- Valider et échapper le prénom ; limiter sa longueur. Prévoir une modification/suppression via un parcours déjà autorisé si possible sans créer de faille ; sinon documenter le report. Les cartes existantes sans prénom restent valides.
- Ne pas implémenter la récupération de carte par téléphone/email ni le PIN facultatif dans ce lot. Documenter ces sujets comme évolutions séparées.

## 5. Cohérence des trois supports
Utiliser un modèle de présentation partagé, dérivé de l'état métier, et des adaptateurs spécifiques. La carte web est le fallback de référence.

### Google Wallet
- Réutiliser la LoyaltyClass par programme et LoyaltyObject par carte si confirmé dans le code. Informations communes au niveau classe, individuelles au niveau objet ; éviter la duplication.
- Exploiter les champs natifs pertinents (`textModulesData`, `linksModuleData`, `accountName`, `accountId`, `loyaltyPoints`, `heroImage`) selon leurs contraintes documentées. Prioriser les champs utiles, respecter limites et formats. Ne pas simuler un contrôle du layout natif.
- Utiliser des images accessibles par HTTPS lorsque requis, sans données privées. Conserver IDs des classes/objets et flux de sauvegarde existants.
- Tester en mode test avec comptes autorisés ; ne pas contourner la revue Google, ne pas demander de nouvelle publication automatiquement.

### Apple Wallet
- Conserver Pass Type ID, Team ID, serialNumber, jetons et signatures existants. Adapter les champs avant/arrière, images et liens aux capacités réelles du type de pass actuel ; privilégier lisibilité et QR code.
- Utiliser une image de progression dans un emplacement compatible (strip si approprié), avec compteur numérique de secours. Vérifier dimensions, formats, limites et comportement sur iPhone. Ne pas promettre un rendu identique à Google.
- Réutiliser le mécanisme de mise à jour du lot 05, sans introduire de notifications marketing APNs.

### Carte web et aperçus
- Afficher les mêmes données métier, coordonnées et progression, avec RTL et accessibilité (contrastes, texte alternatif, boutons tactiles).
- Étendre l'aperçu existant pour visualiser web/Google/Apple ; identifier les aperçus Wallet comme approximatifs. Prévisualiser au minimum les états vide, partiel et récompense disponible. Ne pas créer une seconde démo concurrente du lot 04.

## 6. Synchronisation, compatibilité et coûts
- Les modifications de profil ou de présentation doivent se répercuter sur les cartes existantes sans réinstallation, selon les mécanismes supportés. Une modification de points/récompense doit actualiser la progression et le texte correspondant.
- PostgreSQL reste la source de vérité. Ne pas rendre l'attribution de points dépendante de la disponibilité Apple/Google. Réutiliser les mécanismes de synchronisation existants ; gérer erreurs temporaires, retries bornés, idempotence, ordre des versions et absence de configuration Wallet. Éviter les mises à jour massives synchrones dans une requête utilisateur ; proposer une solution bornée compatible Netlify, sans infrastructure payante imposée. Si une garantie de livraison nécessite un nouveau mécanisme, l'expliciter et implémenter le minimum fiable.
- Ne pas envoyer de notification commerciale lors d'une simple modification de profil. Respecter quotas et limites fournisseurs ; ne pas lancer de fan-out réel en production.
- Migrations additives, rétrocompatibles, non destructives ; valeurs facultatives et defaults sûrs. Préserver cartes, URLs, soldes, récompenses, historiques et autorisations. Tester sur PostgreSQL local uniquement après vérification de DATABASE_URL.
- Aucun secret dans les logs, images, URLs publiques, commits ou rapport. Respecter isolation multi-tenant, minimisation des données et contrôles d'accès existants.

## 7. Préparer le LOT 07 — Messages et notifications Wallet
Le lot suivant sera dédié aux communications manuelles et notifications, avant le lancement pilote. Préparer uniquement les fondations : séparation claire des données commerce/programme/client, adaptateurs Wallet réutilisables, synchronisation fiable et documentation des capacités/limites de chaque support. Identifier les futurs besoins de consentement, désinscription, quotas, historique et isolation par commerce. Ne pas assimiler l'installation d'une carte à un consentement marketing. Ne pas implémenter campagnes, segmentation, planification, moteur de messages, tarification ou collecte supplémentaire dans ce lot.

## 8. Tests et critères d'acceptation
- Profil : champs vides, valeurs valides/invalides, visibilité choisie, édition, liens WhatsApp/Maps, contrôle d'accès et isolation multi-tenant.
- Progression : 0, 1, seuil-1, seuil atteint, consommation, seuil élevé ; cohérence du compteur et du texte ; cache/versionnement et absence de données privées dans les images mutualisées.
- Création de carte avec/sans prénom ; anciennes cartes inchangées ; identifiant stable ; QR et validation serveur sans régression.
- Payloads Google et Apple : champs communs/individuels, limites, signature pkpass, identifiants stables, mises à jour, erreurs fournisseur et Wallet désactivé. Utiliser mocks pour les tests automatisés ; ne pas prétendre qu'ils valident le rendu réel.
- Vérifier la carte web et l'éditeur sur mobile/desktop, RTL, accessibilité, et les parcours des lots précédents.
- Exécuter migrations locales, tests unitaires/intégration, lint, typecheck, build et autres contrôles existants. Corriger les régressions. Distinguer clairement tests réussis, échoués, non exécutés et tests manuels à faire.
- Préparer un scénario manuel sur Android et iPhone : créer carte, installer, ajouter point, atteindre/consommer récompense, modifier coordonnées, vérifier mise à jour sans réinstallation. Utiliser HTTPS de recette pour les callbacks ; ne pas exposer la base locale ou des secrets.

## 9. Livrables et fin du goal
- Implémentation complète, migrations, tests et documentation technique concise selon les conventions du repo.
- Rapport : fichiers modifiés, décisions, commandes exécutées, résultats, limites réelles des Wallets, estimation des coûts supplémentaires, éventuelles variables d'environnement (noms uniquement), dépendance lot 05 et statut revue Google.
- Fournir la procédure exacte de validation fonctionnelle et les étapes ultérieures de déploiement/migration, sans les exécuter en production.
- Ne pas faire de push, merge master ou déploiement automatique. Laisser les modifications prêtes pour revue ; signaler tout blocage plutôt que de contourner une sécurité ou inventer un résultat.
- Le lot est prêt pour revue quand les critères techniques sont satisfaits ; la validation fonctionnelle sur appareils réels reste à confirmer par le propriétaire de Cliyan.

## Références officielles
- https://developers.google.com/wallet/reference/rest/v1/loyaltyclass
- https://developers.google.com/wallet/reference/rest/v1/loyaltyobject
- https://developers.google.com/wallet/retail/loyalty-cards/use-cases/trigger-push-notifications
- https://developer.apple.com/documentation/walletpasses
