# DECISIONS

Format : date — décision — pourquoi — qui. Le détail est dans HISTORIQUE.md.

## Prises
- 18/12 — Plus aucune mise en ligne en production par le moteur : les cycles du matin et du soir continuent, mais leur
  résultat va sur le site de test (magofeed-test) et attend le oui d'Ilias (avant : « tout solo », mise en ligne
  directe par livrer.mjs, 11/12) — **Ilias**. Le réglage fusion_auto de main reste à passer à false : c'est une
  session avec Ilias qui le fera, car modifier main redéploie la production.
- 11/12 — La veille catalogue hebdo passe par la porte et livrer.mjs (elle poussait sur main sans contrôle) — **Ilias**.
- 11/12 — Animation : pop sans vibration ; zones denses : points discrets + piles — **Ilias**.
- 22/07 — Monde entier, pas ville par ville — vision multinationale — Ilias.
- 24/07 — Posture : trancher le technique, livrer fini — frustration d'Ilias — Ilias.
- 27/07 — GitHub `main` = seule source de vérité ; ne jamais uploader un vieux fichier — collisions entre sessions — Ilias + Claude.
- 27/07 — Préparer les stores (privacy, terms, suppression de compte) — Ilias.
- 05/12 — Couper index.html en tranches app/ sans build — Ilias (conseil d'une amie développeuse).
- 10/12 — Plafond Overpass 200 → 800 commerces — mesure : Bruxelles perdait 551/751 — Claude.
- **11/12, 22h31 — Le moteur fait « tout solo », mise en ligne et design compris** — Ilias : « je veux que tu fasses tout solo ». Mise en ligne seulement par livrer.mjs (porte PASSE + contrôle ACCEPTE sur le même code) ; retour arrière par revert — **Ilias**.
  (avant, le matin même : branches `auto/*` + PR, Ilias fusionne.)
- **11/12 — Le moteur tourne par tâches planifiées claude.ai, 2 cycles par jour** (pas de VPS, pas de clé API payante) — zéro dépense nouvelle ; consomme le quota de l'abonnement — **Ilias**.
- 11/12 — Priorité : parcours de base fiable ; succès mesuré en revenus — **Ilias**.

- 15/12 — Vision sociale : deux textes fusionnés avec l'existant, boissons seulement au lancement, autres catégories anticipées et éteintes jusqu'à son oui — **Ilias**. Contenu consolidé et arbitrages : `VISION-SOCIALE.md`, **pas encore validé**.

## En attente d'Ilias (regroupées, le moteur ne les tranche jamais)
0. **Vision sociale (15/12)** : `VISION-SOCIALE.md` §12 et §14. Répondues par Ilias le 15/12 : D1 (Carnet pas validé, voir 4 planches de maquettes puis trancher), D5 (voir les 3 propositions, puis travail autonome dans l'identité choisie), D7 (compteurs anonymes acceptés sous réserve RGPD), D8 (il recrute). **Encore ouvertes** : D1 (choix de la direction), D2, D3, D4, D6.
1. Compte Apple Developer (~99 €/an) ou rester PWA.
2. Continuer l'app actuelle ou basculer sur la réécriture Expo de mobile/.
3. Kombucha et kéfir : retirer de la liste « alcool » ?
4. Lancer serveur.yml quoi=tout (4 trouvailles qui attendent des règles Firestore, voir HISTORIQUE 06/12).
5. Autoriser `firestore.googleapis.com` pour les sessions du moteur (claude.ai, Settings > Capabilities) : sans lui, la
   mesure des horaires (T-026) et la suite (T-027 à T-030) restent arrêtées.
6. Ménage : la branche `claude/magofeed-feedback-bd202m` porte un ios.yml cassé qui échoue à chaque push.
