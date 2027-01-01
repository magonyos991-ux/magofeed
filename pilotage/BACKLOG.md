# BACKLOG

Lu par `outils/moteur/choisir.mjs`. **Format strict** : chaque tâche commence par
`## T-NNN · titre` puis des lignes `- champ: valeur`.
- `statut` : a-faire | en-cours | a-valider (branche poussée, PR ouverte : seulement si fusion_auto est désactivé) | fait | bloque | attente-ilias
- `autonomie` : auto (le moteur peut la prendre) | ilias (jamais prise seule)
- `priorite` : 1 (urgent) … 5 ; `tentatives` : échecs déjà subis ; `depend` : ids séparés par des virgules
Origine de chaque tâche : `source` (mesure, Ilias, audit). Pas de tâche sans source.

## T-001 · Suppression de compte : le message « N donnée(s) à retirer » reste en français
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: audit 11/12 (mesuré dans le code)
- branche: auto/t-001
- preuve: outils/essai-toast-a-trous.mjs rouge avant (4 épreuves), vert ×3 après ; porte PASSE (pilotage/etat/porte-auto-t-001.json) ; contrôle indépendant REFUSE (service worker non bloqué) puis ACCEPTE
Dans `deleteAccount()`, `toast("Compte supprimé — "+r.restes+" donnée(s) à retirer, écris-moi")`.
`tr()` cherche la phrase entière, qui n'existe jamais à cause du nombre : affichée en français
dans les 9 autres langues, sur l'écran le plus sensible (RGPD). `francais-restant.mjs` ne le voit
pas : les deux morceaux sont dans la table, il les croit traduits.
Attendu : essai qui échoue avant (langue en, `fbDeleteAccount` simulé avec `restes:2`), correctif
avec `trh()` et un modèle à trou traduit en 10 langues, et un garde-fou qui compte les `toast()`
à texte français concaténé (cran, ne peut que baisser).

## T-002 · Les autres messages « à trous » vus par les utilisateurs
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- depend: T-001
- source: audit 11/12 — 77 `toast()` avec texte français concaténé (beaucoup sont admin, en français volontairement)
- branche: auto/t-002
- preuve: outils/essai-toast-a-trous.mjs étendu : rouge avant (39 messages d’utilisateur à trous, 14 épreuves en échec), vert après (0 ; 29 gestes joués dans les dix langues). Cran 94 → 58 : il ne reste que l’écran Administration, en français exprès.
Trier : admin (laisser) / utilisateur (passer à `trh()` + 10 traductions). Baisser le cran à chaque lot.
Fait aussi : un nom de magasin avec « & » s'affichait « &amp; » dans ces messages (échappé deux fois) ; les réponses de
« Tester la notification » et les échecs de paiement, jamais traduits ; 25 messages (connexion, mot de passe, chasse) sans
chinois. Le contrôle indépendant avait d'abord REFUSÉ : « Connecté · Ming » restait en français en chinois, l'essai ne
vérifiait que les phrases à trou ; il les vérifie toutes. Reste, hors de cette tâche : 95 morceaux de phrase hors table
(node outils/francais-restant.mjs ; une partie est à l'administration), les fenêtres confirm()/prompt(), et les
notifications d'amitié (« veut devenir ton ami », « a accepté ta demande »), que des utilisateurs reçoivent en français.

## T-003 · Captures avant/après automatiques pour chaque changement
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: demande Ilias 11/12 (§9 régressions graphiques, §12 captures avant/après)
- branche: auto/t-003
- preuve: outils/essai-captures-ecrans.mjs rouge avant (l'outil n'existait pas), vert après (13/13, trois fois sur trois après correctif) : 12 écrans capturés de chaque côté, même code = au plus 0,12 % de pixels différents (seuil « pareil » 0,2 %). Le contrôle indépendant a d'abord REFUSÉ : carte sombre à 0,28 % sous charge (délai fixe) → attente que l'écran soit stable ; garde-fou sur --sortie, couleurs inversées = 99,7 % détecté, six écrans distincts par thème, images ignorées par git.
`outils/captures-ecrans.mjs` (HORS de outils/moteur/, que le moteur n'a pas le droit de modifier) : 6 écrans (accueil,
recherche, fiche boisson, fiche magasin, carte, réglages) × clair/sombre à 390×844, réseau coupé, base fabriquée ;
`--avant <commit>` capture une autre version dans un arbre à part ; différence en pixels ; images dans
pilotage/etat/captures/<branche>/. Appelé par le cycle (étape 9 de CYCLE.md), PAS par porte.mjs : il avertit, il ne
bloque pas (un changement visuel peut être voulu) ; le contrôle indépendant regarde les images.

## T-004 · Essais hors déploiement : lesquels doivent entrer dans pages.yml
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: mesure 11/12 — 66 essais dans outils/, 27 dans pages.yml
- branche: auto/t-004
- preuve: outils/essai-essais-deployes.mjs — 42 essais sans décision avant, 0 après (59 lancés, 15 dehors avec raison). 26 essais entrés (service-worker ressorti après un rouge sur GitHub ; nutrition-par-nom ressorti : outil réseau qui ne rougit jamais), verts 3/3 le 20/12 dans le conteneur ; tenue sur GitHub déduite, à lire au premier run de main.
Selon TESTS.md (batterie --tous) : un essai vert 3 fois sur 3 et rapide entre au déploiement ; un rouge est expliqué.

## T-005 · Notifications « nouvel utilisateur » qui ne t'arrivent plus
- statut: attente-ilias
- autonomie: ilias
- priorite: 1
- tentatives: 0
- source: Ilias 10/12
- branche:
- preuve:
Rien à deviner : Administration → Journal des alertes → « Envoyer une alerte de test » rend les chiffres bruts
(admins, jetons, poussées, code d'erreur Google). Il faut qu'Ilias l'appuie et colle le résultat.

## T-006 · Migration geohash des magasins
- statut: a-faire
- autonomie: ilias
- priorite: 2
- tentatives: 0
- source: CLAUDE.md « prochain gros chantier »
- branche:
- preuve:
Touche les données réelles (écriture d'un champ sur chaque magasin) : préparation et essais autonomes possibles,
l'exécution sur la vraie base reste une décision d'Ilias.

## T-007 · Magofeed AI Studio (supervision privée)
- statut: a-faire
- autonomie: auto
- priorite: 4
- tentatives: 0
- depend: T-003
- source: demande Ilias 11/12 §12 — « ne privilégie pas le tableau de bord au détriment des agents »
- branche:
- preuve:
Seulement après une semaine de cycles réels. Lit pilotage/etat/journal.jsonl, BACKLOG, pilotage/etat/porte-*.json.

## T-008 · 32 essais laissent naître le service worker, que page.route ne voit pas
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: contrôle indépendant de T-001 (11/12) + comptage : 32 essais sans `serviceWorkers: "block"`, dont 15 dans pages.yml
- branche: auto/t-008
- preuve: mesuré d'abord : 38 outils le laissaient naître, 13 sortaient vraiment par lui (détail dans TESTS.md). Bloqué par défaut dans outils/navigateur.mjs ; outils/essai-sans-service-worker.mjs rouge avant (4 échecs sur 6), vert après (6/6, 3 fois sur 3) ; règle dans controle-deploiement (liste exacte des 3 essais qui le rouvrent).
**Mesurer avant de corriger** : le contrôleur n'a trouvé AUCUNE fuite réelle sur T-001 une fois la mesure isolée
(PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1 + ctx.route). Faire la même mesure par essai ; ne bloquer que si
c'est utile, sinon ajouter la règle à controle-deploiement.mjs (une seule ligne, vraie par construction).

## T-009 · Rendre mesurables ici les essais de carte (Leaflet local)
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: batterie du 11/12 — 6 essais « non mesurés » ; essai-carte-doigt passe déjà grâce à sa copie locale
- branche: auto/t-009
- preuve: outils/essai-leaflet-local.mjs rouge avant (6 échecs), vert après (14/14). Batterie des 5 essais : avant 0/5 mesurés (NON_MESURE, 0 s) ; après 5/5 mesurés, 4 verts (carte-fiche, carte-fond, carte-regroupement, horaires-zone). essai-retour mesure maintenant et rend 3 échecs : Firebase (gstatic) est bloqué dans ce conteneur → à expliquer dans T-010. Porte PASSE, contrôle indépendant ACCEPTE.
Le moteur tourne dans un conteneur sans cdnjs : sans ça, il ne voit pas la carte, cœur de l'app. Reprendre le repli
de essai-carte-doigt (node_modules/leaflet) dans carte-fiche, carte-fond, carte-regroupement, horaires-zone, retour,
via un seul module partagé. Installer : `npm install --no-save leaflet@1.9.4 leaflet.markercluster@1.5.3 esbuild`.

## T-010 · Quatre essais rouges hors déploiement à expliquer
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- depend: T-009
- source: batterie du 11/12 (voir TESTS.md)
- branche: auto/t-010
- preuve: batterie des 7 essais (22/12, main c7c6ea5) avant : 1/7 vert (5 rouges, 1 DELAI). Après : 4 verts (recherche-rendu ×3), 3 non mesurés honnêtes en code 2 (carte-demontee : chargeur de l'app non éprouvé sans cdnjs). Contrôle indépendant : REFUSE (repli Leaflet trop large, mutant vert) puis corrigé. Classement prouvé : nutrition-regles = essai (chemin tmp d'une vieille session) + outil réseau par nature ; carte-demontee = conteneur (cdnjs ENOTFOUND) + essai (copie npm ≠ empreinte cdnjs, aucun repli) ; firestore-reseau et retour = conteneur (gstatic 403) → SDK local outils/sdk-local.mjs ; carte-boisson = conteneur + essai (30 × 30 s sans Leaflet) + un contrôle qui défendait le voile gris refusé le 12/12 ; carte-fond = essai en retard sur le design (0 gros pin, 8 points au zoom 17) ; recherche-rendu = essai (mesures de temps bruitées : 90/151/95 ms, splash x4 déclaré « note » mais compté). Aucun défaut de l'app trouvé.
nutrition-regles (lit un fichier temporaire d'une vieille session : défaut d'essai), carte-demontee, firestore-reseau,
carte-boisson (délai). Ajoutés par T-004 (20/12) : carte-fond (cherche un gros pin au zoom 17, alors que les piles
de points du 12/12 ne gardent un gros pin qu'aux magasins certifiés : l'essai semble en retard sur le design, à prouver),
et recherche-rendu (rouge au 1er passage, vert seul ensuite : intermittent). Ajouté par T-009 : essai-retour, désormais mesuré, rend 3 échecs liés à Firebase
(« aucun compte créé », « module Firebase a tourné ») — gstatic est refusé par le proxy de ce conteneur. Pour chacun : défaut de l'app, de l'essai, ou du conteneur — prouvé, pas supposé.

## T-011 · Parcours de base sans accroc, de bout en bout
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- depend: T-009
- source: Ilias 11/12 — priorité n°1 « parcours de base fiable »
- branche: auto/t-011
- preuve: outils/essai-parcours-base.mjs — absent sur main (code 1), 17/17 vert ×3 sur la branche ; 5 accrocs mesurés à chaque passage → T-021 à T-025. Pas encore dans pages.yml (à décider quand les accrocs seront corrigés).
Un essai unique qui joue : ouverture (cache vide puis cache plein) → recherche d'une boisson → fiche → magasin vert le plus
proche → « Y aller » (tracé) → confirmer en rayon → retour liste. Réseau coupé, base fabriquée. Chaque accroc trouvé
devient sa propre tâche. Mesurer aussi : temps jusqu'au premier magasin, erreurs JS, éléments cliquables < 44 px.

## T-012 · Animation « pop » validée : l'appliquer aux pins de la carte
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- depend: T-009
- source: Ilias 11/12 — maquette « Expressif, sans vibration » : « oui c'est bon » ; 13/12 : « parfois ils spawnent juste sans animation […] ça doit marcher partout »
- branche: auto/pop-partout
- preuve: outils/essai-pop-partout.mjs — rouge avant (15 contrôles : points de ville/quartier sans pop, gros pins Explorer coupés, fiche en « pinIn », tout ce qui était déjà à l'écran rejouait le pop à chaque reconstruction), vert ×3 après ; branché dans pages.yml ; le contrôle indépendant a trouvé des pops coupés à 92 ms à l'ouverture d'Explorer (double reconstruction) : un pop commencé est désormais repris là où il en était (rouge avant : 15 coupés). L'arrivée n'est pas étalée : tout apparaît ensemble en 0,26 s, ce qui tient la limite de 0,25-0,3 s.
Pins (carte explore, carte fiche boisson, picker) : un seul pop, échelle 0 → 1,12 → 1 en ~260 ms, sans chute, rebond
répété ni rotation ; arrivée d'un groupe étalée sur 0,25 s au total quel que soit le nombre. Respecter
`prefers-reduced-motion` (aucune animation). NE PAS toucher au regroupement des zones denses : son style attend le choix
d'Ilias (A/B/C). Preuve : essai qui mesure la durée totale d'arrivée de 300 pins (< 0,3 s) et l'absence d'animation en
mouvement réduit ; capture avant/après.

## T-013 · Zones denses : points discrets + piles à la place des bulles à chiffre
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- depend: T-012
- source: Ilias 11/12 — bulles numérotées « grave moche »
- branche: claude/carte-points-piles
- preuve: outils/essai-carte-piles.mjs — avant 3 échecs (0/26 piles, 21 gros pins dans la rue), après vert ; fait en direct le 12/12 à 2h après les captures d'Ilias (« Rien a changé »). Le pop (T-012) n'est PAS inclus.
Ilias aime A (points discrets) ET B (piles) ; proposé le 11/12 : les deux combinés (maquette « A + B combinés » : petits points pour tous, gros pin pour ceux qui l'ont, pile « +N » quand deux de ceux-là se touchent). **Validé par Ilias le 11/12 (« ok faisons ça »).**
À faire : petits points de couleur (≈9 px, statut vert/orange/rouge/gris) pour tous les magasins ; gros pin seulement pour ceux qui ont la boisson cherchée (ou « possible ») ; quand deux gros pins se chevauchent, pile avec « +N » blanc. Plus aucune bulle noire numérotée. En zoomant, tout redevient pin. Preuve : essai sur une zone fabriquée de 300 magasins — aucun gros pin ne chevauche un autre, zéro bulle numérotée, pop ≤ 0,3 s ; captures avant/après clair et sombre. Maquette de référence : « A + B combinés ».

## Méthode commune aux tâches de design (T-014 à T-018)
Ilias a délégué le design (« je veux que tu fasses tout solo », 11/12). Pour chaque écran :
1. Captures de l'existant (390×844, clair ET sombre) via outils/captures-ecrans.mjs (T-003).
2. **Trois pistes** différentes, en vraies maquettes (page HTML rendue et capturée, ou canevas Design), dans l'identité
   actuelle : fond crème #f4f2ee, Space Grotesk, orange d'action #e67e22, statuts vert/orange/rouge, logo M + point or,
   **zéro émoji**, cibles ≥ 44 px, contraste AA. Pas de refonte de l'identité.
3. **Choisir** avec les goûts notés dans FEEDBACK.md et DESIGN.md (expressif sans vibration, rien d'empilé, l'info utile
   d'abord, rien d'illogiquement placé) ; écrire en 3 lignes pourquoi celle-ci dans la tâche.
4. Implémenter, essai Playwright du parcours de l'écran, captures après, porte, contrôle indépendant (qui juge AUSSI
   les captures avant/après), livrer.
5. Résumé à Ilias : une phrase + capture avant/après. S'il n'aime pas, son retour devient une tâche.

## T-014 · Accueil : l'écran principal (carte + boissons) repensé
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- depend: T-003, T-011
- source: Ilias 11/12 — « surtout l'interface de l'accueil … où tu vois la map les boissons etc l'écran principal »
- branche: auto/t-014
- preuve: outils/essai-pres-de-toi.mjs rouge avant (6/27), vert ×3 après (28/28) ; le contrôle indépendant a d'abord REFUSÉ (injection HTML par un nom de magasin avec guillemets dans l'étiquette d'accessibilité, prouvée) → attr(), épreuve 7 ajoutée, rouge puis verte ; branché dans pages.yml ; porte et contrôle indépendant : voir pilotage/etat/
Question à résoudre par les maquettes : en arrivant, qu'est-ce que l'œil doit voir en premier ? (proposition de départ :
la recherche, puis « près de toi maintenant » — ce qui est confirmé en rayon à moins de 1 km — puis la carte). Méthode commune.
Choix (3 pistes pesées : rail de boissons en tête de « Autour de toi » / liste pleine largeur à la place du compteur /
vignette de carte en haut) : la 1. L'info utile d'abord (quelle boisson, où, à combien), rien d'empilé en plus, et rien
de ce qui marche n'est retiré (horaires, magasins). Pistes comparées par écrit, pas en maquettes séparées.

## T-015 · Fiche boisson : design des détails
- statut: en-cours
- autonomie: ilias
- priorite: 2
- tentatives: 0
- depend: T-014
- source: Ilias 11/12 — « le design des détails de boisson »
- branche: exp/vitrine
- preuve:
L'essentiel en haut : où la trouver près de moi (magasin vert le plus proche + « Y aller »), puis le reste. Méthode commune.

## T-016 · Images des boissons sans photo officielle
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- depend: T-003
- source: Ilias 11/12 — « les images de boissons qui n'ont pas de photo officiel »
- branche: auto/t-016
- preuve: outils/essai-dessin-generique.mjs rouge avant (11 rouges sur 17 : marque a 4-9 px dans la carte, volume coupe ou faux, eaux en canette, contraste, police), vert ×3 apres (17/17, aussi en police de repli) ; branche dans pages.yml ; porte et controle independant : voir pilotage/etat/
Partir de data/drinkart.js (gabarits par marque + gabarit générique). Mesurer d'abord combien de fiches tombent sur le
gabarit générique. Viser un dessin propre et reconnaissable (forme du contenant, couleurs de la saveur, nom écrit en texte).
**Ne jamais imiter le logo officiel d'une marque** : nom en typographie maison, forme générique. Méthode commune.
Choix (3 pistes rendues et comparees : A contenant realiste plein cadre avec etiquette blanche / B etiquette a plat sans
contenant / C silhouette fine, marque a la verticale) : la A. B coupe les noms longs et ressemble aux monogrammes refuses ;
C se lit la tete penchee et reste un baton dans la liste. A garde la forme du produit, le nom en grand dans la carte, zero logo imite.

## T-017 · Liste et recherche de magasins
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- depend: T-013
- source: Ilias 11/12 — « la recherche des magasins avec les pins » ; prolonge T-012/T-013
- branche: auto/t-017
- preuve: outils/essai-liste-carte-statuts.mjs rouge avant (6/18), vert ×3 après (19/19, épreuve 6b ajoutée : pastilles de la fiche en français dans les autres langues) ; branché dans pages.yml ; porte et contrôle indépendant : voir pilotage/etat/
Cohérence entre la liste et la carte (mêmes 3 statuts, même ordre « sûr d'abord »). Méthode commune.
Choix (3 pistes pesées par écrit) : 1. la même pastille que la fiche dans chaque ligne de la liste sous la carte, et
le tri « sûr d'abord » partout ; 2. la liste coupée en trois sections titrées (en rayon / possibles / ne l'ont pas) ;
3. une simple barre de couleur à gauche de chaque ligne. La 1 : l'info utile d'abord, le même mot et la même couleur
que la fiche (rien à réapprendre), aucune hauteur ajoutée (rien d'empilé), couleurs pleines (règle anti-fade).
Fond : une seule fonction (statutStockPour) remplace quatre formules recopiées ; une confirmation de 30 jours et plus
n'est plus verte nulle part, un magasin du catalogue que les gens disent vide est « Absente » partout.

## T-018 · Tour du propriétaire : écrans vides, chargements, erreurs
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- depend: T-003
- source: demande initiale d'Ilias §9 (écrans vides, de chargement, messages d'erreur)
- branche: auto/t-018
- preuve: outils/tour-etats.mjs (17 états × 3 variantes, 51/51 joués le 23/12) ; liste dans pilotage/ETATS.md : 6 défauts → T-038 à T-043 (créées sous T-032 à T-037, numéros réservés à Ilias, renumérotées le 24/12) ; contrôle indépendant REFUSE d'abord (E3 incomplet, magasin « vide » qui ne l'était pas), corrigé ; outils/essai-etats.mjs rouge avant (ni liste ni outil), vert après
Capturer chaque état vide / chargement / erreur de l'app, en faire la liste, et créer une tâche par défaut trouvé.
Ne rien corriger dans cette tâche-ci : elle produit des tâches (avec leur source), pas du code.

## T-019 · Piles de points : deux finitions relevées par le contrôle
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: contrôle indépendant de la mise en ligne des piles (12/12)
- branche: claude/carte-vive
- preuve: essai-carte-piles.mjs, épreuve E « groupe d'une seule enseigne : sa couleur x3 » ; commentaire corrigé. Fait avec la version vive (12/12).
(a) un groupe d'une seule enseigne (ex. 5 Lidl) s'affiche « 1 point bleu + 2 points gris + +2 » : répéter la couleur
au lieu de compléter en gris (pileGroupeIcone). (b) le commentaire de la carte fiche boisson parle de « couleurs des
enseignes » alors que c'est la couleur de statut qui s'applique : le corriger. Étendre essai-carte-piles à ces cas.

## T-020 · Carte : le rond « i » peut rester trop haut, sur les puces de filtre
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- source: contrôle indépendant de T-003 (12/12) — deux captures du même code, rond « i » décalé d'environ 30 px
- branche: auto/t-020
- preuve: outils/essai-rond-legende.mjs — 11/19 avant (131 px poses pour 153 px reels des l'ouverture), 19/19 ×3 apres ; branche dans pages.yml
openExploreMap mesure la hauteur de l'en-tête (--exhead) une seule fois, deux images après l'ouverture. Si les puces
de filtre ou la police arrivent après, l'en-tête grandit et le rond « i » (#explore-legend-btn) reste trop haut.
Mesurer d'abord (essai qui ouvre la carte, ajoute les puces après coup, compare la position du rond au bas de
l'en-tête), puis re-mesurer quand l'en-tête change (ResizeObserver, ou après le rendu des puces).
captures-ecrans.mjs corrige la variable avant la photo et le dit dans rapport.json (exhead_corrige).

## T-021 · Hors ligne, les magasins gardés attendent 6 secondes pour rien
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- source: essai-parcours-base (T-011, 12/12) — premier magasin à 6,3 s, cache plein, réseau coupé
- branche: auto/t-021
- preuve: outils/essai-magasins-hors-ligne.mjs (5 echecs sur 9 avant, 10/10 x3 apres, contre-epreuve gardes retirees : 2 rouges) ; essai-parcours-base : premier magasin 6,3 s -> 437 ms, accroc T-021 devenu controle « < 2 s » (21/21)
offlineFallbackCheck ne lit IndexedDB « stores:last » qu'après un minuteur fixe de 6 s (setTimeout(offlineFallbackCheck,6000)).
Sans réseau, l'accueil dit « On explore ta zone… » pendant 6 s alors que les magasins sont déjà sur le téléphone.
Piste : lire le cache tout de suite et l'afficher, puis laisser Firestore le remplacer s'il répond. Attention à ne pas
écraser des données fraîches par le cache. Quand c'est corrigé : transformer l'accroc T-021 de l'essai en contrôle (« < 2 s »).

## T-022 · Fiche boisson : la distance vient du cache, pas de ma position
- statut: fait
- autonomie: ilias
- priorite: 2
- tentatives: 0
- source: essai-parcours-base (T-011, 12/12) — « Magasin 2 — 380 m » sur la fiche, 349 m sur la carte pour le même magasin
- branche: exp/vitrine
- preuve: outils/essai-fiche-vitrine.mjs, contrôle 6 (rouge « 5.0 km » avant, vert « 334 m » après, 20/12) — à livrer avec exp/vitrine
Les magasins relus du cache hors ligne gardent `dist` du dernier passage. La fiche (« Le plus proche qui l'a » et la
liste) l'affiche tel quel ; la carte, elle, recalcule. Deux distances pour un même magasin, et la plus fausse sur la
fiche. Recalculer depuis userLat/userLng à la relecture du cache (et donc aussi le tri « le plus proche »).

## T-023 · « Y aller » : Annuler et Google Maps sont sous la barre d'onglets
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: essai-parcours-base (T-011, 12/12) — elementFromPoint au centre des deux boutons = la barre d'onglets (nav)
- branche: auto/t-023
- preuve: outils/essai-parcours-base.mjs, accroc T-023 devenu bloquant + contrôle « pas de carré vide » : rouge avant (2 ECHEC sur 19 : « Annuler l'itineraire sous nav ; Ouvrir dans Google Maps sous nav », « 1 carré vide »), vert après (19/19). Cause : .screen porte un transform, la carte « fixe » restait sous #nav malgré son z-index 8500. La barre se retire quand la carte de la fiche est en plein écran (body:has, écran allumé seulement) ; flèche de navigation dans le carré ; boutons + / − remontés au-dessus du bandeau.
Sur la fiche boisson, « Y aller » passe la carte en plein écran et pose un bandeau (#drink-route-banner, bottom 12 px).
La barre d'onglets du bas le recouvre : un doigt sur « Annuler » ou « Google Maps » touche l'onglet dessous.
Au passage : le carré noir de 38 px à gauche du bandeau est vide (une icône y a été retirée). Corriger les deux,
captures avant/après, et passer l'accroc T-023 de l'essai en contrôle bloquant.

## T-024 · Cibles trop petites pour un doigt (< 44 px)
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 1
- source: essai-parcours-base (T-011, 12/12) — 22 / 23 / 24 éléments cliquables sous 44 px (accueil / recherche / fiche)
- branche: auto/t-024
- preuve: outils/essai-parcours-base.mjs : mesure refaite (outils/cibles-doigt.mjs, zone que le doigt atteint, point par point) et devenue bloquante, rouge avant (34 / 23 / 14 cibles sous 44 px), 0 / 0 / 0 sur 93 après, vert ×3 ; outils/essai-cibles-doigt.mjs (la mesure + le geste : un clic posé À CÔTÉ du dessin, dans la zone, fait ce que fait le bouton) rouge avant (5 échecs sur 16), 16/16 ×3 après, branché dans pages.yml ; captures 12/12 écrans à 0 % (captures-ecrans.mjs ouvre désormais la vraie fiche boisson ; le premier contrôle a REFUSÉ : la rangée des formats descendait de 11 px, marge de #res-fmt corrigée, mesurée au navigateur : même position qu'avant)
D'abord affiner la mesure : elle compte aujourd'hui des faux cas (champ de recherche de 18 px DANS une boîte plus
grande, liens d'attribution de la carte). Puis agrandir les vrais petits (croix « Effacer la recherche » 13 px,
« Explorer la carte » 15 px…) sans changer le dessin : zone de toucher élargie, pas d'icône plus grosse.
Fait (25/12) : un ::before transparent, centré, d'au moins 44 × 44 (app.css, en tête) sur les pastilles, coeurs, croix,
tris, icônes d'en-tête, retours, « Y aller »… ; les rangées qui défilent ont reçu le remplissage nécessaire, rendu par
leurs marges ; les boîtes de recherche (recherche, fiche magasin, amis, ajout de boisson) sont des <label>. Croix « Effacer » traitées partout (recherche, fiche magasin, carte d'exploration). Hors de cette tâche : ce qui est posé sur la carte et l'en-tête de la carte d'exploration (non mesuré) → T-044.
ÉTAT AU 25/12 (soir), cycle arrêté à la limite de 3 essais, branche auto/t-024 poussée (ed4df62), PAS en ligne :
le travail est fini et vérifié, il manque seulement porte PASSE + contrôle ACCEPTE sur le dernier commit.
Contrôle 1 REFUSE (formats de la fiche décalés de 11 px, captures qui ne montraient pas la fiche, croix de la fiche magasin) → corrigé ;
contrôle 2 REFUSE (croix de la carte d'exploration, limite de la mesure non dite) → corrigé (ed4df62) ;
porte sur ed4df62 : REFUSE sur essai-retour seul, instable ici (rouge 2 fois sur 2 aussi sur main 88ad135 le même soir,
dépend du chargement du module Firebase, sans lien avec ce changement ; la porte précédente l'avait classé « préexistant »).
Au prochain cycle : reprendre la branche, relancer la porte, puis un contrôle indépendant, puis livrer.mjs.
REPRISE 26/12 : porte PASSE (65/66, essai-retour rouge aussi sur la base, classé préexistant) ; contrôle 3 ACCEPTE
(essai-cibles-doigt 16/16, essai-parcours-base 22/22, captures sous le seuil de bruit). Réserve notée : la zone de la croix
« Effacer » de la recherche mord 5,6 px au bout du champ (appui tout au bord droit d'un texte long = efface) → à reprendre dans T-044.

## T-025 · Confirmer hors ligne : « enregistré · +3 pts », mais rien ne part
- statut: fait
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: essai-parcours-base (T-011, 12/12) — app ouverte sans réseau : window.fbConfirmStock n'existe pas
- branche: auto/t-025
- preuve: outils/essai-envoi-hors-ligne.mjs rouge avant (24 échecs sur 39), 42/42 après ; essai-parcours-base 20/20 (l'accroc T-025 y est devenu bloquant) ; branché dans pages.yml
Quand l'app s'ouvre sans réseau, le module Firebase ne se charge jamais. Une confirmation en rayon met à jour l'écran
et annonce les points, mais n'est ni envoyée ni gardée : elle est perdue au prochain lancement. Cas réel : un rayon de
supermarché sans réseau. Garder la confirmation (IndexedDB) et l'envoyer quand le module est prêt, ou au minimum ne
pas promettre « enregistré » ni des points. Ne touche pas aux règles Firestore (aucune nouvelle écriture serveur).

## Horaires de plusieurs sources (T-026 à T-030) — validé par Ilias le 14/12 : « uniquement si elles sont fiables »
**FAIT À CONNAÎTRE (contrôle du 14/12)** : le champ `hours` d'un magasin MÉLANGE aujourd'hui des saisies humaines et des
copies d'OpenStreetMap (import des magasins, remplissage par zone fbSaveHoursBatch, recherche Overpass par magasin), sans
aucun champ qui dise d'où vient l'horaire. Donc :
- **« Saisi fiable » = horaires d'un magasin CERTIFIÉ (storeCertifie), et seulement lui.** Tout autre `hours` compte
  comme OpenStreetMap / communautaire.
- Architecture (lire l'en-tête de functions-a-deployer/importer-horaires.js) : chaque source extérieure produit un FICHIER
  (data/horaires-<source>-be.json, récolté par .github/workflows/horaires.yml comme le fichier OSM) lu à l'affichage.
  **Aucune écriture dans la base.** Jointure jamais par numéro OSM nu (nœud et chemin peuvent coïncider) : identifiant typé
  (n123 / w123), ou enseigne + distance ≤ 80 m + correspondance unique.
- **Ordre** : commerçant certifié > page officielle de l'enseigne pour CE magasin > site web du magasin (schema.org) >
  OpenStreetMap (fichier, ou `hours` non certifié) > devinette d'enseigne.
- **Fiables d'office** : les trois premières. OpenStreetMap n'est PAS fiable d'office : s'il contredit une source fiable,
  la source fiable gagne, sans alerte. **Deux sources fiables en désaccord → « horaires à vérifier » : open = null**,
  ni « ouvert » ni grisé. Une devinette ne grise jamais.
- **Accord mesuré** (pour admettre une nouvelle source, ou juger OSM) : même réponse ouvert/fermé aux 168 heures pleines
  d'une semaine, sur au moins 200 magasins qui ont aussi une source fiable ; accord = part des instants identiques ;
  seuil 95 %.
- Aucun service payant (Google = décision d'Ilias).

## T-026 · Horaires : mesurer la couverture actuelle, par source
- statut: attente-ilias
- autonomie: ilias
- priorite: 1
- tentatives: 1
- source: Ilias 14/12 — horaires de plusieurs sources, fiables seulement
- branche: auto/t-026
- preuve: outil prêt (outils/mesurer-horaires.mjs), essai-mesurer-horaires 0/18 sans l'outil, 31/31 après (hors pages.yml : l'app n'en dépend pas) ; **la mesure elle-même n'est PAS faite**
Lecture seule. Part des magasins belges avec horaires, en populations SÉPARÉES : certifiés avec `hours` ; autres avec
`hours` (copies OSM ou communautaire) ; seulement le fichier OSM ; aucun. Par enseigne. Écrire le résultat dans
pilotage/TESTS.md (section Horaires) : c'est la référence avant/après des tâches suivantes.
**Pourquoi c'est arrêté (15/12)** : le réseau des sessions du moteur refuse `firestore.googleapis.com`, donc la liste des
magasins est illisible d'ici, et aucune copie n'existe dans le dépôt. Aucun chiffre n'a été inventé.
**Ce qu'il faut** : Ilias ajoute `firestore.googleapis.com` aux domaines autorisés (claude.ai, Settings > Capabilities), puis
remettre cette tâche à `statut: a-faire` et `autonomie: auto` (elle est à `ilias` parce que sa branche n'a pas pu être
supprimée sur GitHub : le moteur la prendrait pour un cycle coupé et la relancerait pour rien). Ensuite : `NODE_USE_ENV_PROXY=1 node outils/mesurer-horaires.mjs`, et coller la sortie dans
TESTS.md, section Horaires. Coût : une lecture Firestore par magasin de la bande de latitude belge (la base entière en
comptait 34 137 le 16/09, elle a pu grossir) ; l'outil s'arrête à 60 000. T-027 à T-030 attendent cette référence.

## T-027 · Horaires des enseignes depuis leurs sites officiels
- statut: a-faire
- autonomie: auto
- priorite: 1
- tentatives: 0
- depend: T-026
- source: Ilias 14/12
- branche:
- preuve:
Dans la récolte hebdomadaire (outils/recolter-horaires.mjs / horaires.yml) : pour chaque grande enseigne belge dont le site
officiel publie les horaires par magasin de façon publique, produire data/horaires-enseignes-be.json. Ne garder que les
correspondances uniques (enseigne + ≤ 80 m). Si un site interdit la récupération (conditions, robots.txt), on s'abstient et
on le note. Essai : jointure sur données fabriquées, aucun magasin d'une autre enseigne ou d'un autre pays.

## T-028 · Horaires depuis le site web du magasin (schema.org)
- statut: a-faire
- autonomie: auto
- priorite: 1
- tentatives: 0
- depend: T-026
- source: Ilias 14/12
- branche:
- preuve:
Pour les magasins dont OSM connaît le site (`website`), lire openingHours / openingHoursSpecification publiés par le
magasin lui-même. data/horaires-sites-be.json. Même règle de jointure.

## T-029 · L'app combine les sources et dit d'où vient l'horaire
- statut: a-faire
- autonomie: auto
- priorite: 1
- tentatives: 0
- depend: T-027, T-028
- source: Ilias 14/12
- branche:
- preuve:
openInfo suit l'ordre ci-dessus ; un `hours` non certifié est rangé avec OpenStreetMap, PAS comme « saisi ». Désaccord
entre deux fiables → « horaires à vérifier » (open = null). openSur(), le grisé, le tri et les compteurs reconnaissent
les nouvelles origines fiables. Sur la fiche : « Horaires : site officiel Lidl » / « site du magasin » / « OpenStreetMap »
/ « saisis par le commerçant » (certifié seulement). Textes en 10 langues. Essai : chaque cas, dont un `hours` OSM copié
qui contredit l'officiel (l'officiel gagne) et le désaccord de deux fiables. Mesurer la couverture après (comparer à T-026).

## T-030 · Overture / autres : seulement si la fiabilité est mesurée
- statut: a-faire
- autonomie: auto
- priorite: 3
- tentatives: 0
- depend: T-029
- source: Ilias 14/12
- branche:
- preuve:
Mesurer l'accord (définition ci-dessus) des horaires Overture avec les sources fiables. ≥ 95 % → on l'ajoute juste
avant la devinette ; sinon on écrit le chiffre et on s'arrête là. Mesurer AUSSI l'accord d'OpenStreetMap, pour l'écrire.

## Vision sociale (T-031 à T-036) — ajoutées le 15/12, **réservées à Ilias** tant que D1 n'est pas tranchée
Le moteur ne les prend pas (`autonomie: ilias`). Détail et raisons : `VISION-SOCIALE.md`. Tout se fait sur des branches `exp/*`, jamais via livrer.mjs.

## T-031 · Mesure de retour anonyme (J1 / J7 / J30)
- statut: attente-ilias
- autonomie: ilias
- priorite: 2
- tentatives: 0
- source: Ilias 15/12 §12 — « mesurer réellement l'attractivité, respectueux de la vie privée »
- branche:
- preuve:
D7 accepté par Ilias le 15/12 sous réserve RGPD/consentement/minimisation. Compteurs agrégés par jour d'installation, sans identifiant (VISION-SOCIALE §9 et §14.4) ; vérifier d'abord privacy.html vs `presence`. Touche privacy.html et firestore.rules (fichier interdit au moteur) : décision D7.

## T-032 · Maquettes des trois directions (Carnet / Radar / Cercle)
- statut: fait
- autonomie: ilias
- priorite: 2
- tentatives: 0
- source: Ilias 15/12 §14 — « trois directions réellement différentes, avec prototypes visuels »
- branche:
- preuve:
Fait le 15/12 : artefact « Magofeed — trois directions et leur fusion » (A, B, C et fusion D), en attente du choix d'Ilias. Trois pistes en vraies maquettes dans l'identité actuelle (crème, Space Grotesk, orange, zéro émoji, sans vibration, sans voile d'opacité). Méthode commune des tâches de design.

## T-033 · Catalogue : pays d'origine, saveur, édition limitée — sans rien inventer
- statut: attente-ilias
- autonomie: ilias
- priorite: 3
- tentatives: 0
- depend: T-032
- source: Ilias 15/12 §4 — collections par pays, saveur, éditions
- branche:
- preuve:
Mesurer d'abord combien des 4 450 fiches ont un pays dans Open Food Facts. « Inconnu » reste « inconnu ». Touche les données réelles : l'exécution reste décision d'Ilias.
17/12 (accord d'Ilias) : SAVEURS faites — lues dans le nom, 2 562 fiches sur 4 450 (58 %), le reste « inconnu » (outils/extraire-saveurs.mjs → data/saveurs.js). PAYS : récolte Open Food Facts (origins + lieu de fabrication seulement ; ni pays de vente ni préfixe EAN) lancée par .github/workflows/origines.yml sur exp/donnees-origines, résultat dans data/origines-brut.json. Rien sur main.

## T-034 · Moment de découverte au scan (rangement immédiat, un seul geste facultatif)
- statut: attente-ilias
- autonomie: ilias
- priorite: 2
- tentatives: 0
- depend: T-032
- source: Ilias 15/12 §8 — « repenser intégralement ce parcours »
- branche:
- preuve:
Le scan range la boisson dans le carnet tout de suite ; prix facultatif, prérempli par le magasin proche (avec autorisation) ; jamais de prix ni de disponibilité confirmés sans information fiable.

## T-035 · Carnet de trouvailles (collections curatées, objectifs, rareté par zone)
- statut: attente-ilias
- autonomie: ilias
- priorite: 3
- tentatives: 0
- depend: T-033, T-034
- source: Ilias 15/12 §4
- branche:
- preuve:
Rareté seulement sur données vérifiées et récentes, par zone ; « pas assez de données » plutôt qu'une rareté inventée. Aucun objectif sur Energy (D6).

## T-036 · Façade « produits » invisible pour l'architecture universelle (P1)
- statut: attente-ilias
- autonomie: ilias
- priorite: 4
- tentatives: 0
- source: Ilias 15/12 (texte 2) — « architecture évolutive, sans casser l'existant »
- branche:
- preuve:
Lecture `d.domaine||"boisson"`, point d'entrée unique, aucune migration. Essai qui prouve que l'app ne change pas d'un pixel. Les autres catégories restent éteintes.

## T-037 · Faire entrer au déploiement les essais remis au vert par T-010
<!-- Créée par le moteur sous le numéro T-031, déjà pris par une tâche réservée à Ilias (vision sociale) : renumérotée T-037 le 22/12/2026 à la fusion de la Vitrine. -->
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- depend: T-010
- source: T-010 (22/12)
- branche: auto/t-037
- preuve: trois passages sur main 1a82ee7 (27/12) : carte-fond 3/3 vert (45 s), recherche-rendu 3/3 vert (22 s), firestore-reseau ROUGE 3/3 (essai en retard sur l'accueil Vitrine → T-045, reste dehors). Contre-épreuves sur app sabotée : carte-fond rouge (2) quand la liste compte un magasin de moins que le bandeau, recherche-rendu rouge (2) quand le retour reconstruit la liste ; mais carte-fond reste VERT quand on retire la garde du défaut A → T-046. Les deux entrent dans pages.yml (étape « Deux essais remis au vert ») ; essai-essais-deployes 75 lancés / 17 dehors. carte-demontee et carte-boisson ne se mesurent que sur un runner → T-047.
firestore-reseau, carte-fond, recherche-rendu sont verts ici depuis T-010 ; carte-demontee y sort en 2 (chargeur non éprouvé sans cdnjs) : vérifier sur un runner qu'une adresse Leaflet cassée le rend rouge, mais dehors dans pages.yml.
Les passer trois fois, puis les brancher un par un et regarder le premier run GitHub (réseau ouvert, cdnjs et gstatic joignables).
carte-boisson sort en 2 ici (Leaflet de cdnjs introuvable) : sa section 7 ne se mesure que sur un runner.

## T-038 · Accueil : « On explore ta zone… » reste affiché pour toujours
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- source: T-018, pilotage/ETATS.md E1 (mesuré le 23/12 : toujours là après 30 s, réseau coupé, zone vide ou muette)
- branche: auto/t-032
- preuve: outils/essai-accueil-zone-vide.mjs — 4/10 avant (6 rouges), 10/10 ×3 après ; branché dans pages.yml. Quatre cas (nearbyPhaseZone) : on cherche vraiment (onde, plafond 45 s si la requête est en vol, 10 s si rien n'est parti) / pas de réseau / recherche échouée / aucun magasin connu ; l'import OSM redessine l'accueil à son échec et à sa fin
Carte « Autour de toi » (renderNearby, état B) : quand la zone a répondu vide et que l'import OpenStreetMap a échoué ou
fini sans rien, dire la vérité (aucun magasin connu ici pour l'instant ; ou pas de réseau) avec une action (« Ajouter un
magasin », « Explorer la carte »). Garder l'onde tant qu'une réponse est vraiment attendue. 10 langues. Essai : zone vide
réseau coupé → plus de « On explore » après la fin de l'import ; zone qui se remplit → les magasins apparaissent.

## T-039 · Carte : le bandeau du bas déborde de l'écran
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- source: T-018, pilotage/ETATS.md E2 (captures fiche-boisson-sans-magasin, carte-zone-vide, 23/12)
- branche: auto/t-039
- preuve: outils/essai-bandeau-carte.mjs rouge avant (19/27 : le toast couvrait le bandeau, fr et de), vert ×3 après (27/27) ; débordement latéral déjà corrigé sur main (sortie Vitrine, 600deac), gardé par l'essai ; porte et contrôle : voir pilotage/etat/
#explore-status est en white-space:nowrap : les messages longs sortent des deux côtés, coupés. Les laisser passer à la
ligne dans une largeur bornée (écran − marges), centrés ; et ne pas l'empiler avec le message « La carte de fond ne
répond pas » (un seul message à la fois, ou l'un au-dessus de l'autre sans chevauchement). Essai : bord gauche ≥ 8 px et
bord droit ≤ 382 px en 390 px, en français et en allemand (phrases plus longues), aucun chevauchement avec un toast.

## T-040 · États vides : textes restés en français dans les autres langues
- statut: fait
- autonomie: auto
- priorite: 2
- tentatives: 0
- source: T-018, pilotage/ETATS.md E3 (mesuré en anglais le 23/12)
- branche: auto/t-040
- preuve: outils/essai-etats-traduits.mjs — 10/37 avant, 51/51 après (6 états × anglais et allemand + 38 modèles de la table)
Liste complète dans pilotage/ETATS.md E3 : recherche (« Aucun résultat », « Proposer en photo » — vérifier TOUS les
appels d'emptyStateHTML), carte et fiche boisson (« Enseigne ▾ », « N magasins ici », « N autour de toi », « 0 magasin · 0 vue
en rayon · voir la fiche »), fiche magasin (« C'est mon magasin », « Ouvert · », « 1 min à pied », « N référencées »).
Commencer par inventorier les phrases recollées (morceau traduit + nombre ou symbole) sur ces écrans. Règle du 13/12 :
partout, dans les dix langues ; l'essai joue chaque état en anglais ET dans une autre langue.

## T-041 · Fiche boisson sans fond de carte : message en double et liste « Chargement… »
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: T-018, pilotage/ETATS.md E4 (capture fiche-boisson sans Leaflet, 23/12)
- branche: auto/t-041
- preuve: outils/essai-fiche-sans-carte.mjs rouge sur main (9/19 : feuille vide, toast en double, rien hors ligne), vert ×3 après (19/19) ; branché dans pages.yml ; contrôle refusé une fois (base hors ligne non traitée), corrigé
Mesure (28/12) : la liste ne se remplissait JAMAIS (exploreLoadStores part des bords de la carte, absente) ; la bulle
« Chargement… » revenait parfois parce que la feuille, posée après l'échec, la rallumait. Corrigé : liste chargée sans
carte (exploreListeSansCarte, même requête, mêmes filtres, rayon 5 km), bulle tenue éteinte, toast de la mini-carte tu
quand la carte Explorer est ouverte (elle dit déjà l'échec). Base injoignable ou muette (8 s) : magasins déjà connus,
sinon « Pas de réseau pour l'instant ». Reste : la mini-carte de la fiche, une fois revenu, est un
rectangle vide sans message (non mesuré, hors de cette tâche).
Leaflet injoignable (première ouverture sans réseau) : « La carte n'a pas pu se charger » au centre ET « Carte
indisponible — vérifie ta connexion » en bas ; la feuille « Magasins autour de toi » dit « Chargement… ». Mesurer d'abord
combien de temps « Chargement… » reste ; attendu : un seul message, et la liste des magasins réellement montrée,
comme l'en-tête le promet (« la liste reste accessible »).

## T-042 · Pluriels « (s) » et « autour de toi » sans position
- statut: a-faire
- autonomie: auto
- priorite: 4
- tentatives: 0
- source: T-018, pilotage/ETATS.md E5 (captures carte et récompenses, 23/12)
- branche:
- preuve:
« 12 magasin(s) autour de toi », « 0 découverte(s) acceptée(s) · 0 confirmation(s) » : accorder selon le nombre (modèles
singulier/pluriel traduits). Position refusée : l'en-tête de la carte ne dit pas « autour de toi ». Inventorier d'abord
les « (s) » affichés à l'utilisateur (hors administration) et les traiter tous.

## T-043 · Fiche d'un magasin inconnu : « 497 référencées »
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: T-018, pilotage/ETATS.md E6 (capture fiche-magasin-vide, 23/12)
- branche: auto/t-043
- preuve: outils/essai-fiche-magasin-honnete.mjs rouge sur main (6/14), vert ×3 après (19/19, dont 5 épreuves ajoutées sur demande du contrôle : solde revenu à 0, ruptures seules, texte de partage) ; branché dans pages.yml ; contrôle indépendant REFUSE d'abord (« personne n'a rien signalé » alors qu'une ligne dit « absente »), corrigé ; second contrôle REFUSE (le bouton Partager envoyait encore « 497 boisson(s) référencée(s) »), corrigé ; essai-etats-traduits 55/55 (nouvelles phrases dans les dix langues)
Historique lu : la liste est voulue (rayonAppliquer, « un rayon probable n'est jamais un stock »). On garde la liste et on
change les mots : « {n} vues ici · {n} à confirmer », et « Personne n'a encore rien signalé ici… aide à vérifier » quand
personne (ni la communauté ni une marque) n'a rien dit. Même vérité sur la feuille de carte (openStoreSheet).
Pas fait : « Voir les N autres boissons » reste en français dans les autres langues (vu au passage, non mesuré par T-040). Code mort exploreShowCard (« {n} boissons référencées », aucun appelant) laissé tel quel.
Un magasin dont personne n'a signalé aucune boisson affiche « Boissons 497 · 497 référencées » et une liste « À confirmer ».
D'abord lire l'historique de cette liste (pourquoi le catalogue est proposé). Si c'est voulu, le dire honnêtement
(« personne n'a encore rien signalé ici · aide à vérifier ») au lieu de « référencées ». Méthode commune si le visuel change.

## T-044 · Carte d'exploration et carte de la fiche : cibles sous 44 px
- statut: fait
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: T-024 (25/12) — essai-parcours-base, mesure « posées sur la carte, hors T-024 » : pins de 20 et 38 px, bouton « En rayon » de 21 px ;
  contrôle indépendant de T-024 : l'en-tête de la carte d'exploration (#explore-map-host) a 11 cibles sur 12 sous 44 px
  (Retour 41, Chasse 41, Chercher 43, pastilles de filtre 31 px) — jamais mesurées : la mesure ne reçoit que l'écran #s-search.
  Sa croix « Effacer la recherche » (#explore-city-clear, 29 px) a été traitée dans T-024.
  Contrôle T-024 (26/12) : la zone de la croix de #s-search mord les 5,6 derniers px du champ ; la ramener (ex. `.searchbox .zt::before{width:max(100%,30px)}`).
- branche: auto/t-044
- preuve: outils/essai-cibles-carte.mjs rouge avant (8 échecs sur 15), vert ×3 après (17/17 : C7-C8 ajoutées après le 1er contrôle, rouges sur 592e952) ; essai-parcours-base 22/22 (mesure la bande désormais) ; essai-cibles-doigt 16/16 et essai-carte-doigt verts ; branché dans pages.yml
FAIT (31/12) : zones de 44 px invisibles (::before, classe .zt) sur l'en-tête, les pastilles (la rangée a pris 7 px de
remplissage repris par ses marges), le « i », « + Magasin », les flèches de bord, le prix de la liste ; champ « ville »
dans un <label> qui déborde de 3 px ; zoom de la carte d'exploration 40 → 44 px, zoom des autres cartes : coins sur les
boutons et zones vers le haut / le bas ; bande d'information : enveloppe transparente qui défile (pointer-events:none,
10 px de marge) autour de la pastille .map-barre-fond, rafraichirLegende remplace la légende là où elle est ; croix de la
recherche : zone ancrée au bord du champ (0 px mordu). Deux flèches de bord collées glissent le long du bord (46 px),
sans passer sous un bouton posé sur la carte.
DÉCISION pins : ils ne grandissent pas. Une zone de 44 px autour d'un point de 20 px mangerait le voisin dans une zone
dense (DESIGN.md : petits points pour tous) ; ouvrir un magasin se fait aussi depuis la liste, à 44 px. Ils restent
mesurés et imprimés par l'essai, jamais exigés.
Contrôle 1 REFUSE (pastille de la bande descendue de 10 px en plein écran par une règle écrite pour l'ancienne
structure ; coins de + et − perdus, la feuille Leaflet posée après app.css gagnait ; garde de clic qui mesurait
l'enveloppe) → corrigés, épreuves C7-C8. Assumé : la zone du « + prix » couvre la distance écrite dessous (pas un
bouton). NON PROUVÉ : le défilement au doigt de la bande sur iPhone (enveloppe pointer-events:none, Chromium ne
simule pas ce geste, ni avant ni après) — à regarder sur un vrai téléphone.
La bande d'information (.map-barre) défile, donc elle rogne toute zone de toucher qui dépasse, et son fond dessiné
interdit de lui ajouter du remplissage visible. Piste : une enveloppe transparente qui défile à l'intérieur de la pastille
(remplissage rendu par ses marges, pointer-events:none sur l'enveloppe), en gardant rafraichirLegende (replaceChild) et le
garde de clic de la carte (20718). Pour les pins : d'abord décider s'ils doivent grandir (densité) ; ne pas manger le voisin.

## T-045 · essai-firestore-reseau en retard sur l'accueil Vitrine
- statut: a-faire
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: T-037 (27/12) — rouge 3 fois sur 3 sur main 1a82ee7
- branche:
- preuve:
Seul contrôle rouge : « accueil peuplé : un magasin témoin visible ». Il cherche « Magasin Temoin » dans #nearby-card,
qui affiche désormais « 3 magasins près de toi · le plus proche à 130 m » (Radar de la Vitrine, e83a17b). L'accueil est
bien peuplé. Mettre l'essai à jour SANS l'affaiblir : vérifier le compte et la distance du plus proche (calculée), ou ouvrir
la feuille du Radar et y lire les noms ; contre-épreuve : cache vidé → rouge. Puis trois verts et entrée dans pages.yml.
(Une première tentative de réécrire ce contrôle a été refusée par le garde-fou de la session le 27/12 : faire valider le
nouveau contrôle par le contrôle indépendant AVANT de le commiter, contre-épreuve à l'appui.)

## T-046 · essai-carte-fond : le scénario A ne rougit plus quand on retire sa garde
- statut: a-faire
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: contre-épreuve de T-037 (27/12)
- branche:
- preuve:
App sabotée (garde « un chargement réseau en vol n'est pas jeté par un repeint en cache » retirée dans exploreLoadStores,
deux lignes) : carte-fond reste TOUT VERT (A : 175 magasins gardés). Soit l'arrivée des horaires ne déclenche plus le
repeint pendant le vol, soit une autre garde couvre le cas. Prouver lequel ; si l'essai ne provoque plus la course, le
réparer pour qu'il la provoque (contre-épreuve rouge exigée).

## T-047 · carte-demontee et carte-boisson : mesurer sur un runner
- statut: a-faire
- autonomie: auto
- priorite: 4
- tentatives: 0
- depend: T-037
- source: T-037 (reste de la tâche)
- branche:
- preuve:
Les deux sortent en 2 ici (cdnjs injoignable). Les brancher sur un run GitHub (réseau ouvert) pour voir s'ils sont verts,
et vérifier qu'une adresse Leaflet cassée rend carte-demontee rouge. Trois verts sur un runner avant d'entrer dans pages.yml.

