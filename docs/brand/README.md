# Cliyan · كليان

Signature à garder telle quelle en RTL **كليان اليوم، كليان ديما**. Ici, ديما veut dire « toujours ».

## Utilisation

Les [maquettes de référence](references/) restent dans la documentation. Le code source des courbes de Bézier et des exports est dans [scripts/brand.mjs](../../scripts/brand.mjs). Depuis la racine avec les dépendances installées, `node scripts/brand.mjs` régénère [public/brand](../../public/brand/) avec Sharp fourni par Next. Les couleurs sont des aplats sRGB. Les contours ont été redessinés à la main, de légères différences de courbure et de lissage subsistent par rapport au PNG. Les variations de lumière de la planche photographique ne font pas partie du logo.

| Rôle | Valeur | Emploi |
| --- | --- | --- |
| Vert profond, `--ink` | `#003F36` | Titres, texte, fonds foncés et étoile |
| Safran, `--action` | `#FFCA38` | Store, point du i, action sur vert et jauge de la démo |
| Menthe, `--mint` | `#BDEBCB` | Surfaces secondaires et fond de frise |
| Crème, `--paper` | `#FFF8E9` | Fond principal et lettres inversées |

Noto Sans Arabic Variable est chargée localement via Fontsource. Pas de police dans les SVG. Conserver la lecture LTR du bloc latin et la position du symbole à gauche. Garder autour du logo au moins le diamètre du point du i. Ne pas recolorer le fond des cartes des commerces.

| Exemple JSX | Fichier | Minimum à l’écran |
| --- | --- | --- |
| Sur crème, `<Brand />` | cliyan-logo.svg | 94 px de large, viser 112 px ou plus |
| Sur vert, `<Brand variant="dark" />` | cliyan-logo-inverse.svg | 94 px de large |
| Sur vert ou crème, `<Brand variant="compact" />` | cliyan-mark.svg | 32 px de large |
| Sur safran | cliyan-mark-mono.svg, étoile évidée | 32 px de large |
| Transition sur menthe | cliyan-pattern.svg | Tuile de 70 × 44 px, répétable |

Le composant [Brand](../../src/components/brand.tsx) porte le nom alternatif Cliyan. Le lien englobant donne un seul nom accessible avec la destination. Sur les affiches, la signature graphique reste sous le contenu du commerce et à distance de la zone blanche du QR.

- `cliyan-logo.png` est transparent, 2033 × 484. `social.png` est le visuel 1200 × 630.
- `favicon.svg` est simplifié et cadré pour 16 et 32 px. `apple-touch-icon.png` mesure 180 px, `icon-192.png` et `icon-512.png` ont un fond uni et des marges pour le recadrage.
- Le pictogramme de la démo est décoratif. Les QR fonctionnels restent produits uniquement par les parcours métier. Aucun service worker ajouté.

## Compatibilité

Le nom de paquet historique, les rôles et bases PostgreSQL (`dima_app`, `dima_local`, etc.), `dima.actor`, le cache serveur, les migrations, le préfixe signé `dima.1.`, les cookies `__Secure-dima-`, les clés navigateur, verrous inter-onglets et identifiants d’objets Wallet existants restent inchangés. Cela préserve les accès, liens, sessions et identifiants des lots précédents. Les exemples techniques, données fictives et bilans passés gardent leur contexte. Les anciens dessins flower.svg et shop.svg sont conservés dans [archive](archive/) hors du répertoire public.
