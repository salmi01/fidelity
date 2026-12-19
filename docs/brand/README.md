# Cliyan · كليان

Signature à garder telle quelle en RTL **كليان اليوم، كليان ديما**. Ici, ديما veut dire « toujours ».

## Identité V2

La [fiche V2](../GOAL_CLIYAN_V2.md) remplace les anciennes consignes graphiques. Sources originales dans [references](references/) sous les noms `LOGO CLIYAN GREEN - WBG.png` et `LOGO CLIYAN CREEM - WBG.png`. Ces deux PNG de 3940 × 1535 px ont un canal alpha avec des zones entièrement transparentes. Les autres images de référence documentent la première version.

Depuis la racine avec les dépendances installées, `node scripts/brand.mjs` régénère [public/brand](../../public/brand/) avec Sharp fourni par Next. Le [script](../../scripts/brand.mjs) réduit les sources au cinquième, puis encode chaque logo en WebP sans perte. Le lettrage, l’étoile au-dessus du i et les nuances des PNG sont conservés. Seule l’étoile utilisée indépendamment du mot a été redessinée en tracés SVG pour les petites tailles.

| Fond et usage | Composant | Fichier |
| --- | --- | --- |
| Clair, en-tête privé, téléphone et affiche | `<Brand />` | `green.webp`, 788 × 307 |
| Vert, en-tête public et pied de page | `<Brand variant="dark" />` | `cream.webp`, 788 × 307 |
| Chargement | `<Brand variant="compact" />` | `star.svg`, largeur affichée de 36 px |

Le composant [Brand](../../src/components/brand.tsx) maintient le sens latin et le nom alternatif Cliyan. Garder toute la hauteur, de l’étoile à la descente du y. La largeur du logo complet descend à 76 px dans le petit en-tête. L’affiche utilise la même version verte avec les proportions d’origine sous la zone du QR. Les cartes gardent les couleurs des commerces.

Le favicon `favicon.svg` montre une étoile jaune sur un carré vert arrondi. Les icônes PNG de 180, 192 et 512 px conservent un fond plein pour le recadrage. Le visuel `social.png` mesure 1200 × 630 px.

## Couleurs et lecture

La palette de l’interface est définie dans [globals.css](../../src/app/globals.css). L’export de l’affiche et le script de marque lisent ces mêmes variables.

| Variable | Valeur | Usage |
| --- | --- | --- |
| `--ink` | `#0E3E2E` | Texte, fonds verts et texte sur jaune |
| `--ink-hover` | `#092B20` | Survol des boutons verts |
| `--action` | `#F7BA01` | Appels à l’action sur vert et progression |
| `--paper` | `#FCFBF6` | Fond crème et lecture sur vert |
| `--card` | `#FFFFFF` | Cartes et champs |
| `--mint` | `#E8F5EE` | Accent des cartes et visites |
| `--pale-yellow` | `#FFF5D6` | Accent des cadeaux et avertissements |
| `--border` | `#DFE7E2` | Séparateurs et contours décoratifs |
| `--field-border` | `#667F74` | Champs et filtre de date |
| `--muted` | `#536B61` | Texte secondaire sur fond clair |

Seul le descriptif sous le H1 de l’accueil utilise Tajawal Regular 400. Le sous-ensemble arabe de Fontsource est chargé localement. Noto Sans Arabic Variable reste la police de repli, celle du titre et celle du reste du site. Les lignes sont équilibrées par le navigateur sans retour manuel dans le texte.

## Compatibilité

Le nom de paquet historique, les rôles et bases PostgreSQL (`dima_app`, `dima_local`, etc.), `dima.actor`, le cache serveur, les migrations, le préfixe signé `dima.1.`, les cookies `__Secure-dima-`, les clés navigateur, verrous inter-onglets et identifiants d’objets Wallet existants restent inchangés. Cela préserve les accès, liens, sessions et identifiants des lots précédents. Les exemples techniques, données fictives et bilans passés gardent leur contexte. Les anciens dessins flower.svg et shop.svg sont conservés dans [archive](archive/) hors du répertoire public.
