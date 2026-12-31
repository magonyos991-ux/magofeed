# ETATS — les écrans vides, d'attente et d'erreur (tour du 23/12/2026, T-018)

Ce que voit une personne quand rien ne va : première ouverture sans réseau, position refusée, quartier sans magasin
connu, recherche qui ne trouve rien, profil sans compte. Mesuré par `node outils/tour-etats.mjs` : 17 états ×
3 variantes (français clair, français sombre, anglais clair), 390×844, réseau coupé, base fabriquée. 51/51 joués.
Images et relevé : `pilotage/etat/tour-etats/` (ignoré par git, se refait en 2 minutes).
Le relevé automatique dit où regarder ; la liste ci-dessous a été écrite en regardant les images.
`outils/essai-etats.mjs` vérifie que chaque défaut a sa tâche et que chaque état cité est joué par l'outil.

## Défauts trouvés (une tâche chacun)

### E1 — L'accueil promet « On explore ta zone… » pour toujours → T-038 (corrigé le 23/12, soir)
États : `accueil-zone-vide`, `accueil-attente`. Quand la zone répond « aucun magasin » ou ne répond pas, la carte
« Autour de toi » dit « On explore ta zone… Magofeed recense les magasins autour de toi. Reviens dans un instant ».
Mesuré : toujours là après 30 s, réseau coupé (l'import OpenStreetMap a échoué, rien ne se remplira). C'est une
promesse fausse : il faut dire ce qui se passe (aucun magasin connu ici / pas de réseau) et proposer une action.

### E2 — Le bandeau du bas de la carte déborde de l'écran → T-039
États : `fiche-boisson-sans-magasin`, `fiche-boisson-zone-vide`, `carte-zone-vide`. `#explore-status` est en
`white-space:nowrap` : « Personne ne vend Lipton Ice Tea Pastèque par ici · « Tous les magasins » pour voir le reste »
et « La recherche des commerces a échoué — réessaie dans un moment » sortent des deux côtés, coupés, illisibles.
Sur la fiche boisson, il passe en plus sous le message « La carte de fond ne répond pas » (deux messages empilés).

### E3 — Textes d'états vides restés en français dans les autres langues → T-040
Mesuré en anglais, en regardant chaque capture (le relevé automatique n'en voit qu'une partie) :
- recherche sans résultat : « Aucun résultat », « Proposer en photo » ;
- carte et fiche boisson : « Enseigne ▾ » (filtre), « 12 magasins ici » (bandeau), « 12 autour de toi » (en-tête),
  « 0 magasin · 0 vue en rayon · voir la fiche » (en-tête de la fiche boisson) ;
- fiche magasin : « C'est mon magasin », « Ouvert · Mo-Su… », « Google Maps · 1 min à pied », « 497 référencées ».
Plusieurs sont des morceaux traduits recollés à un nombre ou un symbole (« Enseigne » + « ▾ », « min à pied ») : la table
a la clé, la phrase affichée ne la trouve pas. Règle d'Ilias du 13/12 : « chaque mot doit être traduit ».
**Corrigé le 25/12 (T-040)**, en anglais et en allemand : outils/essai-etats-traduits.mjs. Restent hors de T-040 : le type de
magasin brut (« nightshop », « superette », une donnée, pas une phrase) et les « (s) » (T-042).

### E4 — Fiche boisson sans fond de carte : le même message deux fois, et une liste « Chargement… » → T-041
État : `fiche-boisson-*` quand Leaflet n'arrive pas (première ouverture sans réseau). Au centre « La carte n'a pas pu
se charger », en bas le message « Carte indisponible — vérifie ta connexion » (deux fois la même chose), et la feuille
« Magasins autour de toi » affiche « Chargement… » (mesuré à 1,8 s) alors que l'en-tête dit « la liste reste accessible ».
**Corrigé le 28/12/2026 (T-041)** : liste remplie sans carte, un seul message, bulle éteinte.

### E5 — « (s) » et « autour de toi » sans position → T-042
« 12 magasin(s) autour de toi » (liste de la carte), « 0 découverte(s) acceptée(s) · 0 confirmation(s) »
(Récompenses) : les pluriels se calculent, ils ne s'écrivent pas entre parenthèses. Position refusée : l'en-tête de la
carte dit quand même « 12 autour de toi ».

### E6 — Un magasin dont personne n'a rien dit affiche « 497 référencées » → T-043
État : `fiche-magasin-vide` (night shop sans aucune boisson connue, sans enseigne). La fiche annonce « Boissons 497 »,
« 497 référencées » et liste Coca-Cola, Coca-Cola Zéro… « À confirmer ». [déduit] C'est sans doute le catalogue proposé
à confirmer ; mais « référencées » laisse croire que le magasin les a. À vérifier dans l'historique de la fiche avant de
changer quoi que ce soit.
**Corrigé le 31/12 (T-043)** : « 497 à confirmer » + « Personne n'a encore rien signalé ici… aide à vérifier ».

## Vus, rien à redire
`demarrage-1s`, `demarrage-4s` (l'accueil est là en 1 s, catalogue compris) ; `accueil-sans-position` (« Activer ma
position », clair) ; `recherche-vide` (populaires) ; `profil-invite` ; `messages-vides`, `amis-vides` (« Tu es hors
ligne », honnête) ; `activite-vide` (« Rien pour l'instant » + explication) ; `recompenses` ; `carte-sans-position`
(hors textes, voir E3, E5 ; sur une capture, un pin fabriqué recouvre le bouton « + » du zoom : non retenu, à revoir
avec de vrais magasins). Le mode sombre ne montre aucun texte illisible sur ces états.

## Pas regardé (à faire au prochain tour, pas de tâche inventée)
Erreurs serveur réelles (connexion, paiement, envoi de photo), caméra refusée au scan, écrans commerçant et
administration, arabe (sens de lecture) sur ces états.
