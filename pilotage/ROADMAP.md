# ROADMAP

Ordre décidé à partir de CLAUDE.md « Où on en est » et des frustrations d'Ilias.
Chaque palier se termine par des critères de QUALITY.md, pas par une impression.

## Palier 0 — Le système qui travaille seul (en cours, 11/12)
- [x] Mémoire permanente pilotage/.
- [x] Banc d'essais outils/moteur/batterie.mjs + porte qualité.
- [ ] Cycle planifié activé (attend le oui d'Ilias).
- [ ] Captures avant/après automatiques.
- [ ] Magofeed AI Studio (privé) — **après** que les cycles aient tourné une semaine pour de vrai.

## Palier 1 — Fiabilité du parcours de base
Ouvrir → chercher → trouver un magasin vert → y aller → confirmer.
- Notifications admin de nouveaux utilisateurs (diagnostic par testerAlerteAdmin).
- Migration geohash (prochain gros chantier technique annoncé).
- Cache magasins en IndexedDB, tuiles en cache, Leaflet embarqué.

## Palier 2 — Prêt pour les stores
- Secrets Apple (décision Ilias), build TestFlight, Play Store (APK déjà signé).
- Parcours suppression de compte, vie privée, RGPD vérifiés par essais.

## Palier 3 — Croissance
- Problème de la ville vide, fiabilité des signalements, commerçants partenaires (kit QR), contenu TikTok.

## Palier 4 — Attractivité et rétention (EXPÉRIMENTAL, attend la validation d'Ilias)
Voir `VISION-SOCIALE.md`. Ne démarre sur main qu'après le Palier 1 et le « oui » d'Ilias à la direction (D1).
- Maquettes des trois directions, test avec 10-20 vraies personnes sur branche `exp/*`, mesure de retour anonyme.
- Façade « produits » invisible (P1 du §8) ; autres catégories alimentaires : **éteintes**.
