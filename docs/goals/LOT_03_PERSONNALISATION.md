# Goal Codex V2-03 — Personnaliser une carte Cliyan

Implémente et teste ce lot dans salmi01/fidelity. Un propriétaire doit pouvoir donner à sa carte l’identité de son commerce depuis son téléphone, prévisualiser le résultat et le publier sans perdre les points ni remplacer les cartes déjà distribuées.

Lis [la roadmap](../ROADMAP_CLIYAN.md) et [l’architecture](../ARCHITECTURE_CLIYAN.md). Inspecte le dépôt et résume les écarts avant de poursuivre l’implémentation. Réutilise l’éditeur, la validation, les routes du programme, le rendu client et les services Wallet existants. Ne t’arrête pas au plan. Ne déploie pas en production.

## 1. Expérience propriétaire

- Intègre l’éditeur dans le parcours existant de création et de modification. Garde les écrans simples avec des sections activité, identité, récompense et aperçu. Affiche l’aperçu à côté sur ordinateur et à portée de main sur mobile, sans défilement horizontal à 360 px.
- Respecte la darija en caractères arabes et le RTL. Exemples de libellés « اختار نوع المحل ديالك », « زيد لوغو المحل », « شوف الكارط ديالك », « حفظ التغييرات ». Conserve le vert #0E3E2E, le jaune #F7BA01 et le crème #FCFBF6 pour les commandes Cliyan. Le design du commerce s’applique à sa carte.
- Affiche le nom réel du commerce. Utilise le parcours autorisé pour le modifier et distingue le titre de la carte. Propose logo facultatif, remplacement, suppression, palette, couleur HEX #RRGGBB et icône de tampon parmi une liste locale. Assure un texte contrasté et un QR scannable sur fond clair. Affiche la progression en chiffres même avec des tampons.
- Actualise localement l’aperçu sans enregistrer à chaque frappe. Utilise des valeurs fictives et un QR factice non exploitable. Propose des états vide, partiel et cadeau disponible. Pour les grands seuils, utilise une barre compacte.
- Onglets carte web, Google Wallet et aperçu indicatif Apple Wallet. Explique en darija les limites du rendu. Aucun bouton d’ajout Apple actif. Aucun appel Wallet depuis l’aperçu.
- Distingue annuler les modifications, réinitialiser seulement le design après confirmation et enregistrer. Signale les modifications non sauvegardées. Préserve la saisie après erreur. Ne publie rien lors de la simple sélection d’un modèle.

## 2. Catalogue initial

Les valeurs suivantes sont des suggestions modifiables sur un brouillon. Chaque visite validée vaut un point selon le fonctionnement actuel. Les exemples indiquent le nombre de visites créditées nécessaires pour débloquer le cadeau. Ne crée aucune logique de dépense, de produit ou de cashback.

| Activité | Couleur | Icône | Seuil | Récompense suggérée |
|---|---|---|---:|---|
| Café | #673F2A | Tasse | 9 | قهوة فابور |
| Snack | #A83A12 | Burger | 7 | ساندويتش فابور |
| Restaurant | #802E43 | Couverts | 8 | ديسير فابور |
| Coiffeur | #203449 | Ciseaux | 5 | تحسينة فابور |
| Institut de beauté | #914065 | Fleur | 6 | مانيكير فابور |
| Lavage automobile | #075D83 | Voiture | 6 | غسلة فابور |
| Boulangerie et pâtisserie | #945522 | Croissant | 10 | كرواصة فابور |
| Boutique de vêtements | #40355E | Cintre | 5 | تخفيض ديال 10% |
| Parfumerie | #69345D | Flacon | 5 | عينة ديال العطر فابور |
| Commerce général | #0E3E2E | Cadeau | 10 | هدية من المحل |

Sur un brouillon déjà rempli, propose de conserver les conditions saisies ou d’appliquer celles du modèle. Préserve le nom et le logo importé. Sur une carte active, applique uniquement les éléments visuels autorisés. Explique pourquoi le seuil et le cadeau sont verrouillés.

## 3. Contrat serveur et sécurité

- Étends GET et PATCH /api/merchants/[merchantId]/program et la confirmation d’activation existante. Réserve les modifications à OWNER autorisé. Vérifie les restrictions actuelles même en accès direct. Un STAFF ne peut pas écrire. Refuse les accès entre commerces.
- Valide le titre, la couleur, les identifiants du catalogue, les fichiers et la propriété des ressources côté serveur. Conserve le seuil entier de 2 à 100 en brouillon. Vérifie que la version confirmée correspond toujours au brouillon enregistré. En cas de conflit entre onglets, proposer de recharger sans écraser silencieusement.
- Après activation, autorise titre, couleur, logo, secteur visuel et icône. Refuse toute modification du seuil ou de la récompense, même par requête forgée. Garde les identifiants de carte, soldes, QR, liens, sessions, programmes et historiques. Maintiens les anciens rendus en l’absence de nouvelles données.
- Accepte PNG, JPEG et WebP jusqu’à 2 Mo, avec contrôle du contenu réel et limite de pixels avant décodage. Réencode sans métadonnées, refuse SVG et URL arbitraires. Garde le logo lisible dans un cadre carré sans déformation. Restreins écriture et suppression au propriétaire autorisé. Explique que le logo publié est public. Utilise une URL HTTPS versionnée sans secret. Nettoie les fichiers orphelins sans casser les passes encore en cours de mise à jour.
- Réutilise un stockage disponible ou implémente une solution durable économique adaptée à Netlify, avec test local autonome. Documente les choix et variables. Aucun secret dans le navigateur. Ne souscris à aucun service payant.

## 4. Publication et Google Wallet

Applique le design sauvegardé aux vues web concernées, y compris inscription et carte privée. Préserve les affiches et la caisse. Pour Google, vérifie la classe déjà créée et mets à jour les champs compatibles sans réémission. Si aucune classe n’existe, utilise le dernier design à la première émission. Conserve la progression, le code manuel, le QR et les données propres à chaque client.

Une panne Google ne doit pas annuler la sauvegarde web. Distingue les états en attente, synchronisé et échec avec reprise. Une réponse tardive ne doit pas marquer une révision plus récente comme synchronisée. N’annonce aucun succès Google en mode désactivé. Ne développe pas l’intégration Apple, la démo publique, le PIN ou les lots suivants.

## 5. Recette obligatoire

| Scénario | Résultat attendu |
|---|---|
| Nouveau café, logo valide, changement de couleur, rechargement | Aperçu et carte enregistrée cohérents, seuil 9 et cadeau confirmés avant activation |
| Carte existante à 4/5, nouveau modèle, puis réinitialisation du design | Toujours 4/5, cadeau inchangé, même QR et même lien. Le prochain crédit débloque la récompense |
| Carte historique sans logo, seuil 100, titre mixte arabe et latin | Repli lisible, aucun débordement sur téléphone |
| STAFF, autre propriétaire, accès suspendu, mauvais fichier ou couleur invalide | Rejet côté serveur selon les droits et aucune modification partielle |
| Deux onglets, brouillon modifié avant confirmation | Conflit visible, aucune activation obsolète |
| Deux cartes sur une classe, remplacement puis retrait du logo, panne puis reprise Google | Dernier design sur les deux cartes, soldes indépendants, aucun doublon |
| Google désactivé, crédit et remise en caisse | Carte web fonctionnelle et aucun appel externe |

Ajoute des tests unitaires, d’intégration PostgreSQL et Wallet simulé. Exécute avec pnpm les scripts db:generate, lint, typecheck, test, test:local et build dans un environnement de test isolé. Vérifie les prérequis des scripts. Teste le rendu mobile et ordinateur et fournis des captures si possible. Distingue les tests simulés des essais sur appareil Wallet réel.

Livre le code, la migration additive et les droits SQL nécessaires, les tests, la documentation et la procédure de mise en service et de retour arrière. Résume les fichiers modifiés, les commandes exécutées, leurs résultats, les coûts éventuels et toute vérification restante.
