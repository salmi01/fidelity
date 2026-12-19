# Goal Codex — Cliyan, identité V2 et lisibilité

Implémente cette retouche visuelle sur la branche de travail de salmi01/fidelity. Lis AGENTS.md et inspecte les composants, styles et assets locaux actuels. Préserve les changements en cours. Cette V2 remplace les anciennes directives graphiques du goal initial. Garde la darija, le RTL, les textes, les parcours et les fonctionnalités existantes.

## 1. Logo et couleurs

- Utilise les deux fichiers fournis dans `docs/brand/references/` ou joints à la tâche. `LOGO CLIYAN GREEN - WBG.webp` sur fond clair et `LOGO CLIYAN CREEM - WBG.webp` sur fond vert. Vérifie leur transparence. Copie les variantes finales sous des noms simples dans `public/brand/`. Conserve les proportions, le lettrage et l’étoile jaune au-dessus du i. Supprime l’ancien store des visuels Cliyan. Si les sources manquent, signale-le et poursuis les autres changements sans inventer un logo.
- Utilise un composant partagé. Contrôle en-têtes, démo téléphone, authentification, dashboard, cartes, affiches, pages publiques et aperçu social. Pour le favicon, reprends l’étoile jaune sur carré vert arrondi. Vérifie le rendu à 16 et 32 px. Préserve les couleurs personnalisées des commerçants et les marges des QR.
- Centralise les couleurs dans les variables CSS existantes. Vert forêt `#0E3E2E`, jaune `#F7BA01`, crème `#FCFBF6`, cartes `#FFFFFF`, survol vert `#092B20`, menthe `#E8F5EE`, jaune pâle `#FFF5D6`, bordures décoratives `#DFE7E2`, texte secondaire sur clair `#536B61`. Utilise du vert sur les boutons jaunes et du crème sur vert. Garde des contours de champs et de focus bien visibles.

## 2. Accueil — priorité au paragraphe sous le H1

Le texte « وجّد كارط الوفاء ديال محلك… » paraît trop gras et les lignes trop éloignées. Conserve le H1, son soulignement et sa police. Cible uniquement le descriptif du hero pour cette première retouche.

- Essaie **Tajawal Regular 400**, hébergée localement via Fontsource, avec la police arabe actuelle en repli. Compare à 500 sur mobile si le trait paraît trop fin. Charge uniquement la graisse retenue. Aucun appel externe à Google Fonts.
- Point de départ CSS : `font-size: clamp(1.125rem, 1rem + 0.35vw, 1.375rem)`, `line-height: 1.65`, `max-inline-size: 32em`, `letter-spacing: normal`, `text-align: start`, `text-wrap: pretty`. Crème à pleine opacité. Ajuste après capture. Vise trois lignes équilibrées sur grand écran et un retour naturel sur mobile. Aucun saut forcé, aucune justification ni coupure des signes arabes.
- Conserve la démo interactive et ses actions. Allège les ornements autour du téléphone. Remplace les traits décoratifs superflus par une seule petite étoile si utile.

## 3. Dashboard commerçant

Réduis le vide au-dessus des statistiques. Place le badge « خدامة » près du nom du commerce, garde le scan comme action principale visible sur mobile et conserve le filtre de date. Remplace les grands aplats pastel des statistiques par des cartes blanches à bordure fine avec des icônes sur fond menthe ou jaune pâle. Préserve les états et libellés accessibles.

## 4. Recette

Compare avant et après sur 360, 390 et 1440 px dans Playwright avec données fictives. Vérifie le paragraphe, sa police réellement chargée, les logos sur les deux fonds, les noms mixtes, les contrastes, le focus clavier et la démo de 7 à 10 points. Conserve les captures dans `.qa/`. Lance les scripts pnpm lint, typecheck, test et build du dépôt. Corrige les régressions et résume les résultats, les limites et les chemins des captures. Aucun changement métier, base de données, Wallet ou déploiement.
