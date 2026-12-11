# CYCLE — protocole d'un cycle autonome

Ce fichier est le « programme » que suit une session lancée par la tâche planifiée.
Il est volontairement court et mécanique. Les garde-fous chiffrés sont dans des
programmes (outils/moteur/), pas dans le jugement de la session.

## Avant tout
- Ne jamais pousser sur `main`. Ne jamais lancer serveur.yml, ios.yml, android.yml.
- Ne jamais écrire dans la vraie base Firestore. Les essais coupent le réseau ; un essai qui sort est un défaut.
- Ne jamais toucher les chemins de `pilotage/moteur.json` → `jamais_toucher`.
- Un cycle = **une** tâche. Pas de tâche inventée pour occuper le temps.

## Les étapes
1. **Cloner / mettre à jour** le dépôt ; `git fetch --depth=50 origin main`.
   **Base** : `origin/main` si `pilotage/` y existe ; sinon (le moteur n'est pas encore fusionné)
   `origin/claude/systeme-autonome`, et lancer la porte avec `MOTEUR_BASE=origin/claude/systeme-autonome`.
   Installer : `npm install --no-save eslint@9.15.0 eslint-plugin-html@8.1.2 acorn leaflet@1.9.4 leaflet.markercluster@1.5.3 esbuild`.
2. **Lire** CLAUDE.md, pilotage/LISEZ-MOI.md, PROGRESS.md, FEEDBACK.md.
3. **Choisir** : `node outils/moteur/choisir.mjs`. Code 3 → noter `journal.mjs fin_cycle resultat=rien raison=...` et **s'arrêter**.
4. **Ouvrir** : `node outils/moteur/journal.mjs debut_cycle tache=T-xxx`. Créer (ou reprendre) la branche indiquée depuis origin/main.
   Passer la tâche à `statut: en-cours` dans BACKLOG.md.
5. **Comprendre** : lire le code concerné via `texteApp()` / `reperesApp()` (règle de CLAUDE.md), et lire l'historique de la fonction avant de la changer.
6. **Prouver le défaut d'abord** : écrire ou compléter un `outils/essai-*.mjs` qui échoue AVANT le correctif. Sans essai rouge, pas de correctif.
7. **Corriger**, au style du fichier (ES5, commentaires en français qui disent pourquoi, textes traduits dans les 10 langues).
8. **Porte** : `node outils/moteur/porte.mjs`. REFUSE → corriger et relancer (3 fois au plus dans le cycle).
9. **Contrôle indépendant** : lancer un sous-agent qui n'a PAS vu le travail, avec seulement : la tâche, le diff, CLAUDE.md. Il répond ACCEPTE ou REFUSE avec raisons. REFUSE → retour à 7, ou abandon.
10. **Sauvegarder** : commit en français qui explique le pourquoi (aucun nom de modèle d'IA), push de la branche `auto/t-xxx` uniquement.
11. **Mémoire** : BACKLOG (statut `a-valider`, branche, preuve), PROGRESS, 2-3 lignes en bas de HISTORIQUE.md ; `journal.mjs fin_cycle tache=T-xxx resultat=a-valider`.
12. **Échec** (porte ou contrôle toujours rouges) : `tentatives: +1`, cause écrite dans la tâche, statut `a-faire` (ou `bloque` à 3), `journal.mjs fin_cycle resultat=echec`. Passer à autre chose au cycle suivant.

## Ce qu'Ilias fait
Il ouvre la branche `auto/t-xxx` sur GitHub → « Compare & pull request » → lit le résumé →
**fusionne** (= mise en production) ou commente. Son commentaire est recopié dans FEEDBACK.md au cycle suivant.
Pause / arrêt : changer `pause` ou `arret_total` dans pilotage/moteur.json (crayon sur GitHub).

## Budget, en vrai
La limite dure est le **planning** lui-même (2 déclenchements par jour). `choisir.mjs` compte aussi les cycles du
journal, mais chaque cycle écrit sur sa propre branche : ce compteur ne voit pas les autres branches. Ne pas s'y fier seul.
Le coût en jetons d'un cycle n'est pas lisible depuis la session : on journalise la durée, pas un chiffre inventé.
Ne jamais lancer deux batteries d'essais en même temps (ports fixes partagés → faux rouges, vu le 11/12).

## Interruption
Le verrou est la branche `auto/t-xxx` sur GitHub. Branche sans PR = cycle coupé : `choisir.mjs` la reprend en
priorité, sur la même branche. Branche avec PR = attend Ilias : jamais reprise. Donc **pousser tôt** (dès l'essai
rouge écrit), pour que la coupure ne perde rien.
