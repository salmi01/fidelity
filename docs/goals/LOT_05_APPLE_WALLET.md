# Goal Codex V2-05 — Apple Wallet pour Cliyan

Implémente et teste dans salmi01/fidelity l’ajout depuis le web d’une carte de fidélité à Apple Wallet, sa mise à jour sur iPhone et une déclinaison pour la démo du lot 04. Le client conserve la carte web, sans compte Cliyan ni application native. Livre le code complet derrière des interrupteurs désactivés par défaut. Ne déploie rien en production, ne souscris à aucun service et ne modifie aucun compte externe.

## 1. Partir de master

Lis AGENTS.md, les guides Next.js locaux pertinents, README.md, docs/ROADMAP_CLIYAN.md, docs/ARCHITECTURE_CLIYAN.md, docs/personnalisation.md et docs/demo-interactive.md. Inspecte le schéma Prisma, les migrations et permissions SQL, les traitements Netlify, la caisse et les tests. Confirme les écarts puis poursuis l’implémentation sans t’arrêter au plan.

- V2-03 fournit dix modèles, le logo, les couleurs et la révision du design. Réutilise la présentation métier. Remplace l’aperçu Apple approximatif par une prévisualisation cohérente avec les champs réellement émis, toujours indiquée comme indicative.
- V2-04 fournit une démo prérendue sur /#demo, avec un café à 7/9, un mode local et un mode Google facultatif. Préserve la possibilité de tout essayer sans Wallet.
- Google n’a pas encore accordé l’accès public. Ne demande pas cet accès, ne modifie ni ses clés ni ses interrupteurs. Apple doit fonctionner quand Google est désactivé et inversement.
- WalletPass et WalletJob incluent provider. Inspecte toutes les contraintes SQL, fonctions de réservation de tâches, filtres et hypothèses Google avant toute réutilisation. Chaque traitement doit ignorer les tâches de l’autre fournisseur. Ne mélange pas WalletDesign et les classes Google avec le rendu Apple.

## 2. Ajouter une carte client depuis le web

1. Sur la carte privée, proposer le badge officiel Apple au format adapté, sans le redessiner. Favoriser le bon parcours sur iPhone, garder la carte web et préserver le parcours Android. Interface en darija arabe RTL dans les fichiers de traduction existants. Expliquer en cas d’échec « ما قدرناش نزيدو الكارط دابا، تقدر تستعملها من هنا ».
2. Sur action explicite, créer ou retrouver la liaison Apple en transaction. Utiliser par exemple POST /api/cards/[id]/wallet/apple, avec session de cette carte, contrôle d’origine, autorisations métier et limitation atomique. Ne jamais émettre à partir du seul identifiant. Tester une remise du fichier compatible Safari via navigation ou formulaire, sans dépendre d’une fenêtre surgissante. Répondre avec application/vnd.apple.pkpass, nom de fichier neutre et cache privé no-store.
3. Utiliser un pass storeCard. Conserver un serialNumber opaque stable et unique pour le même passTypeIdentifier. Deux demandes simultanées doivent donner la même identité. Un téléchargement ne prouve pas l’installation. Autoriser la coexistence des deux Wallets sans dupliquer la carte métier.
4. Afficher commerce, logo avec repli Cliyan, couleur contrastée, solde et seuil, récompense et état disponible. Reprendre exactement la valeur du QR de caisse et le code manuel autorisé existants. Tester noms mixtes, accents, arabe, 0, seuil atteint et dépassé. Aucune URL privée de récupération, donnée Clerk ou donnée personnelle superflue dans le pass. Ne jamais accorder de récompense sur la seule foi du solde affiché.

## 3. Signature et exploitation sur Netlify

- Utiliser le runtime Node côté serveur et une bibliothèque maintenue compatible avec la version du dépôt. Vérifier son intégration au bundle Netlify, les ressources PNG et les variantes haute résolution. Produire pass.json, les ressources, le manifeste et la signature détachée conformes aux spécifications Apple. Inclure la bonne chaîne intermédiaire WWDR et vérifier la correspondance certificat, clé, Pass Type ID et Team ID.
- Prévoir APPLE_WALLET_ENABLED=false et APPLE_WALLET_DEMO_ENABLED=false, ce dernier subordonné au premier. Documenter les paramètres serveur pour Team ID, Pass Type ID, certificat, clé privée protégée, mot de passe éventuel, intermédiaire WWDR, origine HTTPS canonique et secrets des jetons. Adapter le format aux limites réelles de Netlify. Vérifier la disponibilité des secrets pour les fonctions concernées. Aucune clé privée requise au build public.
- Aucun secret dans Git, exemples, journaux, sorties de test ou variables NEXT_PUBLIC. Ne jamais transmettre la clé à un générateur de pass tiers. En cas de certificat absent, expiré ou incohérent, isoler l’erreur Apple, masquer l’action indisponible et conserver le démarrage du site, Google et la caisse.
- Séparer l’arrêt des nouvelles émissions de la maintenance des passes distribués. Documenter rotation avant expiration sans changer l’identité des cartes et retour arrière. N’utiliser aucun secret réel pour les tests automatisés.

## 4. Actualiser les passes installés

Implémente le service web Apple complet en HTTPS. Définis webServiceURL sans doubler /v1 et un authenticationToken stable, aléatoire et propre au pass, distinct de la session web. Prévoir sa restitution sécurisée pour les réémissions. Respecter les authentifications de chaque route Apple sans imposer Clerk, cookie web ou contrôle d’origine navigateur aux appels machine.

| Méthode et chemin relatif à webServiceURL | Résultat attendu |
|---|---|
| POST /v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier}/{serialNumber} | Vérifier ApplePass, inscrire le terminal et actualiser son pushToken. 201 si créé, 200 si déjà inscrit |
| DELETE sur le même chemin | Vérifier ApplePass et retirer uniquement cette inscription |
| GET /v1/devices/{deviceLibraryIdentifier}/registrations/{passTypeIdentifier} | Traiter passesUpdatedSince, retourner seulement les numéros inscrits concernés et lastUpdated, ou 204 |
| GET /v1/passes/{passTypeIdentifier}/{serialNumber} | Vérifier ApplePass, livrer la dernière version signée avec Last-Modified et gérer If-Modified-Since sans perdre de mise à jour |
| POST /v1/log | Borner les entrées et traiter les erreurs sans conserver de contenu sensible brut |

- Prévoir plusieurs appareils par pass et plusieurs passes par appareil. Isoler les inscriptions par environnement, type et numéro. Protéger les jetons des appareils, limiter les abus et exclure les identifiants sensibles des journaux.
- Utiliser un curseur monotone fiable, y compris lors de changements simultanés. Les crédits, remises, annulations, blocages de carte et changements de design doivent tous déclencher la bonne version. Respecter les différences entre blocage de carte et suspension commerciale. Conserver le contrôle en caisse même hors synchronisation.
- Après validation de l’opération en base, faire traiter le changement hors du chemin critique de la caisse. Envoyer aux appareils inscrits une notification APNs de mise à jour Wallet avec charge vide, en production selon les exigences Apple. Le téléphone récupère ensuite la version signée. Ne pas confondre acceptation APNs et installation de la mise à jour.
- Réutiliser le traitement planifié existant si compatible. Regrouper les versions, paginer les changements de design, gérer les baux concurrents, les jetons invalides, reprises temporisées et erreurs définitives. Ne pas bloquer une vente si Apple est indisponible. Documenter la latence et le coût attendus sans promettre une synchronisation immédiate.

## 5. Démonstration commerciale

- Sur /#demo, afficher l’option Apple uniquement si les deux interrupteurs Apple le permettent. Aucune signature ni écriture avant la demande Wallet. Garder le prérendu et les dix modèles. Ne pas exiger de configuration Google.
- Réutiliser la session de démonstration, ses quotas et transitions après vérification de leur indépendance vis-à-vis de Google. Prévoir une identité Apple distincte pour la démo, sans collision ni accès aux cartes réelles. Aucun QR utilisable, aucune valeur échangeable, aucune écriture dans les statistiques ou cartes métier.
- Marquer le pass « Cliyan · Démo » et « غير للتجربة ». Fixer expirationDate à 24 h de la création et faire respecter la même échéance côté serveur. Préserver l’identité lors d’une nouvelle simulation, sans repousser l’expiration. Prévoir invalidation et nettoyage sans promettre la suppression automatique sur l’iPhone.
- Tester le retour de Safari, le refus d’ajout, les transitions 7 → 8 → 9 → 0 → 7, la mise à jour du pass et la fin de session. Le mode local doit rester disponible en cas d’échec.

## 6. Critères de livraison

- Ajouter les migrations additives, permissions minimales et index utiles. Tester une base existante avec cartes Google et démonstrations en cours. Aucune réinitialisation de base.
- Tester les quatre combinaisons Apple et Google, les interrupteurs démo, la session absente, l’accès entre commerces, les doublons et la signature avec certificats de test éphémères. Vérifier le contenu et la signature du fichier indépendamment de sa génération. Un certificat de test local ne valide pas l’installation sur iPhone.
- Simuler APNs et tester le protocole complet, dont jetons incorrects, liste vide, curseur ancien, versions proches, deux appareils, désinscription, reprise et état final après annulation. Prouver qu’une tâche Google ne peut pas consommer une tâche Apple. Tester les anciens parcours et la démo locale sans identifiants externes.
- Exécuter les scripts pertinents de package.json avec pnpm, notamment lint, typecheck, test, test:local et build sur environnement isolé. Vérifier l’affichage mobile et ordinateur. Rapporter les échecs ou prérequis manquants.
- Rédiger docs/apple-wallet.md avec création du Pass Type ID, CSR et certificat, configuration Netlify, migration, dépannage, renouvellement et désactivation progressive. Fournir une recette iPhone physique via Safari HTTPS avec ajout, scan caisse, crédit, cadeau, changement de logo, retrait et réajout. Si matériel ou certificats indisponibles, poursuivre tous les tests locaux et signaler explicitement la recette réelle en attente.
- Mettre à jour .env.example, README et la roadmap selon les validations effectivement réalisées. Livrer le bilan des modifications et les actions manuelles restantes. Hors périmètre — Apple Pay, NFC, app native, campagnes marketing, lots 06 et suivants.

## Documentation officielle à consulter

- [Identifiants et certificats Wallet](https://developer.apple.com/help/account/capabilities/create-wallet-identifiers-and-certificates/)
- [Création et distribution de passes](https://developer.apple.com/wallet/get-started/)
- [Format Wallet Passes](https://developer.apple.com/documentation/walletpasses)
- [Service web de mise à jour](https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes)
- [Badge Apple Wallet](https://developer.apple.com/wallet/add-to-apple-wallet-guidelines/)
