# Cliyan V2 — Feuille de route produit

Cliyan aide un commerce marocain à faire revenir ses clients. À la caisse, le parcours doit rester rapide sur téléphone. Un client peut conserver sa carte web sans installation ni coordonnées obligatoires.

## Mode d’emploi

Les numéros V2 suivent les lots d’administration 1 et 2. Les anciens lots du README, dont la caisse et Google Wallet, gardent leur numérotation historique. La [démo V2-04](goals/LOT_04_DEMO_INTERACTIVE.md) réutilise la [personnalisation V2-03](goals/LOT_03_PERSONNALISATION.md). Lire aussi [les principes techniques](ARCHITECTURE_CLIYAN.md). Chaque lot ultérieur aura son propre goal après vérification de la version alors disponible.

**Lot 04 validé localement sur branche, sans déploiement.** Lint, TypeScript et build réussis. 40 tests unitaires, 21 tests PostgreSQL isolés et 27 scénarios Chrome réussis, dont 4 avec Wallet simulé. Rendu inspecté à 360, 390 et 1 440 px. Le [guide de recette](demo-interactive.md) décrit les configurations et le protocole Android. L’essai physique avec un émetteur autorisé et TalkBack, la validation auprès des commerces et les mesures Netlify et Neon restent à faire avant toute ouverture publique.

**Lot 05 implémenté en local, sans déploiement.** Le [guide Apple Wallet](apple-wallet.md) couvre émission, mises à jour et démo. Les 44 tests unitaires, 22 scénarios PostgreSQL et 29 scénarios Chrome passent. Signature CMS vérifiée avec une autorité locale. APNs simulé. Les certificats Apple, la recette Safari sur iPhone, la distribution et les mesures Netlify restent à valider. Aucun accès public Google demandé.

## Trajectoire

| Lot | Résultat attendu | Dépendance ou décision avant lancement | Indicateur à observer |
|---|---|---|---|
| 03 · Personnalisation | Le propriétaire publie une carte reconnaissable à partir de dix modèles | Conserver les règles des cartes actives et leur progression | Temps pour publier, échecs de synchronisation |
| 04 · Démo interactive | Un prospect personnalise une carte et teste un gain et un cadeau depuis la landing page | Réutiliser le rendu 03. Isoler les cartes de démonstration, plafonner les émissions et exclure les données fictives des statistiques | Démonstrations terminées et inscriptions |
| 05 · Apple Wallet | Un client iPhone ajoute sa carte et retrouve son solde à jour | Valider compte, certificats, coûts, cycle de mise à jour et tests sur appareil | Ajouts réussis et délais de mise à jour |
| 06 · Programmes | Le commerçant choisit visites, dépenses ou produits et un catalogue de paliers | Définir unités, arrondis, annulations et préservation des droits acquis. Étudier la cagnotte séparément | Deuxième visite et récompenses utilisées |
| 07 · Page commerce | Le commerçant partage horaires, menu, itinéraire, réseaux et inscription | Réutiliser la marque du lot 03. Séparer page publique et carte privée | Inscriptions issues de la page |
| 08 · Happy Hours | Une visite éligible reçoit un bonus sur un créneau local | Après 06, formaliser cumul, plafonds, annulations et heure de Casablanca | Visites comparées aux mêmes créneaux antérieurs |
| 09 · Campagnes | Le propriétaire diffuse une offre ciblée | Vérifier les capacités de chaque canal, préférences, fréquence et coûts | Offres utilisées et désabonnements |
| 10 · Relances | Un client éligible reçoit un rappel pertinent | Après 09, prévoir exclusion après retour, consentement adapté et absence de doublons | Retours à 7 jours après relance |
| 11 · Parrainage | Deux clients gagnent un bonus au premier achat validé du filleul | Lien distinct de la carte privée, attribution unique et gestion des annulations | Premiers achats validés par invitation |
| 12 · Statistiques | Le commerce comprend ses retours clients et choisit une action | Réutiliser les opérations dès maintenant. Distinguer corrélation et effet causal | Taux de retour à 30 jours par cohorte mature |
| 13 · Gamification | Défis temporaires et niveaux VIP facultatifs | Après 06 et 08, préciser durée, budget et droit aux cadeaux | Défis terminés et coût des cadeaux |

## Pilotage

- Tester dès le lot 03 auprès de 5 à 10 commerces volontaires. Observer la création sur téléphone, le premier scan en caisse et la compréhension de la récompense. Relever les difficultés avant de figer le goal suivant.
- Pour chaque lot, une branche dédiée, une démonstration, des tests de non-régression et une validation avant publication. Consigner ce qui a été livré et les questions ouvertes.
- Les indicateurs sont des pistes de mesure. Réutiliser les données disponibles et documenter les limites. Une carte ne correspond pas forcément à une personne unique.
- Les tarifs, les restrictions par formule, le PIN facultatif et le paiement en ligne restent à décider séparément. Ne pas les implémenter avec le lot 03.
