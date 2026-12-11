# PROGRESS — où on en est

Aucun pourcentage : des faits datés. Le dernier cycle est en haut.

## 11/12/2026 (soir) — cycle T-009 : la carte devient mesurable par le moteur
- **Changé** : les cinq essais de carte lisent Leaflet dans node_modules (bonne version seulement) avant cdnjs.
- Avant : 0/5 mesurés ici. Après : 5/5 mesurés, 4 verts. essai-retour rouge sur 3 contrôles Firebase (gstatic bloqué ici) → T-010.
- Branche `auto/t-009`, porte PASSE, contrôle ACCEPTE. Aucun changement de l'app elle-même : rien à voir sur l'iPhone.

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
- Rien n'est sur main : tout attend la fusion par Ilias.

**Décisions attendues d'Ilias** : voir DECISIONS.md « En attente ».
