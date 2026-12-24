# Apple Wallet sur cliyan.com

Cette procédure prépare la publication. Le certificat Apple a servi à signer une démo locale. La validation iOS et APNs reste à faire. Le mode local sans synchronisation exige NODE_ENV=development, localhost et PostgreSQL local. Il reste désactivé sur le domaine public.

## 1. Vérifier et pousser la branche

Depuis la racine avec Node 22, pnpm 10 et OpenSSL 3, vérifier les fichiers indexés. Si pnpm manque dans PowerShell, ajouter les outils du dépôt pour cette session avec `$env:Path="$PWD\.tools\node_modules\node\bin;$PWD\.tools\node_modules\.bin;$env:Path"`.

```sh
git status -sb
git diff --cached --stat
git diff --cached --check
pnpm apple:check
git commit -m "Apple Wallet : valider les passes locaux et préparer la recette sur cliyan.com"
git push origin feature/lot-05-apple-wallet
```

Ouvrir la [comparaison vers master](https://github.com/salmi01/fidelity/compare/master...feature/lot-05-apple-wallet). Vérifier la branche de production effective dans Netlify avant de pousser. Si master déclenche une publication automatique, attendre la fin des étapes 2 et 3 avant la fusion. Ne pas fournir les secrets de production aux Deploy Previews.

## 2. Préparer la base avant la bascule

Le poste de développement cible dima_local. **Ne pas utiliser ses fichiers .env, .env.local ou .env.migration pour migrer la production.** Dans un environnement de migration distinct et autorisé, avec le code de la branche, sauvegarder la base et tester la restauration. Identifier le projet, la branche et le nom de base dans la console. Utiliser le propriétaire des tables sur le point de connexion direct, avec DIRECT_URL et psql ciblant strictement la même base. Le runtime conserve dima_app et dima_platform.

Exécuter chaque ligne séparément. Arrêter au premier échec. Le premier statut peut indiquer des migrations en attente. Examiner la liste, spécialement si des lots antérieurs au 03 manquent. Comparer les effectifs et les soldes avant et après selon le [guide détaillé](apple-wallet.md).

```sh
psql -c "SELECT current_database(), current_user"
pnpm exec prisma migrate status
pnpm db:migrate
psql -v ON_ERROR_STOP=1 -f prisma/grants.sql
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-04.sql
psql -v ON_ERROR_STOP=1 -f prisma/verify-lot-05.sql
pnpm exec prisma migrate status
```

Attendre la confirmation de la migration 20261223000300_apple, des permissions et du statut à jour. Aucun reset. Ne pas intégrer ces commandes au build Netlify.

## 3. Configurer le contexte Production dans Netlify

Dans le projet qui sert cliyan.com, ouvrir **Project configuration → Environment variables**. Conserver les paramètres de base de données, Clerk, QR, limitation et Google existants. Ne jamais importer le fichier .env complet. Vérifier la commande de build `pnpm build`, Node 22 et la détection de Next.js. Ne pas définir ISOLATED_BUILD.

| Portée | Réglage |
|---|---|
| Builds et Functions | APP_ORIGIN=https://cliyan.com sans barre finale. Vérifier que le domaine ne redirige pas vers www |
| Builds et Functions | APPLE_WALLET_ENABLED=false, APPLE_WALLET_DEMO_ENABLED=false, APPLE_WALLET_MAINTENANCE=false pour la première publication |
| Functions uniquement | APPLE_TEAM_ID, APPLE_PASS_TYPE_ID, APPLE_CERT_DER, APPLE_WWDR_DER, APPLE_KEY_DER, APPLE_KEY_PASSWORD. Reprendre les valeurs vérifiées depuis le coffre, protéger les secrets et vérifier leur présence pour Next et wallet-sync |
| Functions uniquement | APPLE_TOKEN_KEY distinct de la clé locale, aléatoire, stable et sauvegardé. Avant la toute première émission, générer 32 octets hexadécimaux minuscules dans le coffre. Conserver la valeur existante si des passes ont déjà été émis |
| Builds et Functions | Pour un essai court, APPLE_WALLET_DEMO_DAY=10 et APPLE_WALLET_DEMO_IP_HOUR=3. Conserver les autres limites du guide |

Vérifier les [limites et portées des fonctions Netlify](https://docs.netlify.com/build/functions/environment-variables/), particulièrement le plafond cumulé en mode de compatibilité Lambda. Éviter la collecte des chemins PassKit, cookies, jetons, réponses et codes de caisse dans les journaux. Confirmer le routage HTTPS sans redirection ni écran Clerk pour /api/apple/v1/* et le trafic HTTP/2 sortant vers api.push.apple.com:443.

## 4. Publier et tester sans iPhone

1. Fusionner la PR après les contrôles. Vérifier le SHA publié sur Netlify et conserver la référence du précédent déploiement fonctionnel. Avec Apple coupé, vérifier la carte web, la caisse et la démo. GET https://cliyan.com/api/demo/apple doit répondre 200 avec available=false. Un 404 indique que le nouveau code ou le routage manque.
2. **Les deux drapeaux à true ouvrent aussi les émissions des vraies cartes à tous les clients éligibles.** Il n’existe pas de mode public réservé à la seule démo. Si cette ouverture est prématurée, garder les drapeaux à false et utiliser un site de recette isolé. Sinon activer les deux drapeaux, reconstruire et publier. Vérifier available=true et le badge sur https://cliyan.com/#demo.
3. Sur le PC de confiance, utiliser la même identité de signature que Netlify dans le .env local. Exécuter `pnpm apple:check --live` pour le contrôle volontaire sur le domaine. La commande sans argument reste entièrement locale. Ne pas envoyer la clé privée ou APPLE_TOKEN_KEY au site. Le contrôle compare le certificat et utilise uniquement le jeton fourni par le pass distant.
4. Le contrôle distant crée une session fictive, consomme une réservation et des actions, vérifie la signature CMS, les images, le domaine, le refus sans jeton, les soldes 7 → 8 → 9 → 0 → 7 et la clôture. Il ne crée aucune carte client, n’inscrit aucun appareil et ne contacte pas APNs. En cas d’interruption, la démo expire après 24 h. Surveiller les réponses HTTP et la fonction horaire. Un succès ne valide pas la livraison iOS.
5. Dès qu’un iPhone est disponible, ouvrir le domaine dans Safari et suivre la [recette physique](apple-wallet.md#6-recette-sur-iphone-physique-encore-à-réaliser). Ajouter une nouvelle carte depuis le domaine. Une copie émise sur localhost ne reçoit aucune mise à jour.

## 5. Arrêter ou revenir en arrière

Pour fermer les nouvelles émissions tout en maintenant les passes déjà distribués, définir APPLE_WALLET_MAINTENANCE=true et les deux drapeaux d’émission à false, reconstruire puis vérifier le service. Conserver clés, identifiants, origine et schéma apple. Un retour à une version sans routes Apple interromprait les mises à jour. Si aucun pass n’a été distribué, on peut revenir au déploiement précédent en conservant les migrations additives.
