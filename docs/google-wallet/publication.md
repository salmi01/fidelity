# Cliyan · demande d’accès public Google Wallet

L’émetteur de la capture est **3388000000023269786**. Le profil professionnel y est coché. Le bouton **Request** concerne l’accès public de l’émetteur entier. L’approbation peut rendre toutes les classes actives publiques, y compris celles de tests passés. Ce dossier ne modifie ni la console ni les drapeaux Netlify.

## 1. Vérifications avant Request

1. Publier les modifications du site et contrôler en navigation privée les liens ci-dessous. La page de contact doit proposer quatre sujets et ne plus annoncer une boîte en test. Le logo doit répondre en PNG sans redirection ni cookie. Éviter le favicon 512 px comme logo de programme. Le [guide de marque Google](https://developers.google.com/wallet/retail/loyalty-cards/resources/brand-guidelines) indique un minimum de 660 × 660 px. Le nouvel export Cliyan mesure 1 200 × 1 200 px.
2. Vérifier l’identité du profil professionnel et l’adresse de réponse. Les pages publiques utilisent la marque Cliyan et support@cliyan.com. Leur validation juridique reste ouverte. Faire confirmer le nom et l’adresse de l’exploitant, la date d’effet, les durées de conservation et les responsabilités avant de les présenter comme définitives. Voir la [liste de lancement](../launch-checklist.md). La confirmation de la boîte de support ne règle pas ces points.
3. Dans [Google Pay & Wallet Console](https://pay.google.com/business/console), ouvrir Google Wallet API → Manage et sélectionner le bon émetteur. Recenser les classes existantes, les noms, les logos, les liens, les commerçants autorisés et les classes de test. Ne pas créer un doublon si la classe existe. Ne pas diffuser de lien de sauvegarde réel, de JWT, de clé, de QR client ou de lien de récupération dans le dossier.
4. Utiliser **Validate** pour les contrôles proposés dans la console. Si une classe réelle existe déjà, privilégier un exemple représentatif et autorisé. La [procédure de Google](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/request-publishing-access) précise que les captures ne sont plus obligatoires pour demander l’accès. La console peut demander des informations complémentaires. Inutile d’attendre un iPhone.

| Champ | Valeur |
|---|---|
| Nom du produit | Cliyan |
| Émetteur | 3388000000023269786 |
| Pays et langue | Maroc, darija en écriture arabe |
| Type de pass | Loyalty card |
| Intégration | Web · Google Wallet REST API · Add to Google Wallet |
| Site | https://cliyan.com/ |
| Démonstration web sans compte | https://cliyan.com/#demo |
| Assistance | support@cliyan.com · https://cliyan.com/contact |
| Confidentialité | https://cliyan.com/privacy |
| Conditions | https://cliyan.com/terms |
| Logo du programme de démo | https://cliyan.com/brand/google-wallet.png |
| Illustration 7/9 | https://cliyan.com/brand/progress/78.png |

## 2. Texte proposé pour Google

Si le formulaire ou un échange avec le support demande une description, utiliser ce texte en anglais.

> Cliyan is a web-based loyalty platform for local businesses in Morocco. Customers scan a participating merchant’s enrollment QR code and receive a digital loyalty card without creating a Cliyan account. They can choose to save the card to Google Wallet from their private card page. The card shows the merchant’s branding, points balance, reward rules and a QR code for identification at checkout. Authorized staff confirm visits and reward redemptions. Cliyan checks eligibility on the server and sends balance and status updates to Google Wallet. The web card remains available independently. These passes are not payment instruments and do not store monetary value.
>
> You can try the web simulator at https://cliyan.com/#demo without signing in. Choose the café example and simulate two visits, a reward redemption and a restart. This example has no redeemable value. For help or a guided test of the restricted Wallet flow, contact support@cliyan.com.

## 3. LoyaltyClass et LoyaltyObject

**Programme réel.** Le serveur crée une [LoyaltyClass](https://developers.google.com/wallet/reference/rest/v1/loyaltyclass) par programme sous `3388000000023269786.dima_program_<programId>` et un [LoyaltyObject](https://developers.google.com/wallet/reference/rest/v1/loyaltyobject) par carte sous `3388000000023269786.dima_card_<cardId>`. Le QR signé et le code manuel viennent de la carte. Ne pas les créer à la main. Vérifier les classes des programmes existants avant de demander la publication.

**Démonstration.** [LoyaltyClass.json](LoyaltyClass.json) est un corps de requête REST en DRAFT. Il décrit la classe dédiée, indépendante des commerçants. Si elle est absente et que la démo Wallet est souhaitée, reprendre ces champs dans la console ou utiliser le corps REST avec un compte de service autorisé. L’identifiant complet est `3388000000023269786.cliyan_demo_v1`. Si la console préremplit déjà le préfixe numérique, saisir seulement `cliyan_demo_v1`. Respecter exactement le nom **Cliyan · Démo**. Vérifier la couleur, le logo et les liens après publication du site.

La classe DRAFT ne peut pas recevoir d’objet. Une fois la classe prête, son passage en UNDER_REVIEW est une décision distincte, irréversible vers DRAFT. Attendre APPROVED pour la démo. Le code vérifie ce nom et cet état en lecture seule. Aucune obligation de créer une classe supplémentaire pour cliquer sur Request si la console permet déjà la demande.

**Générer un échantillon hors ligne** avec Node 22 et les dépendances de développement installées.

```sh
pnpm google:prepare
```

Cette commande ne lit aucune clé Google et remplace le transport HTTP par une simulation. Elle compare [le modèle d’objet](LoyaltyObject.template.json) au JSON émis par le code de Cliyan, puis écrit dans `.qa/google-wallet/` les deux fichiers JSON. L’identifiant est renouvelé et l’échéance fixée à 24 heures. Ne pas téléverser le modèle avec ses marqueurs. Le fichier généré illustre un objet autonome sans QR. Pour tester les changements de solde, passer par le site afin de créer la session correspondante.

## 4. Essai Android et soumission

- Vérifier [l’accès du compte de service](https://developers.google.com/wallet/retail/loyalty-cards/getting-started/auth/rest) à l’émetteur et l’activation de l’API. Conserver les secrets côté serveur. Ne pas copier la clé dans Git ni dans le formulaire. Vérifier APP_ORIGIN=https://cliyan.com, GOOGLE_WALLET_ISSUER_ID et, après publication du PNG, GOOGLE_WALLET_LOGO_URL=https://cliyan.com/brand/google-wallet.png.
- En mode test, utiliser un compte Google autorisé. Si le parcours Wallet n’est pas disponible publiquement, le tester dans un contexte fermé selon [la recette Android](../demo-interactive.md). Sur une carte fictive de commerce, contrôler le logo, l’ajout, le scan, le crédit, la remise et la correction. Dans la démo, vérifier 7 → 8 → 9 → 0 → 7 et l’absence de QR. Éviter d’activer une démo publique avant validation.
- Une fois les classes et liens vérifiés, choisir **Manage → Request a publishing access → Request**. Renseigner les champs réellement demandés, relire puis soumettre. Le statut de l’émetteur et celui des classes sont distincts. Vérifier le message de Google et la console avant toute ouverture générale. L’accès public n’active pas les drapeaux Netlify.
