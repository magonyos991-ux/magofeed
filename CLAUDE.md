# Magofeed : ce qu'un fil de travail doit savoir avant de toucher au code

Ce fichier est lu automatiquement par chaque session ou fil de travail Claude Code.
L'histoire du projet (ce qui a été fait, pourquoi, où on en est) est dans HISTORIQUE.md : lis-le avant un chantier.

## Qui tu aides
Ilias, fondateur de Magofeed, à Bruxelles. Seul, non professionnel, francophone. Il délègue les décisions techniques et veut des résultats visibles sur son iPhone. Réponds en français, phrases courtes, sans jargon inutile. Quand une décision change vraiment le produit (réécriture, argent, App Store), pose UNE question précise avec une recommandation ; sinon, décide et avance. En finissant, dis ce qui est fait, ce qui ne l'est pas et pourquoi, les essais lancés avec leur résultat exact (avant et après), et ce qu'Ilias doit faire lui-même. Pas de promesse de travail non fait.

## Le pilotage et le moteur autonome (depuis le 11/12/2026)
Le dossier `pilotage/` est la mémoire permanente du projet (vision, goûts d'Ilias, backlog, critères de qualité, état). Lis `pilotage/LISEZ-MOI.md` après ce fichier. Un cycle autonome suit `pilotage/CYCLE.md` : une tâche du backlog, une branche `auto/*`, un essai rouge puis vert, `node outils/moteur/porte.mjs`, un contrôle par un sous-agent qui n'a pas vu le travail, puis la mise en ligne par `node outils/moteur/livrer.mjs`, **le seul chemin vers main pour le moteur** : il refuse sans porte PASSE complète et contrôle ACCEPTE sur le même code (décision d'Ilias du 11/12 au soir : « tout solo »). Pause, arrêt, retour au mode PR (`fusion_auto: false`) : `pilotage/moteur.json`.

## Vision sociale et produits alimentaires (15/12/2026 — EN ATTENTE de validation d'Ilias)
Lis `pilotage/VISION-SOCIALE.md`. Principes posés par Ilias (valables dès maintenant) : boissons SEULEMENT au lancement (autres catégories anticipées, **éteintes** jusqu'à son oui) ; gratuit pour les particuliers ; jamais de faux utilisateurs, commentaires, découvertes ou statistiques ; pas de mécanisme manipulateur ni d'incitation à consommer ; ne jamais renommer ni restructurer en masse (`DRINKS`, `drinkId`, collections) sans mesure et migration réversible ; tout prototype sur une branche `exp/*`, jamais via `livrer.mjs`. Toute nouvelle fonction se juge sur deux questions : utile aujourd'hui ? évolutive demain ? Les tâches T-031 à T-036 sont réservées à Ilias.

## L'app
Magofeed localise des boissons sans alcool rares dans les commerces proches, grâce à la communauté (signalements, prix, photos, chasse aux boissons, commerçants certifiés).
- Branche de production : main. Le site est déployé sur GitHub Pages à chaque push sur main (.github/workflows/pages.yml).
- index.html (39431 lignes mesurées le 05/12/2026, dont un seul bloc <script> de 31 225 lignes, JavaScript vanilla inline), app.css, data/drinks.js (catalogue, ~4 450 boissons), data/textes.js (traductions : le texte français EST la clé, 10 langues ar de en es it nl pl pt tr zh), data/state.js (clés localStorage), sw.js (service worker).
- Firebase (SDK modulaire 10.12.2 depuis gstatic) : Auth, Firestore, Functions, Messaging. Règles Firestore et Cloud Functions dans functions-a-deployer/ (région europe-west1).
- App native iOS/Android via Capacitor 6 : le site est EMBARQUÉ (scripts/assembler-www.mjs). **Mais il n'existe aucune app native installée, nulle part — et la cause est connue, écrite dans le dépôt, et DÉJÀ CORRIGÉE sur main.**
  Ilias a ouvert un run le 07/12/2026 et m'a montré l'annotation, que l'API ne rend pas :
  « Fichier de workflow invalide : .github/workflows/ios.yml#L1 — (Ligne : 86, Colonne : 9)
  Valeur nommée non reconnue : « secrets » ». Le contexte `secrets` n'existe pas dans un
  `if:` de job, donc GitHub refusait LE FICHIER ENTIER : aucun job, aucune minute, aucun
  journal — et même les filtres `branches` et `paths` cessaient de s'appliquer.
  **Tout cela est écrit depuis le 29/11 dans ios.yml l.124-139, avec le message exact**, et
  le `if:` fautif y a été retiré le même jour (commit 198061f). Je ne l'avais pas lu, et j'ai
  écrit ici une hypothèse inventée — « runners macOS indisponibles », « seul Ilias peut lire
  le motif ». Les deux étaient faux. **Ne pas écrire une cause qu'on n'a pas mesurée : le
  dépôt l'avait déjà mesurée.**
  CE QUI RESTE VRAI, mesuré le 07/12 par l'API, runs groupés par branche :
  `main` 13 runs, le dernier le **28/11 à 15:05**, c'est-à-dire LA VEILLE du correctif ;
  `claude/video-publicitaire-app-j7cr76` 37 runs, dernier le 29/11 ; et
  `claude/magofeed-feedback-bd202m` 4 runs, dernier le 05/12 — cette branche-là porte encore
  la version cassée, et c'est elle qui produit les échecs récents. GitHub valide le fichier
  **de la branche qui déclenche**, pas celui de main.
  **ET LE 08/12/2026, ILIAS A LANCÉ LE BUILD À LA MAIN SUR main. UN JOB A ENFIN DÉMARRÉ —
  le premier en 55 tentatives — et la chaîne fonctionne.** Run 48086387043, journal lu :
  `Cloud: MacCloud`, `Image: macos-26-arm64`, `macOS 26.7.2`, runner « GitHub Actions
  1000001993 », job de **8 secondes** (14:56:29 → 14:56:37).
  **LES RUNNERS macOS SONT DONC DISPONIBLES**, et mon ancienne hypothèse est définitivement
  morte. L'étiquette macos-26 est la bonne.
  CE QUI MANQUE, ET C'EST TOUT : les **quatre** secrets Apple, tous les quatre absents.
  Message exact : « Secret(s) absent(s) : APPSTORE_ISSUER_ID APPSTORE_KEY_ID
  APPSTORE_PRIVATE_KEY APPLE_TEAM_ID ». L'étape « Vérifier les secrets » a fait exactement
  son travail : elle est passée en premier, a nommé les quatre, et les treize étapes
  coûteuses ont été **sautées**. Coût réel : 8 secondes de Mac.
  **IL N'Y A PLUS AUCUN DÉFAUT TECHNIQUE.** Il reste une décision et une dépense qui
  n'appartiennent qu'à Ilias : un compte Apple Developer (~99 €/an) puis une clé d'API App
  Store Connect, dont il saisit lui-même les quatre valeurs dans GitHub (Settings → Secrets
  and variables → Actions). **Ces valeurs ne passent par aucune conversation.** Ce que les
  99 € achètent et n'achètent pas est détaillé dans l'en-tête de ios.yml l.25-50 — notamment
  que la PWA posée sur l'écran d'accueil reçoit déjà les notifications gratuitement.
  MÉNAGE : la branche `claude/magofeed-feedback-bd202m` porte encore la version cassée du
  fichier et produira un échec à chaque poussée. Qu'elle fusionne main, ou qu'elle disparaisse.
  **Conséquence pour les règles Firestore :** le principe « ne jamais poser
  une règle plus stricte que la plus vieille app installée » reste vrai, mais aujourd'hui il
  porte sur le cache d'un service worker (quelques jours, renouvelé à la réouverture), pas
  sur un build TestFlight figé.
- Un dossier mobile/ (application Expo) a été commencé dans une autre conversation : ne pas y toucher sans décision explicite d'Ilias.

## Comment on travaille
- Chaque correctif s'accompagne d'une preuve : un essai Playwright dans outils/essai-*.mjs (modèle : outils/essai-photo-tap.mjs). Playwright 1.56 s'importe depuis /opt/node22/lib/node_modules/playwright/index.js, Chromium est à /opt/pw-browsers/chromium ; abortez tile.openstreetmap.org, basemaps.cartocdn.com et images.openfoodfacts.org ; posez localStorage **magoOnboard=1 ET magoob=1** (plus magotuto et magoCoach par sécurité) — magoOnboard seul ne suffit plus : l'écran « Magofeed · 1 sur 5 » est tenu par magoob, et 19 outils mesuraient l'app SOUS cet écran sans le savoir (mesuré le 05/12/2026 ; controle-deploiement.mjs refuse désormais un outil qui pose l'une sans l'autre) ; attendez window.DRINKS. Les nouveaux essais lisent const R=process.env.MAGO_RACINE||"/home/user/magofeed".
- Avant de livrer : npx eslint . (installer d'abord : npm install eslint@9.15.0 eslint-plugin-html@8.1.2 --no-save), node outils/controle-avant-mise-en-ligne.mjs, node outils/verifier-textes.mjs (doit dire « tous les compteurs sont a leur cran ») et node outils/francais-restant.mjs. Si les règles Firestore changent : npm test dans functions-a-deployer/tests-regles (350/350 conformes, remesuré le 06/12/2026 ; firebase-tools s'installe avec npm install ; tuer un émulateur qui traîne avec pkill -f cloud-firestore-emulator ; le pretest recopie firestore.rules dans tests-regles/, fichier ignoré par git, donc lancer le banc ne salit pas le dépôt). **Ne reporte ce nombre nulle part.** La consigne précédente disait de le mettre à jour dans serveur.yml, DEPLOIEMENT-SECURITE.md et COMMERCANT.md : elle était périmée et elle fabriquait le défaut qu'elle croyait éviter. Mesuré le 06/12/2026 : serveur.yml et DEPLOIEMENT-SECURITE.md avaient déjà retiré leur chiffre en expliquant pourquoi, tandis que COMMERCANT.md disait « 342 » et le README « 280 » deux fois — trois nombres faux pour la même suite, qui auraient interdit à Ilias un déploiement pourtant tout en vert. Les trois sont retirés. Le critère est : la commande sort en zéro et la dernière ligne ne dit aucun ECHEC.
- Essais connus pour échouer AVANT tout changement (ne pas les « réparer » en passant, le noter). **Liste remesurée le 05/12/2026 : les CINQ entrées précédentes étaient fausses** : essai-retour, essai-signalement (94/94), essai-affirmations et essai-nutrition-regles passent tous les quatre. **Il n'en reste aucun** : essai-carte-fiche, dernier de la liste, sortait en « SCÈNE NON JOUÉE » parce qu'il posait magoOnboard sans magoob et mesurait sous l'écran d'introduction ; les deux clés posées, il est vert trois fois sur trois et il est entré dans pages.yml. Le seul rouge connu aujourd'hui est l'épreuve **4b de essai-demarrage-leger** (environ une fois sur trois), et c'est un défaut de MESURE documenté dans l'essai lui-même, pas un défaut de l'app. Ne te fie pas à une liste d'échecs connus sans la remesurer : le jour où essai-retour est redevenu rouge, c'était une vraie régression que j'avais introduite, et la ligne de ce fichier disait de ne pas s'en occuper. Au passage, la cause écrite ici était fausse aussi : Firebase EST joignable depuis le conteneur, les magasins arrivent vers 16 s (mesuré : 2 026 magasins).
- Code dans le style du fichier : ES5 inline, commentaires en français qui disent POURQUOI. Tout texte affiché à l'utilisateur est en français et reçoit ses 10 traductions dans data/textes.js, au même format que les lignes voisines.
- Messages de commit en français, qui expliquent le pourquoi. Jamais de nom de modèle d'IA dans un commit, un commentaire ou un fichier du dépôt.
- Travailler sur sa branche, fusionner origin/main AVANT de commencer et avant de livrer, résoudre les conflits en gardant les deux intentions, puis pousser la branche et avancer main en fast-forward quand tout est vert. Ne jamais pousser main avec des marqueurs de conflit : vérifier grep -c '^<<<<<<<' index.html avant tout commit de fusion.
- Déploiement serveur (règles + fonctions) : workflow serveur.yml lancé à la main avec l'entrée quoi=tout, sur main. Ne JAMAIS relancer un déploiement Pages en échec (« rerun ») : GitHub le rend irréparable ; déclencher un nouveau run (workflow_dispatch) à la place.
- Quand quelque chose d'important est livré, ajouter deux ou trois lignes en bas de HISTORIQUE.md (date, quoi, pourquoi).

## La découpe de index.html en tranches app/ (commencée le 05/12/2026)
Ilias a choisi de couper le bloc de 31 225 lignes « par tranches, sans build », sur le conseil d'une amie développeuse. La coupe est sans danger (un `<script src>` classique s'exécute là où il est écrit ; `node outils/coutures-index.mjs` dit où couper), mais elle casse silencieusement les garde-fous si on ne passe pas par l'outillage prévu :
- **Ne lis jamais `index.html` avec `readFileSync`.** Utilise `texteApp()` de `outils/source-app.mjs`, qui rend l'app recollée en un seul morceau. 18 fichiers du dépôt lisent ce texte ; sans le reconstitueur ils cessent de voir le code sorti du fichier **sans rougir** : ils comptent moins. `controle-deploiement.mjs` refuse désormais toute lecture directe (trois exceptions déclarées par leur chemin).
- Pour citer un numéro de ligne, passe par `reperesApp()`, qui rend `{ fichier, ligne }` réels. Sinon « index.html l. 23145 » désigne une ligne qui ne parle pas du sujet.
- **Trois listes de fichiers doivent rester d'accord et aucune ne se déduit** : les balises `<script src="app/...">` de index.html, `APP_SHELL` dans sw.js, et les `cp` de pages.yml. Une tranche oubliée dans pages.yml est un 404 et l'app ne démarre plus ; une tranche oubliée dans APP_SHELL casse l'app **hors ligne** au renouvellement suivant du cache, plus tard et sans trace. `controle-deploiement.mjs` compare les trois.
- `outils/essai-source-app.mjs` éprouve tout ça sur de vraies tranches (19 contrôles).

## Ce qui ne se négocie pas (sécurité)
- La clé Firebase apiKey et window.MAGO_VAPID_KEY sont publiques par conception et restent dans le code.
- serviceAccount.json ne doit jamais être commité. Les clés Stripe et Brevo ne sont jamais collées dans un fichier ni une conversation (Brevo vit dans Firebase Secrets).
- Les points (points, pointsPreuves, pointsOfferts et tous les champs serveur) ne sont jamais écrits par le client ; les accès aux fonctions payantes sont vérifiés côté serveur.
- Les photos de preuve des commerçants (shopClaims.preuve) ne sont lisibles que par l'admin et le demandeur. merchants/{uid} n'est écrit que par l'admin. alertesSilence n'est pas lisible par le client. Le lien de parrainage ne contient jamais l'uid.
- Le journal des plantages (collection erreursClient) ne contient jamais d'uid, de pseudo, de position, de texte tapé ni de photo.

## Où on en est (fin novembre 2026)
- Parcours commerçant complet et traduit en 10 langues (voir COMMERCANT.md).
- Audit « app puissante » fait et palier A livré : mémoire au chargement des magasins 1,6 Go → 100 Mo (long polling Firestore), fin des rechargements forcés, cache d'images réel, stockage local tolérant, journal des plantages lu dans l'écran Administration, carte sans gel ni pin unique, retour de liste sans reconstruction, splash plus court.
- Fait le 05/12/2026 : le chargement du démarrage passe par le chemin léger (fbZoneDemarrage), le SDK reste le filet ; preuve dans outils/essai-demarrage-leger.mjs. Prochain gros chantier : migration geohash. Puis : recherche instantanée, fiche qui s'affiche avant de calculer, cache magasins en IndexedDB, tuiles en cache, Leaflet embarqué, persistance locale Firestore.
- Décisions en attente d'Ilias : **le build iPhone n'a plus aucun défaut technique** : lancé le 08/12, un job a démarré en 8 s et a nommé ce qui manque — les quatre secrets Apple, tous absents. Reste une décision d'Ilias : un compte Apple Developer (~99 €/an), ou rester sur la PWA, qui reçoit déjà les notifications gratuitement (voir plus haut) ; continuer l'app actuelle ou basculer sur la réécriture Expo de mobile/ ; kombucha et kéfir hors de la liste des mots « alcool » (data/alcool.js) ; **lancer serveur.yml avec quoi=tout** pour le chantier des quatre trouvailles qui demandent des règles Firestore (voir HISTORIQUE.md, 06/12/2026).
