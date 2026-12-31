# PROGRESS — où on en est

Aucun pourcentage : des faits datés. Le dernier cycle est en haut.

## 31/12/2026 (soir) — les boutons des cartes se touchent mieux au pouce (T-044)
- **Changé dans l'app** : sur la grande carte des magasins et sur la carte de la fiche, chaque bouton (retour, recherche,
  pastilles « Ouvert », « Distance »…, « En rayon », + et −, flèches de bord, « + prix ») répond à un doigt sur 44 px,
  la taille conseillée par Apple. Le dessin ne change presque pas (seuls + et − de la grande carte prennent 4 px).
  La croix « Effacer » de la recherche n'efface plus quand on touche tout au bout du texte.
- Mesure : essai-cibles-carte rouge sur main (8 échecs sur 15), vert ×3 après (17/17) ; branché au déploiement.
- Non prouvé : faire défiler au doigt la bande « 2 en rayon · En rayon » quand elle déborde (à vérifier sur iPhone).
- Pas fait, voulu : les pins ne grandissent pas (ils se mangeraient entre voisins), décision écrite dans T-044.

## 31/12/2026 — un magasin inconnu ne dit plus « 497 référencées » (T-043)
- **Changé dans l'app** : sur la fiche d'un magasin, le compte dit « 2 vues ici · 495 à confirmer » au lieu de
  « 497 référencées ». Quand personne n'a encore rien signalé, une phrase le dit et invite à vérifier ; la liste reste.
  Même chose sur la petite feuille qui s'ouvre depuis la carte. Traduit dans les dix langues.
- Mesure : essai-fiche-magasin-honnete rouge sur main (6/14), vert ×3 après (19/19) ; branché au déploiement. Le texte du bouton « Partager » ne compte plus que les boissons vues.
- Pas fait : « Voir les N autres boissons » n'est pas traduit (vu au passage).

## 28/12/2026 — sans fond de carte, la liste des magasins s'affiche (T-041)
- **Changé dans l'app** : quand la carte ne peut pas se charger (pas de réseau à la première ouverture), la liste des
  magasins sous la carte se remplit vraiment, comme l'en-tête le promet ; avant, elle restait vide pour toujours.
  Un seul message d'échec au lieu de deux, et plus de bulle « Chargement… » qui ne finit jamais.
- Sans réseau du tout : les magasins déjà connus, sinon « Pas de réseau pour l'instant » (jamais « Aucun magasin »).
- Mesure : essai-fiche-sans-carte rouge sur main (9/19), vert ×3 après (19/19) ; branché au déploiement.
- Pas fait : en revenant à la fiche, la petite carte reste un rectangle vide sans message (non mesuré).

## 27/12/2026 — deux essais de plus gardent chaque mise en ligne (T-037)
- **Changé dans l'app** : rien à l'écran. Deux contrôles de plus tournent avant chaque mise en ligne : la carte qui se
  met à jour toute seule ne fausse pas le nombre de magasins, et revenir d'une fiche ne fait pas perdre sa place dans la liste.
- Mesure : carte-fond 3/3 vert, recherche-rendu 3/3 vert ; chacun rouge contre une app sabotée exprès.
- Pas fait : essai-firestore-reseau, rouge 3/3 (il cherche un nom que l'accueil Vitrine n'affiche plus) → T-045 ;
  une partie de carte-fond ne voit pas le défaut qu'elle garde → T-046 ; carte-demontee / carte-boisson → runner, T-047.
- Premier run GitHub avec ces deux essais : vu au déploiement de ce cycle (voir journal).

## 26/12/2026 — T-024 repris et mis en ligne
- Porte PASSE sur la branche reprise, contrôle indépendant ACCEPTE, livré par livrer.mjs.
- Réserve du contrôle : la zone de la croix « Effacer » mord 5,6 px au bout du champ de recherche → T-044.

## 25/12/2026 (soir) — les petits boutons se touchent au pouce (T-024) — PRÊT, PAS ENCORE EN LIGNE
- **Changé dans l'app** : les pastilles de catégorie, les coeurs des cartes, la croix « Effacer la recherche », les tris
  de la fiche (Proche, Ouvert, Fiable, Filtres), l'avatar, les icônes d'en-tête et « Y aller » réagissent désormais à un
  appui un peu à côté de leur dessin (zone de 44 px, la taille de doigt d'Apple). Rien ne bouge à l'écran : 12 captures à 0 %, dont la vraie fiche boisson (l'outil
  capturait jusqu'ici la carte à sa place).
- Effet voulu, à savoir : après la croix « Effacer », le curseur reste dans le champ vide (comme la croix d'iOS).
- Mesure refaite : on mesure ce que le doigt atteint, pas la boîte. Avant : 34 / 23 / 14 cibles sous 44 px (accueil /
  recherche / fiche). Après : 0 / 0 / 0 sur 93.
- Pas en ligne : cycle arrêté à 3 essais (deux contrôles refusés puis corrigés, puis porte rouge sur essai-retour,
  instable ici et rouge aussi sur main). Branche auto/t-024 ; reprise au prochain cycle.
- Pas fait : ce qui est posé sur la carte (pins, bouton « En rayon ») et l'en-tête de la carte d'exploration
  (Retour, Chasse, pastilles de filtre ; pas encore mesuré) → T-044. Sa croix « Effacer » est faite.

## 25/12/2026 (matin) — les écrans vides parlent la langue choisie jusqu'au bout (T-040)
- **Changé dans l'app** : en anglais, en allemand (et les huit autres langues), plus de mots français restés sur la
  recherche sans résultat (« Aucun résultat », « Proposer en photo »), la carte (« Enseigne ▾ », « Distance ▾ » en
  allemand, « ouvert · 1 boissons » dans la liste), la fiche boisson (« 0 magasin · 0 vue en rayon · voir la fiche ») et
  la fiche magasin (« Ouvert · », « 1 min à pied », « C'est mon magasin », « 497 référencées »). En français, rien ne change.
- Les phrases recollées (nombre + mot + « s ») sont devenues des phrases entières de la table, au singulier et au
  pluriel (nouvelle aide trUn dans data/textes.js) : aucun « (s) » ajouté.
- Pas fait : le type de magasin brut (« nightshop », « superette ») vient des données, pas d'une phrase ; « (s) » = T-042.
- Avant : essai-etats-traduits 10/37. Après : 51/51.

## 24/12/2026 (soir) — le message court ne cache plus le bandeau du bas de la carte (T-039)
- **Changé dans l'app** : sur la carte, quand un petit message apparaît (par exemple « La carte de fond ne répond pas »),
  il se pose au-dessus du bandeau du bas et du bouton « + Magasin » au lieu de les recouvrir. Quand le bandeau n'est pas là, rien ne change.
- Le bandeau qui sortait de l'écran des deux côtés était déjà corrigé (arrivé sur main avec la sortie Vitrine) : mesuré
  ici à 12 → 378 px sur 390, en français et en allemand, phrase la plus longue comprise.
- Avant : essai-bandeau-carte 19/27 (8 chevauchements). Après : 27/27, trois fois sur trois.

## 23/12/2026 (soir) — l'accueil ne promet plus « On explore ta zone » pour rien (T-038)
- **Changé dans l'app** : quand aucun magasin n'est connu autour de toi, la carte « Autour de toi » de l'accueil ne dit
  plus « On explore ta zone… Reviens dans un instant » pour toujours. Elle garde l'onde tant que l'app cherche vraiment,
  puis dit ce qui se passe : « Pas de réseau pour l'instant », « La recherche des magasins n'a pas abouti » ou « Aucun
  magasin connu ici pour l'instant », avec un bouton « Ajouter un magasin » à côté de « Explorer la carte ». Dix langues.
  Si un ou deux magasins sont connus, ils s'affichent au lieu d'une attente.
- Avant : essai-accueil-zone-vide 4/10. Après : 10/10, trois fois sur trois ; branché dans pages.yml.

## 23/12/2026 (matin) — tour des écrans vides, d'attente et d'erreur (T-018)
- **Changé dans l'app** : rien, rien à voir sur l'iPhone. Ce cycle a regardé les écrans que personne ne regarde.
- `outils/tour-etats.mjs` joue 17 états (première ouverture sans réseau, zone sans magasin, position refusée, recherche
  sans résultat, profil sans compte…) en français clair, sombre et en anglais : 51/51 captures.
- 6 défauts trouvés, une tâche chacun (T-038 à T-043, liste dans pilotage/ETATS.md) : l'accueil dit « On explore ta
  zone… » pour toujours ; le bandeau du bas de la carte déborde de l'écran ; des textes restent en français en anglais ;
  la fiche boisson sans carte dit deux fois la même chose ; des « (s) » à la place des pluriels ; un magasin inconnu annonce « 497 référencées ».
- Contrôle indépendant : REFUSE d'abord (liste du français restant incomplète, « magasin vide » qui n'en était pas un) ; corrigé.
- Avant : essai-etats 1/5 (ni liste ni outil). Après : 10/10 ; branché dans pages.yml.

## 22/12/2026 (soir) — la liste et la carte disent la même chose de chaque magasin (T-017)
- **Changé dans l'app** : sur la carte d'une boisson, la liste qui glisse sous la carte dit maintenant pour chaque
  magasin s'il l'a (✓ vert), s'il l'a peut-être (? orange) ou s'il ne l'a pas (✕ rouge), avec les mêmes mots que la
  fiche, et met en tête ceux qui l'ont. Avant, elle ne disait rien et mettait en tête le plus proche, même vide.
- Corrigé au passage : une confirmation de plus d'un mois était orange dans la liste mais verte sur les cartes ; un
  magasin du catalogue que des gens disent vide était vert dans la liste. Maintenant un seul statut, partout.
  Les pastilles de la fiche restaient en français dans les dix autres langues : traduites.
- Avant : essai-liste-carte-statuts 6/18. Après : 19/19, trois fois sur trois ; branché dans pages.yml.

## 22/12/2026 (matin) — sept essais rouges expliqués, aucun défaut de l'app (T-010)
- **Changé dans l'app** : rien, rien à voir sur l'iPhone. Les contrôles disent maintenant la vérité dans le conteneur du moteur.
- Chaque rouge classé, preuve à l'appui : réseau du conteneur (cdnjs introuvable, gstatic refusé), essais en retard sur
  le design du 12/12 (gros pins devenus points, voile gris refusé par Ilias), mesures de temps bruitées comptées comme verdicts,
  un chemin temporaire d'une vieille session. SDK Firebase construit en local pour les essais (outils/sdk-local.mjs).
- Avant : 1 vert sur 7 (5 rouges, 1 coupé au délai). Après : 4 verts (recherche-rendu 3 fois sur 3), 3 « non mesuré » honnêtes (dont carte-demontee : la carte est éprouvée, le chargeur de l'app ne l'est pas sans cdnjs).
- Contrôle indépendant : REFUSE d'abord (le repli Leaflet de carte-demontee rendait vert une adresse de Leaflet cassée dans l'app) ; corrigé.
- Pas fait : les faire entrer au déploiement (T-037, créée sous le numéro T-031 déjà pris).

## 21/12/2026 (matin) — les essais ne sortent plus sur Internet en cachette (T-008)
- **Changé dans l'app** : rien à voir sur l'iPhone. Les contrôles d'avant mise en ligne ne dépendent plus d'Internet là où
  ils croyaient l'avoir coupé.
- Mesure d'abord : 38 outils laissaient naître le service worker, 13 envoyaient par lui des requêtes que l'essai croyait
  refuser (jusqu'à 272), vers Open Food Facts, cdnjs ou une tuile. Aucune vers la base.
- Une seule règle au lieu de 38 corrections : outils/navigateur.mjs le bloque par défaut. Avant : essai-sans-service-worker
  4 échecs sur 6. Après : 6/6, trois fois sur trois. essai-photo-tap, dehors pour cette raison, entre au déploiement (61 essais).

## 20/12/2026 (soir) — 26 essais de plus gardent chaque mise en ligne (T-004)
- **Changé dans l'app** : rien à voir sur l'iPhone. Avant chaque mise en ligne, 59 essais tournent au lieu de 32
  (dont le parcours complet « chercher une boisson → y aller → confirmer »). Un défaut qu'ils attrapent bloque la mise en ligne.
- Mesure : les 41 essais dehors passés 3 fois ; 32 verts 3/3, 28 entrés (les 4 autres : outillage absent du déploiement, ou service worker non coupé).
  Mesuré dans le conteneur ; sur GitHub, c'est déduit : le premier déploiement le dira. 15 restent dehors, chacun avec sa raison écrite dans pages.yml. Avant : essai-essais-deployes, 42 essais sans décision. Après : 0.
- Premier run sur GitHub : essai-service-worker rouge (ERR_PROXY_CONNECTION_FAILED), le site n'a pas été mis à jour ; essai ressorti aussitôt.
  Le contrôle a aussi fait ressortir nutrition-par-nom (vraies requêtes réseau, ~100 s, ne rougit jamais).
- Deux rouges nouveaux, ajoutés à T-010 : carte-fond et recherche-rendu (intermittent).

## 19/12/2026 (matin) — sans réseau, les magasins gardés s'affichent tout de suite (T-021)
- **Changé dans l'app** : sans réseau (métro, cave, mode avion), les magasins déjà gardés sur le téléphone apparaissent
  dès l'ouverture, et la carte « Autour de toi » les montre. Avant, l'app attendait 6 secondes en disant « On explore ta
  zone… », et la carte de l'accueil restait sur ce message même après. En mode avion, « Mode hors-ligne » s'affiche tout
  de suite ; avec du réseau qui ne répond pas, seulement après 6 s (le serveur a sa chance).
- Corrigé au passage : un serveur qui ne répond pas effaçait les magasins gardés de l'écran. Il ne les efface plus.
- Avant : essai-magasins-hors-ligne 5 échecs sur 9, premier magasin à 6,3 s. Après : 10/10 trois fois sur trois (437 ms) ;
  branché dans pages.yml. essai-parcours-base : 21/21.

## 18/12/2026 (soir) — le rond « i » de la carte ne passe plus sous les filtres (T-020)
- **Changé dans l'app** : sur la carte des magasins, le petit rond « i » (ce que veulent dire les couleurs) et le haut de
  la liste des magasins se posent toujours juste sous les filtres, même quand l'en-tête grandit après l'ouverture
  (filtres dessinés en retard, police, titre long sur deux lignes, iPhone tourné). Avant, ils restaient 20 à 30 px trop haut.
- Avant : essai-rond-legende 11/19 (131 px posés pour 153 px réels dès l'ouverture). Après : 19/19, trois fois sur trois ; branché dans pages.yml.

## 18/12/2026 (matin) — le dessin des boissons sans photo officielle (T-016)
- **Changé dans l'app** : les 272 boissons qui n'ont pas de photo (et toutes les découvertes de la communauté) ont un
  dessin refait : la bonne forme (brique pour les jus et laits, bouteille pour les eaux, sports et thés glacés, canette
  fine pour l'énergie), un contenant large, et une étiquette blanche où la marque, le parfum et le vrai volume se lisent.
  Dans la carte de boisson, le nom passe de 4-9 px à environ 20-26 px. Police maison, aucun logo imité.
- Avant : essai-dessin-generique rouge (11 rouges sur 17). Après : 17/17, trois fois sur trois, aussi en police de repli.
- Les 20 gabarits de marque (Arizona, Ciao, Ramune…) n'ont pas bougé d'un caractère : l'essai le vérifie.

## 16/12/2026 (matin) — les messages avec un nom ou un nombre sont traduits (T-002)
- **Changé dans l'app** : les petits messages du bas (« Rattaché à … · +3 pts », « 2 boissons ajoutées à … », « Déjà
  scanné : … », « Badge … débloqué ! », test de notification, échec de paiement) sortent entièrement dans la langue
  choisie. Avant, dès qu'un nom ou un nombre s'y glissait, ils restaient en français dans les dix autres langues.
- Corrigé au passage, en français aussi : un magasin nommé « Fruits & Cie » s'affichait « Fruits &amp; Cie ».
- Avant : essai-toast-a-trous, 39 messages en défaut. Après : 0, et 29 gestes joués en vrai dans les dix langues.
- Contrôle indépendant : REFUSE d'abord (la connexion Google restait en français en chinois) ; corrigé, avec 21 autres
  messages sans chinois, et l'essai vérifie maintenant toutes les phrases des messages.
- Pas fait : 95 morceaux de phrase hors table (une partie est à l'administration), dont les notifications d'amitié.

## 15/12/2026 (soir) — horaires : l'outil de mesure est prêt, la mesure attend un accès (T-026)
- **Changé dans l'app** : rien, rien à voir sur l'iPhone.
- `outils/mesurer-horaires.mjs` compte les magasins belges par origine de l'horaire (certifié, autre, fichier OpenStreetMap,
  aucun) et par enseigne. Essai sur données fabriquées : 0/18 sans l'outil, 31/31 après.
- Contrôle indépendant : REFUSE d'abord (les fiches en double, que l'app fusionne, étaient comptées deux fois) ; corrigé.
- **Pas fait : la mesure.** Le réseau des sessions refuse la base (`firestore.googleapis.com`). Tâche en `attente-ilias`.

## 15/12/2026 (matin) — confirmer sans réseau ne se perd plus (T-025)
- **Changé dans l'app** : au fond d'un magasin sans réseau, confirmer, signaler une rupture, ajouter une boisson ou noter
  un prix est gardé sur le téléphone et envoyé au retour du réseau (ou à la prochaine ouverture), une seule fois, avec
  l'heure d'origine. Le message ajoute « pas de réseau, envoyé plus tard », dans les onze langues.
- Avant : essai-envoi-hors-ligne 24 échecs sur 39. Après : 42/42.
- Limites : gardé 7 jours au plus ; les découvertes (boissons inconnues), photos et messages ne sont pas concernés.
  Si l'app est fermée pile entre l'envoi et l'accusé du serveur, un « +1 » peut compter deux fois (rare, accepté).

## 14/12/2026 (soir) — « Y aller » : les deux boutons répondent enfin (T-023)
- **Changé dans l'app** : sur la fiche d'une boisson, après « Y aller », la barre d'onglets du bas se retire pendant que
  la carte est en plein écran. « Annuler » et « Google Maps » ne sont plus cachés dessous : le doigt les atteint.
  Le carré noir vide du bandeau porte maintenant une flèche ; les boutons + / − de la carte ne dépassent plus du bandeau.
- Avant : essai-parcours-base 2 ECHEC sur 19 (les deux boutons « sous nav », un carré vide). Après : 19/19.

## 13/12/2026 (soir) — accueil : « Près de toi maintenant » (T-014)
- **Changé dans l'app** : sur l'accueil, la carte « Autour de toi » montre d'abord les boissons confirmées en rayon à
  moins de 1 km (nom, magasin, distance, « vu hier »…), une par boisson, la plus proche d'abord ; un tap ouvre sa fiche.
  Rien de confirmé tout près : la carte reste comme avant. Traduit dans les dix langues.
- Avant : essai-pres-de-toi rouge (6/27). Après : 28/28, trois fois sur trois ; branché dans pages.yml.
- Contrôle indépendant : REFUSE d'abord (un nom de magasin piégé injectait du code via l'étiquette d'accessibilité), corrigé (attr) et verrouillé par l'épreuve 7.

## 13/12/2026 — le pop des pins, partout (T-012, demande d'Ilias)
- **Changé dans l'app** : tous les marqueurs de magasin (points de ville et de quartier, points de rue, gros pins, piles,
  sur la carte Explorer, la fiche boisson et le choix de magasin) font le même pop ; ceux déjà à l'écran ne le rejouent
  plus quand la carte se reconstruit.
- Avant : essai-pop-partout rouge (15 contrôles). Après : vert ×3 ; piles, regroupement, carte-fiche, carte-doigt, parcours-base verts.

## 12/12/2026 (soir) — cycle T-011 : le parcours de base joué de bout en bout
- **Changé** : `outils/essai-parcours-base.mjs` joue le trajet d'une vraie personne, réseau coupé, magasins fabriqués :
  ouverture (cache vide puis plein) → taper « Rockstar Punch » → suggestion → carte → fiche → magasin vert le plus proche
  → « Y aller » (chemin tracé) → « C'est exact ? » → Oui → prix → OK → retour à la recherche.
- Avant : aucun essai de ce trajet. Après : 17/17 vert, 3 fois sur 3, 0 erreur JavaScript.
- **Cinq accrocs mesurés, devenus tâches** : T-021 (6 s d'attente hors ligne), T-022 (distance du cache sur la fiche),
  T-023 (boutons de l'itinéraire sous la barre d'onglets), T-024 (cibles < 44 px), T-025 (confirmation hors ligne perdue).
- Aucun changement de l'app elle-même : rien à voir sur l'iPhone.

## 12/12/2026 (matin) — cycle T-003 : captures avant/après
- **Changé** : `outils/captures-ecrans.mjs` capture 6 écrans × clair/sombre (branche et `--avant <commit>`), différence en pixels, rapport.md.
- Avant : aucun outil, l'essai rouge. Après : essai-captures-ecrans 13/13, 3 fois sur 3 (même code ≤ 0,12 % ; couleurs inversées 99,7 %).
- Contrôle indépendant : REFUSE d'abord (carte à 0,28 % sous charge, délai fixe ; `--sortie=.` aurait vidé le dépôt), puis encore (rond « i » de la carte décalé de 30 px d'un passage à l'autre : vrai défaut de l'app, mesure unique de l'en-tête → T-020). Corrigés côté outil.
- Aucun changement de l'app elle-même : rien à voir sur l'iPhone.

## 11/12/2026 (soir) — cycle T-009 : la carte devient mesurable par le moteur
- **Changé** : les cinq essais de carte lisent Leaflet dans node_modules (bonne version seulement) avant cdnjs.
- Avant : 0/5 mesurés ici. Après : 5/5 mesurés, 4 verts. essai-retour rouge sur 3 contrôles Firebase (gstatic bloqué ici) → T-010.
- Branche `auto/t-009`, porte PASSE, contrôle ACCEPTE. Aucun changement de l'app elle-même : rien à voir sur l'iPhone.

## 11/12/2026, soir — tout est en ligne
- Ilias a demandé que je fusionne moi-même : PR #28 (moteur), #29 (T-001), #30 (T-009, premier cycle planifié réel,
  20h36) fusionnées dans main en avance rapide (a626746). Porte contre main : PASSE 26/28 ; déploiement GitHub Pages : succès.
- Les cycles partent désormais de main (pilotage/ y est).
- Direction d'animation validée (pop sans vibration ; zones denses = points discrets + piles) → T-012, T-013.
- 22h31 : Ilias veut « tout solo ». Mise en ligne automatique par livrer.mjs (porte PASSE + contrôle ACCEPTE sur le même code).
  Le contrôle indépendant a d'abord REFUSÉ livrer.mjs (5 défauts, dont 2 contournements prouvés) : tous corrigés avant livraison.
- La veille catalogue hebdo passe désormais par la porte et livrer.mjs (modifiée avec l'accord d'Ilias).
- Six tâches de design ajoutées (T-014 accueil en premier).

## 11/12/2026 — mise en place du système autonome
**Fait (mesuré)**
- Mémoire permanente `pilotage/` (ce dossier) ; CLAUDE.md pointe dessus.
- Moteur : `choisir.mjs` (refuse si éteint, en pause, budget du jour atteint ; reprend une tâche coupée),
  `porte.mjs` (juge une branche ; rejoue les rouges sur la base), `batterie.mjs` (VERT / ROUGE / NON MESURÉ),
  `journal.mjs`. Livré **éteint** (`actif: false`).
- Audit : batterie complète (61 essais, 46 verts, 15 classés — voir TESTS.md), contrastes AA ok, 0 erreur JS
  sur le parcours de base, ESLint et contrôles de livraison verts.
- **Premier cycle réel, T-001** (suppression de compte non traduite) : essai rouge avant (4 épreuves), vert après
  ×3 ; porte PASSE ; contrôle indépendant REFUSE puis ACCEPTE après correctif ; branche `auto/t-001`.
- Le cycle a trouvé et corrigé **trois défauts du moteur lui-même** (base introuvable → repli silencieux ;
  plantage au rejeu ; « non mesuré » compté rouge).

**Pas fait**
- Cycles planifiés : attendent le oui d'Ilias (consomment son quota d'abonnement).
- Captures avant/après (T-003), Studio (T-007).

**Décisions attendues d'Ilias** : voir DECISIONS.md « En attente ».
