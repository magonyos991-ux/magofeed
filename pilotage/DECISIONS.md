# DECISIONS

Format : date — décision — pourquoi — qui. Le détail est dans HISTORIQUE.md.

## Prises
- 22/07 — Monde entier, pas ville par ville — vision multinationale — Ilias.
- 24/07 — Posture : trancher le technique, livrer fini — frustration d'Ilias — Ilias.
- 27/07 — GitHub `main` = seule source de vérité ; ne jamais uploader un vieux fichier — collisions entre sessions — Ilias + Claude.
- 27/07 — Préparer les stores (privacy, terms, suppression de compte) — Ilias.
- 05/12 — Couper index.html en tranches app/ sans build — Ilias (conseil d'une amie développeuse).
- 10/12 — Plafond Overpass 200 → 800 commerces — mesure : Bruxelles perdait 551/751 — Claude.
- **11/12 — Système autonome : travaille sur des branches `auto/*`, jamais sur main ; Ilias approuve en fusionnant la PR** — demande « ne jamais déployer automatiquement en production » — Claude, à confirmer par Ilias.
- **11/12 — Le moteur tourne par tâches planifiées claude.ai, 2 cycles par jour** (pas de VPS, pas de clé API payante) — zéro dépense nouvelle ; consomme le quota de l'abonnement — **Ilias**.
- 11/12 — Priorité : parcours de base fiable ; succès mesuré en revenus — **Ilias**.

## En attente d'Ilias (regroupées, le moteur ne les tranche jamais)
1. Compte Apple Developer (~99 €/an) ou rester PWA.
2. Continuer l'app actuelle ou basculer sur la réécriture Expo de mobile/.
3. Kombucha et kéfir : retirer de la liste « alcool » ?
4. Lancer serveur.yml quoi=tout (4 trouvailles qui attendent des règles Firestore, voir HISTORIQUE 06/12).
5. Ménage : la branche `claude/magofeed-feedback-bd202m` porte un ios.yml cassé qui échoue à chaque push.
6. Choisir un style d'animation (maquettes présentées le 11/12).
7. **La tâche planifiée « Magofeed — veille catalogue hebdo » (lundi 6h36) pousse directement sur main** depuis la branche
   claude/video-publicitaire-app-j7cr76 : mise en ligne sans validation, contraire à la règle du 11/12. Proposé : la faire
   ouvrir une PR comme le moteur. En attente du oui d'Ilias (on ne modifie pas une tâche à lui sans accord).
