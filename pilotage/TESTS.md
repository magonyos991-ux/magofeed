# TESTS — couverture et derniers résultats réels

Régénérer : `node outils/moteur/batterie.mjs --tous` (≈ 1 h ici) ou sans option pour les essais du déploiement.
Trois verdicts : **VERT**, **ROUGE** (l'app ou l'essai a un défaut), **NON MESURÉ** (l'essai dit lui-même qu'il n'a rien pu mesurer).
Ne jamais compter un « non mesuré » comme vert.

## Mesure du 22/12/2026 (T-010) : les sept rouges hors déploiement
Passés un par un sur main (c7c6ea5), puis sur la branche. **Aucun n'était un défaut de l'app.** Après : 4 verts, 3 « non mesuré » honnêtes.

| Essai | Avant | Cause prouvée | Après |
|---|---|---|---|
| nutrition-regles | rouge (ENOENT) | essai : cache écrit dans le /tmp d'une session de novembre ; outil réseau par nature | non mesuré (2) sans réseau |
| carte-demontee | rouge, 9 | conteneur (cdnjs ENOTFOUND) + essai : la copie npm de Leaflet n'a pas l'empreinte de cdnjs, aucun repli | non mesuré (2) : 19 contrôles de la course verts sur la copie locale, **chargeur de l'app non éprouvé ici** (repli seulement si cdnjs injoignable ; jamais sur empreinte différente — mutant du contrôle indépendant) |
| firestore-reseau | rouge, 1 | conteneur : gstatic refusé (403), SDK absent | vert (SDK local) |
| retour | rouge, 2 | conteneur : même cause, le module Firebase ne tournait pas | vert (SDK local) |
| carte-boisson | délai 240 s | conteneur + essai : 30 ouvertures × 30 s sans Leaflet ; un contrôle exigeait le voile gris refusé le 12/12 | non mesuré (2) en 35 s |
| carte-fond | plantage | essai en retard sur le design : 0 gros pin, 8 points au zoom 17 | vert |
| recherche-rendu | intermittent | essai : mergeCatalog 90/151/95 ms contre un seuil de 150 ; splash x4 déclaré « note » mais compté | vert 3/3 |

Pour mesurer firestore-reseau, retour et demarrage-leger ici : `firebase@10.12.2` et esbuild dans la commande d'installation de CYCLE.md.

## Mesure du 21/12/2026 (T-008) : ce qui sortait par le service worker
Un mandataire compteur devant chaque outil à navigateur qui ne bloquait pas le service worker (37 essais, 2 outils), deux passages :
service worker libre, puis bloqué. **38 le laissaient naître** (repetition-commercant non mesuré : firebase-tools absent).
**13 tentaient alors de vraies requêtes** que `page.route` ne voyait pas : controle-avant-mise-en-ligne et affirmations (58 chacun),
bouton-carte, carte-demontee, carte-doigt, chinois, entete-traduite, entree-catalogue, fiche-sans-reponse, navigateur (82),
nutrition-hors-ligne, photo-tap (83), recherche-rendu (272) ; plus essai-retour, qui laisse le réseau ouvert exprès.
Vers images.openfoodfacts.org, cdnjs et une tuile ; **aucune vers Firebase par cette voie**.
Bloqué : ces sorties tombent à zéro, aucun verdict ne change sauf amorcage et service-worker, qui en ont besoin (« allow »).
Reste, sans rapport avec le service worker et non expliqué : une requête isolée vers world.openfoodfacts.org
(signalement) ou nominatim (chargement, recherche-rendu). photo-tap entre au déploiement : 61 essais lancés, 14 dehors.

## Mesure du 20/12/2026 (T-004) : qui entre au déploiement
Les 41 essais hors pages.yml, passés un par un sur main (ca2168b), puis les verts deux fois de plus.
**32 verts trois fois sur trois. 28 sont entrés, 26 restent dans pages.yml** (≈ 2 min de plus mesurées ici ; sur GitHub, vert-merite et parcours-base
pas encore vus). Pages.yml lançait alors 59 essais ;
15 restaient dehors, chacun nommé dans pages.yml avec sa raison (ligne « dehors: »). `essai-essais-deployes` rougit si un
nouvel essai n'est ni lancé ni expliqué. **Mesuré ici, réseau extérieur refusé** : la tenue sur un runner GitHub
(réseau ouvert, Leaflet par cdnjs, TZ=UTC) est déduite ; le premier run de pages.yml sur main est la vraie mesure.

| Dehors | Pourquoi |
|---|---|
| captures-ecrans | vert, mais 98 s pour l'outil du moteur, pas l'app ; ne coupe pas images.openfoodfacts.org (déduit : le proxy a refusé ~18 requêtes vers ce site pendant la batterie) |
| carte-doigt, leaflet-local | verts ici, mais exigent leaflet dans node_modules, que le job de pages.yml n'installe pas |
| service-worker | vert 3/3 ici, **rouge au premier run GitHub** (20/12) : ERR_PROXY_CONNECTION_FAILED vers 127.0.0.1 via son proxy mort ; ressorti |
| nutrition-par-nom | outil de mesure, pas un essai : 90 vraies requêtes à search.openfoodfacts.org (~100 s sur GitHub), ne sort jamais en échec ; son « vert » ici était 90/90 erreurs réseau, donc un non mesuré |
| amorcage, demarrage-leger | non mesurés ici (firebase-tools/gstatic absents du conteneur ; SDK local) |
| carte-boisson, carte-demontee, firestore-reseau, nutrition-regles | expliqués par T-010 (22/12), voir plus haut |
| carte-fond | rouge : `getBoundingClientRect` d'un gros pin absent au zoom 17 ; cause supposée (piles du 12/12), à prouver → T-010 |
| recherche-rendu | rouge au 1er passage, vert seul juste après : intermittent → T-010 |
| zone-reelle | interroge la vraie base, par nature |

Au passage : essai-chasse-portee, essai-fiche-magasin, essai-alerte-trouvee et essai-identite lisaient le dossier courant ; ils passent par outils/racine.mjs.

## Mesure du 11/12/2026, conteneur cloud, sur le code de main (a856f53)
**61 essais dans outils/. 46 verts.** Les 15 autres, classés par cause après relecture et rejeu :

| Essai | Verdict | Cause | Suite |
|---|---|---|---|
| carte-fiche, carte-fond, carte-regroupement, horaires-zone, retour | non mesuré | Leaflet sur cdnjs bloqué ici ; ils n'utilisent pas la copie locale | T-009 |
| carte-doigt | **vert** au rejeu | utilise la copie locale de Leaflet une fois installée | — |
| demarrage-leger | non mesuré | demande esbuild + le SDK Firebase (gstatic bloqué) | T-009 |
| amorcage | non mesuré (1 scène) | émulateur Firestore absent (téléchargement bloqué) | limite du conteneur |
| site-allege | rouge | gstatic bloqué, connu depuis le 05/12 | limite du conteneur |
| zone-reelle | rouge | interroge la vraie base (firestore.googleapis.com) | essai réseau par nature |
| recherche-rendu, fiche-sans-reponse | **vert** au rejeu | faux rouges : deux batteries en parallèle se disputaient un port fixe | ne jamais lancer deux batteries à la fois |
| nutrition-regles | rouge | **défaut d'essai** : lit un fichier temporaire d'une ancienne session (`/tmp/claude-0/.../off-hits.json`) | T-010 |
| carte-demontee | rouge | « Leaflet non chargé », 9 contrôles en échec | T-010 |
| firestore-reseau | rouge | 1 contrôle en échec | T-010 |
| carte-boisson | délai (240 s) | ne finit pas | T-010 |

**Au déploiement (pages.yml), 28 essais** : 25 verts, `site-allege` rouge (préexistant), `retour` et `carte-fiche`
non mesurés ici — ils tournent sur GitHub, qui a le réseau.

## Horaires (T-026) — référence avant/après de T-027 à T-030
**Couverture des magasins : NON MESURÉE** (15/12/2026). La base est injoignable depuis les sessions du moteur ; voir T-026.
L'outil est prêt : `outils/mesurer-horaires.mjs` (lecture seule, code 2 et aucun chiffre si la lecture est incomplète).
Seul chiffre réel à ce jour, sur le fichier et pas sur les magasins : `data/horaires-osm-be.json` (récolte du 14/12) porte
41 024 horaires, dont 675 (1,6 %) que l'app ne sait pas lire (« sur rendez-vous »…).

## Ce qui n'est couvert par aucun essai automatique
Mesuré par recherche des noms de fonctions dans les essais (indicatif, pas une preuve d'absence) :
- connexion / déconnexion (`signOut`), suppression de compte de bout en bout (seul son message est éprouvé, T-001) ;
- scanner de codes-barres sur une vraie caméra, reconnaissance IA (`identifyDrink`, `identifyFridge`) ;
- système d'amis, classement (`leaderboard`), installation PWA (`beforeinstallprompt`).

## Ce qui ne se teste que sur un vrai appareil
Caméra et scan, notifications push, installation sur l'écran d'accueil, mémoire de l'iPhone sur une longue session,
GPS en mouvement. Le moteur les liste ; c'est Ilias qui les valide.
