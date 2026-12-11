# BACKLOG

Lu par `outils/moteur/choisir.mjs`. **Format strict** : chaque tâche commence par
`## T-NNN · titre` puis des lignes `- champ: valeur`.
- `statut` : a-faire | en-cours | a-valider (branche poussée, attend Ilias) | fait | bloque | attente-ilias
- `autonomie` : auto (le moteur peut la prendre) | ilias (jamais prise seule)
- `priorite` : 1 (urgent) … 5 ; `tentatives` : échecs déjà subis ; `depend` : ids séparés par des virgules
Origine de chaque tâche : `source` (mesure, Ilias, audit). Pas de tâche sans source.

## T-001 · Suppression de compte : le message « N donnée(s) à retirer » reste en français
- statut: a-faire
- autonomie: auto
- priorite: 1
- tentatives: 0
- source: audit 11/12 (mesuré dans le code)
- branche:
- preuve:
Dans `deleteAccount()`, `toast("Compte supprimé — "+r.restes+" donnée(s) à retirer, écris-moi")`.
`tr()` cherche la phrase entière, qui n'existe jamais à cause du nombre : affichée en français
dans les 9 autres langues, sur l'écran le plus sensible (RGPD). `francais-restant.mjs` ne le voit
pas : les deux morceaux sont dans la table, il les croit traduits.
Attendu : essai qui échoue avant (langue en, `fbDeleteAccount` simulé avec `restes:2`), correctif
avec `trh()` et un modèle à trou traduit en 10 langues, et un garde-fou qui compte les `toast()`
à texte français concaténé (cran, ne peut que baisser).

## T-002 · Les autres messages « à trous » vus par les utilisateurs
- statut: a-faire
- autonomie: auto
- priorite: 2
- tentatives: 0
- depend: T-001
- source: audit 11/12 — 77 `toast()` avec texte français concaténé (beaucoup sont admin, en français volontairement)
- branche:
- preuve:
Trier : admin (laisser) / utilisateur (passer à `trh()` + 10 traductions). Baisser le cran à chaque lot.

## T-003 · Captures avant/après automatiques pour chaque changement
- statut: a-faire
- autonomie: auto
- priorite: 2
- tentatives: 0
- source: demande Ilias 11/12 (§9 régressions graphiques, §12 captures avant/après)
- branche:
- preuve:
`outils/moteur/captures.mjs` : 6 écrans (accueil, recherche, fiche boisson, fiche magasin, carte, réglages)
× clair/sombre à 390×844, sur main et sur la branche, réseau coupé ; différence en pixels ; images dans
pilotage/etat/captures/ ; branché dans porte.mjs (avertit, ne bloque pas : un changement visuel peut être voulu).

## T-004 · Essais hors déploiement : lesquels doivent entrer dans pages.yml
- statut: a-faire
- autonomie: auto
- priorite: 3
- tentatives: 0
- source: mesure 11/12 — 66 essais dans outils/, 27 dans pages.yml
- branche:
- preuve:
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
Seulement après une semaine de cycles réels. Lit pilotage/etat/journal.jsonl, BACKLOG, porte-DERNIERE.json.
