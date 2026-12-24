# Avant d’ouvrir Cliyan au public

État de travail local. Les pages en darija affichent la marque Cliyan, le public visé au Maroc et support@cliyan.com. Garder les coordonnées personnelles hors du site et vérifier les obligations de publication. Le nom de marque et le compte émetteur Google ne permettent pas d’identifier juridiquement l’exploitant. Cette liste ne vaut ni avis juridique ni attestation de conformité.

## Exploitant et données

- [ ] Confirmer le titulaire du service, son identité légale complète, son adresse, ses coordonnées professionnelles et les mentions obligatoires. Définir une date d’entrée en vigueur après validation.
- [ ] Préciser pour chaque traitement qui décide des finalités et des moyens, entre l’exploitant et le commerce. Documenter destinataires, bases de traitement, champs obligatoires, conséquences d’un refus, information et consentement à la collecte selon le cas. Vérifier en particulier les écrans d’inscription et d’obtention de carte. Les liens actuels ne constituent pas une preuve de consentement.
- [ ] Inventorier l’hébergeur réel, la base, les sauvegardes, Clerk, la messagerie, les journaux et les éventuels sous-traitants. Documenter pays, accès distants, garanties contractuelles, sécurité et suppression. Refaire l’analyse avant toute activation Wallet.
- [ ] Fixer et mettre en œuvre les durées par catégorie, y compris comptes, invitations, cartes, historiques, traces techniques, messages et sauvegardes. Distinguer l’expiration des accès (90 jours pour la session carte, 24 h pour la validité d’une invitation) de la suppression des données.
- [ ] Prévoir un canal testé, un responsable et des délais pour accès, rectification et opposition. Prévoir une vérification proportionnée de l’identité sans demander de lien privé, code secret ni QR personnel. Définir les modalités de sortie du pilote, les suspensions et le sort des soldes.
- [ ] Faire examiner par un spécialiste marocain la loi 09-08 et les [recommandations de la CNDP sur les sites web](https://www.cndp.ma/conformite-des-sites-web/). Déterminer et accomplir la notification préalable appropriée, déclaration ou autorisation. Vérifier les transferts vers l’étranger, notamment hébergement et accès, et les démarches à réaliser après approbation du traitement de base. Ne publier de référence de récépissé ou d’autorisation qu’après vérification.
- [ ] Recenser les cookies et stockages effectifs, y compris ceux de l’authentification. Vérifier information, consentement préalable et possibilité d’opposition selon leur usage. Tester le refus et le retrait lorsque nécessaires. Faire relire les textes et les parcours en darija, y compris les responsabilités et la remise des cadeaux.

## Domaine et mise en service

- [ ] Vérifier la disponibilité et les droits sur le nom avant réservation de cliyan.com. Sécuriser le compte du titulaire, le renouvellement et l’accès DNS. Aucun achat ni réglage DNS effectué ici.
- [x] Adresse support@cliyan.com opérationnelle, confirmée par le propriétaire.
- [ ] Après publication, vérifier les quatre sujets de /contact dans un client mail, les réponses et les indésirables. Aucun envoi automatique.
- [ ] Après décision explicite de mise en service, contrôler HTTPS, redirections, origine exacte, restrictions Clerk et cookies Secure sur le vrai domaine. Ne pas utiliser de secrets ou de données de production en prévisualisation.
- [ ] Vérifier les métadonnées générées au build. Seul / peut être indexé, avec NODE_ENV et CONTEXT à production et APP_ORIGIN égal à https://cliyan.com. Le contexte est celui de Netlify. Hors de cette combinaison le sitemap est vide et robots interdit l’exploration. Après validation des pages publiques, revoir explicitement src/site-metadata.ts et src/app/sitemap.ts ensemble. Les API, invitations, cartes et interfaces privées ne doivent jamais entrer au sitemap. Les règles robots ne protègent pas les accès.
- [ ] Refaire la recette sur téléphones et imprimante réels, y compris scan, conservation et récupération du lien. Tester séparément les vrais fournisseurs dans un environnement de test autorisé. Le pilote et la publication Google Wallet restent des décisions distinctes.
