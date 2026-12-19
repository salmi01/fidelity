# Cliyan · Identité visuelle et site commercial

## Mission

Dans salmi01/fidelity, implémente cette évolution complète sur la branche de travail. Le propriétaire a validé la proposition 2, avec le store jaune à trois festons et l’étoile à quatre branches. Remplace la marque provisoire ديما, livre les ressources graphiques réutilisables, refais la page d’accueil pour les commerçants marocains et crée les pages confidentialité, conditions d’utilisation et contact. Fournis une réalisation fonctionnelle, testée et documentée. Ne t’arrête pas au plan.

Le ZIP est prévu pour être extrait à la racine. Les chemins sont relatifs à celle-ci.

- docs/brand/references/cliyan-board.png montre la composition validée, le motif et une application mobile indicative.
- docs/brand/references/cliyan-logo.png est la référence du logo horizontal sur fond clair. Elle fait foi pour sa silhouette et ses proportions. La planche fait foi pour la version sur fond foncé.
- Ces références sont des maquettes. Ne pas servir la planche comme page, réutiliser son faux QR en caisse, ni publier les images de travail dans public/. Si elles manquent, avancer sur les autres tâches et signaler la limite de fidélité graphique.

## 1. Comprendre et préserver l’existant

1. Lire AGENTS.md, la documentation locale pertinente dans node_modules/next/dist/docs/, README.md, docs/progress.md, CODEX_MVP_FIDELITE.md et package.json. Inspecter git status et les changements locaux. Respecter les instructions applicables et préserver les travaux en cours.
2. État de référence observé sur GitHub : lots 1 à 4, Next.js App Router, pnpm, TypeScript, Clerk, Prisma, interface ary RTL, Wallet désactivé. Vérifier la branche actuelle avant de coder. Préserver les lots plus récents si présents. Cette mission remplace les anciennes consignes de marque et d’accueil.
3. Examiner src/app/page.tsx, layout.tsx, globals.css et loyalty.css dans src/app, src/components/header.tsx, src/i18n/ary.ts, src/proxy.ts, les tests et les fichiers public. Réutiliser les composants et conventions adaptés. Conserver Noto Sans Arabic local si le rendu est bon. Éviter une nouvelle bibliothèque UI ou des scripts tiers pour cette refonte.
4. Ne pas modifier les rôles PostgreSQL, migrations, authentification, autorisations pilote, soldes, règles de récompense, sessions, QR, liens privés ou contrats d’API. Ne pas activer Wallet, lancer le lot 5, ajouter de paiement, déployer, pousser vers une branche distante, écrire dans Neon ou changer le DNS. N’exposer aucun secret. Travailler et tester hors production.

## 2. Système visuel à livrer

Nom latin exact **Cliyan**. Nom en arabe **كليان**. Domaine public **https://cliyan.com**. Signature exacte **كليان اليوم، كليان ديما**. Conserver ديما quand il signifie « toujours ». Faire une revue contextuelle des occurrences de ديما, Dima, dima, flower.svg et shop.svg. Aucun remplacement global. Garder les identifiants techniques existants, notamment dima_app, dima_local, noms de cookies, clés de stockage et historiques de migration. Documenter les exceptions.

| Couleur | Valeur de référence | Usage |
|---|---|---|
| Vert profond | #003F36 | Texte, titres, fond principal foncé |
| Safran | #FFCA38 | Store, point du i, action principale sur vert, progression |
| Menthe | #BDEBCB | Fonds secondaires et motif discret |
| Crème | #FFF8E9 | Surface principale et lettrage inversé |

- Créer des variables CSS sémantiques partagées. Texte vert sur safran, crème sur vert. Éviter le jaune en petit texte sur crème. Contraste WCAG AA, focus visible, boutons tactiles d’au moins 44 px, navigation clavier et réduction des animations. Garder les états erreur, succès et avertissement distincts avec texte et icône.
- Redessiner le logo en véritables tracés SVG propres. Le haut du store est horizontal, les flancs inclinés, les trois festons arrondis. Étoile centrale vert profond, point du i safran, lettrage épais et doux fidèle à l’image. Respecter les espaces entre lettres et la descente du y. Pas de police distante, texte SVG dépendant du système, bitmap encapsulé ou tracé automatique bruité. Comparer visuellement avec les deux références avant livraison.
- Livrer sous public/brand/ les SVG cliyan-logo.svg (lettres vertes), cliyan-logo-inverse.svg (lettres crème), cliyan-mark.svg (symbole seul), cliyan-mark-mono.svg et cliyan-pattern.svg (motif répétable du store). Exporter depuis les vecteurs un logo PNG transparent, un favicon SVG lisible à 16 et 32 px, une icône Apple 180 px, des icônes carrées 192 et 512 px et un visuel social 1200 × 630. Prévoir marges de sécurité et fond uni pour les icônes. Ne pas ajouter de service worker pour ces exports.
- Créer un composant de marque partagé avec variantes clair, foncé et compacte. Le nom latin garde sa direction LTR et l’icône reste à gauche du mot, même en RTL. Un seul nom accessible par lien. Mettre à jour en-tête, métadonnées, favicon, accueil, connexion, inscription, espace commerçant, invitations, cartes, affiches, états vides et erreurs selon les surfaces existantes. Conserver la priorité visuelle du nom, de la couleur et des récompenses du commerçant sur sa carte. Ne pas imposer le vert Cliyan aux cartes personnalisées. Ne pas réduire les marges des QR imprimés.
- Documenter dans docs/brand/README.md la palette, les fichiers, la police, les tailles minimales retenues et les exemples sur les deux fonds. Si un écart demeure avec la maquette, le préciser.

## 3. Accueil commercial sur /

Objectif : un commerçant comprend en quelques secondes ce que fera son client, voit sa propre carte et sait comment demander l’accès. Tout le contenu maîtrisé par Cliyan est en darija marocaine, en caractères arabes. Garder html lang="ary" dir="rtl". Centraliser les textes dans le catalogue existant ou des modules associés. Isoler correctement les éléments latins, codes et nombres avec bdi ou dir adapté. Les exemples ci-dessous donnent le ton. Faire une relecture de chaque phrase dans son contexte.

### Première vue

- En-tête léger sur fond vert avec logo inversé à droite, liens vers le fonctionnement et la FAQ, connexion « دخل لحسابك » vers /sign-in et action principale. Sur mobile, afficher d’abord la marque et les actions essentielles.
- Sur ordinateur, texte à droite et grande démo de carte à gauche. Sur mobile, titre, promesse, action et aperçu rapidement visible. Éviter les grands vides, carrousels, dégradés et blocs répétitifs. Réserver le motif menthe à un bord ou une transition. L’affiche commerciale doit rester sobre.
- H1 proposé : « خلّي الكليان ديالك يرجعو عندك »
- Texte : « وجد كارط الوفاء ديال محلك. الكليان كيجمعو النقط فتيليفونهم، وملي كيوصلو للعدد اللي ختاريتي، كياخدو الهدية. بلا ما يحمّلو حتى تطبيق. »
- Action safran « جرّب الكارط ديالك » vers #demo. Lien « كيفاش كتخدم؟ » vers #how. Conserver une vraie entrée /sign-up « حل حساب جديد ». Si la création de commerce exige encore une autorisation pilote, expliquer avant inscription « باش تزيد المحل ديالك، خاصنا نفعّلو ليك الولوج. » Ajouter un accès « طلب التفعيل » vers /contact. Ne pas promettre un accès immédiat ou gratuit sans offre validée.

### Démo locale et interactive

- Un seul aperçu réutilisé entre la première vue et #demo. Le visiteur entre un nom de commerce, exemple Café Atlas, puis voit instantanément la carte avec sa propre enseigne. Prévoir un nom arabe, mixte ou long, une longueur maximale raisonnable et le retour à l’exemple si le champ est vide.
- Démo de 7/10 avec trois ajouts possibles « زيد نقطة ». À 10/10 afficher « مبروك! وصلتي للهدية » et proposer « عاود جرّب » pour revenir à 7. Afficher « غير مثال للتجربة » en permanence. Expliquer que le seuil et la récompense sont configurables. Rendre le progrès accessible et annoncer le changement sans déplacer le focus.
- Construire en HTML/CSS, aucune donnée envoyée, aucun stockage persistant, aucune session, aucune requête métier. Utiliser un pictogramme QR décoratif clairement fictif. Ne jamais produire une vraie carte ou un lien Wallet depuis cette démo. Isoler l’interactivité dans un petit composant client.

### Suite de page

1. **كيفاش كتخدم؟** Montrer le parcours dans le bon sens. Le commerçant configure et affiche le QR d’inscription. Le client le scanne pour ouvrir sa carte web. À chaque visite, l’employé scanne le QR personnel et confirme l’action. Un scan seul ne crédite rien.
2. **شنو تقدر تدير؟** Montrer des bénéfices vérifiables avec exemples café, salon et snack. Personnalisation, choix de la récompense, équipe et suivi quotidien si confirmés. Utiliser des exemples fictifs signalés. Aucun faux avis, logo partenaire, prix, statistique, délai ou promesse de rentabilité.
3. **أسئلة كتعاود تطرح** FAQ accessible. Faut-il une application ou un compte client ? Comment garder et retrouver la carte ? Que faire si le lien est perdu ? Qui valide les points ? Comment rejoindre le pilote ? Répondre d’après les parcours réellement disponibles. Ne promettre ni récupération garantie ni protection par PIN si absente. Omettre Wallet, NFC, SMS et autres fonctions non opérationnelles des bénéfices et boutons.
4. Terminer par la signature, une action vers le bon parcours et un pied de page commun. Liens visibles et fonctionnels vers /privacy, /terms, /contact et l’accueil. Aucune copie de texte, de code ou de visuel de Tappy ou Fidelix.

## 4. Pages publiques accessibles sans Clerk

Créer trois pages avec rendu serveur, titre unique, H1, sommaire si long, retour et pied de page. Employer une darija claire et précise. Aucune fausse date, aucun texte de remplissage ni société fictive. Distinguer les faits vérifiés des informations à fournir. Un compte Google Wallet nommé Cliyan ne prouve pas l’existence d’une société de ce nom.

### /privacy — الخصوصية ديالك

Inspecter les formulaires, schéma, cookies, routes, journaux et prestataires utilisés. Distinguer le visiteur, le commerçant, l’employé et le porteur de carte sans compte. Décrire finalités, données et identifiants techniques, opérations et soldes, destinataires, stockage navigateur, conservation connue, hébergement et éventuels transferts, mesures de protection sans garantie absolue, droits, procédure de demande et contact. Éviter de promettre l’anonymat total. Expliquer la confidentialité du lien privé et les conséquences d’un blocage. Ne mentionner comme actifs que les services effectivement utilisés.

### /terms — شروط الاستعمال

Présenter service et rôle du commerçant, accès pilote, responsabilités de l’équipe, validation des visites, conditions et remise des cadeaux, fraude, protection des liens, disponibilité, suspension, fin de service et contact. Distinguer compte professionnel et carte client. S’en tenir au fonctionnement constaté. Ne pas inventer de conditions financières, clauses d’exonération, droit applicable ou juridiction. Lier les deux textes près de l’inscription et de l’obtention de la carte sans ajouter de case de consentement fictive ou modifier les flux.

### /contact — تواصل معانا

Afficher support@cliyan.com sous forme de lien mailto et d’adresse copiable en LTR. Prévoir des objets préremplis pour demande d’activation, assistance et confidentialité. Aucun envoi automatique, formulaire factice ou nouveau service payant. Préciser de ne jamais communiquer son code secret, QR personnel ou lien privé. Ne pas publier de numéro personnel. La réception effective des e-mails est à vérifier séparément par le propriétaire.

### Avant publication

Rédiger des pages utiles même si des renseignements manquent. Consigner dans docs/launch-checklist.md les informations à confirmer : identité et coordonnées légales de l’exploitant, responsabilités de traitement, prestataires et pays réels, durées, exercice des droits, formalités CNDP et éventuels transferts, validation juridique au regard du marché marocain, date d’entrée en vigueur, test de la boîte support et HTTPS. Consulter les recommandations officielles pertinentes sur https://www.cndp.ma/conformite-des-sites-web/ et signaler les limites. N’inventer aucun récépissé, autorisation ou mention de conformité. Tant que des validations essentielles manquent, marquer les textes concernés comme projets en darija, hors index et hors sitemap. Ne pas bloquer la compilation. Ne jamais présenter le site comme juridiquement validé.

## 5. Métadonnées et qualité

- Titres et descriptions en darija, nom Cliyan cohérent, aperçu Open Graph et Twitter, canonical absolue propre à chaque page publique avec https://cliyan.com comme cible publique. Préserver APP_ORIGIN pour l’exécution locale et les contrôles d’origine. Pas de canonical globale pointant toutes les routes sur /. Ne pas activer l’indexation des prévisualisations.
- Réviser robots et sitemap. Limiter le sitemap aux pages commerciales publiques finalisées. Exclure notamment sessions, interfaces privées, invitations, pages spécifiques aux commerces et cartes. Vérifier noindex sur pages sensibles. Ne pas confondre robots et contrôle d’accès. Aucun jeton dans les métadonnées, partages ou logs.
- Vérifier qu’aucune route publique ne provoque une redirection Clerk, une requête PostgreSQL métier ou un chargement des secrets Wallet. Préserver le comportement de src/proxy.ts. Aucun traceur marketing ou cookie publicitaire ajouté.
- Conserver une page rapide, stable, utilisable au clavier. Optimiser les assets et réserver leurs dimensions. Vérifier l’absence de débordement en RTL et le comportement sans JavaScript des liens et textes essentiels.

## 6. Recette et livrables

- Ajouter des tests adaptés aux conventions existantes pour les quatre routes publiques, en-tête et pied, liens d’accès, démo 7 → 10 → 7, nom mixte, absence de mutation serveur, RTL, métadonnées et absence de l’ancienne marque dans les zones de marque. Préserver les assertions métier. Tester aussi les routes privées et l’affiche avec des données fictives isolées.
- Utiliser les scripts du dépôt. Exécuter pnpm lint, pnpm typecheck, pnpm test, pnpm build puis pnpm test:local si l’environnement le permet. Ne pas démarrer deux builds simultanés. Inspecter predev avant pnpm dev pour éviter d’agir sur une base existante. Aucun reset, seed ou migration sur une base réelle.
- Contrôler les captures Playwright à 320, 390, 768 et 1440 px. Vérifier haut de page, affichage 10/10, focus clavier, contraste, textes longs, absence de coupure des lettres arabes, lisibilité du symbole à petite taille et impression. Corriger les défauts observés. Conserver les captures de revue dans .qa/ sans données personnelles.
- Actualiser README.md et docs/progress.md sans effacer l’historique. Livrer un bilan concis des fichiers, routes, assets, tests et captures, avec les vérifications non exécutées et les décisions exactes qui restent au propriétaire. Ne pas déclarer une validation en conditions réelles si elle a été simulée.

La mission est terminée lorsque l’identité est cohérente sur les surfaces existantes, que la démo fonctionne sans inscription, que les quatre pages sont consultables et que les régressions éventuelles et prérequis de publication sont explicitement documentés.
