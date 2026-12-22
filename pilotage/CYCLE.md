# CYCLE — protocole d'un cycle autonome

Ce fichier est le « programme » que suit une session lancée par la tâche planifiée.
Il est volontairement court et mécanique. Les garde-fous chiffrés sont dans des
programmes (outils/moteur/), pas dans le jugement de la session.

## Avant tout
- Le moteur ne modifie JAMAIS ses propres garde-fous (`outils/moteur/`, `pilotage/moteur.json`) : la porte le refuse. Un outil dont il a besoin va dans `outils/`.
- Ne pousser sur `main` QUE par `node outils/moteur/livrer.mjs`. Ne jamais lancer serveur.yml, ios.yml, android.yml.
- Ne jamais écrire dans la vraie base Firestore. Les essais coupent le réseau ; un essai qui sort est un défaut.
- Ne jamais toucher les chemins de `pilotage/moteur.json` → `jamais_toucher`.
- Un cycle = **une** tâche. Pas de tâche inventée pour occuper le temps.

## Les étapes
1. **Cloner / mettre à jour** le dépôt ; `git fetch --depth=50 origin main`.
   **Base** : `origin/main` si `pilotage/` y existe ; sinon (le moteur n'est pas encore fusionné)
   `origin/claude/systeme-autonome`, et lancer la porte avec `MOTEUR_BASE=origin/claude/systeme-autonome`.
   Installer : `npm install --no-save eslint@9.15.0 eslint-plugin-html@8.1.2 acorn leaflet@1.9.4 leaflet.markercluster@1.5.3 esbuild @fontsource/space-grotesk firebase@10.12.2`
   (firebase : le SDK que outils/sdk-local.mjs construit pour les essais, gstatic étant refusé ici — T-010)
   (tout dans la MÊME commande : un second `npm install --no-save` retire les paquets du premier).
2. **Lire** CLAUDE.md, pilotage/LISEZ-MOI.md, PROGRESS.md, FEEDBACK.md.
3. **Choisir** : `node outils/moteur/choisir.mjs`. Code 3 → noter `journal.mjs fin_cycle resultat=rien raison=...` et **s'arrêter**.
4. **Ouvrir** : `node outils/moteur/journal.mjs debut_cycle tache=T-xxx`. Créer (ou reprendre) la branche indiquée depuis origin/main.
   Passer la tâche à `statut: en-cours` dans BACKLOG.md.
5. **Comprendre** : lire le code concerné via `texteApp()` / `reperesApp()` (règle de CLAUDE.md), et lire l'historique de la fonction avant de la changer.
6. **Prouver le défaut d'abord** : écrire ou compléter un `outils/essai-*.mjs` qui échoue AVANT le correctif. Sans essai rouge, pas de correctif.
7. **Corriger**, au style du fichier (ES5, commentaires en français qui disent pourquoi, textes traduits dans les 10 langues).
8. **Sauvegarder d'abord** : commit en français qui explique le pourquoi (aucun nom de modèle d'IA), push de la branche.
   La porte et le contrôle jugent un code COMMITÉ ; sinon livrer.mjs refusera (« arbre non commité » / « le code a changé »).
9. **Porte** : `node outils/moteur/porte.mjs` (complète). Si le changement se voit : `node outils/captures-ecrans.mjs --avant origin/main` (6 écrans × clair/sombre, ~1 min) ;
   images et `rapport.md` dans `pilotage/etat/captures/<branche>/` (ignoré par git) : avant/, apres/, diff/ (en rouge ce qui a bougé).
   Il avertit, il ne bloque pas. Le contrôleur reçoit ce dossier. REFUSE → corriger, commiter, relancer (3 fois au plus dans le cycle).
10. **Contrôle indépendant** : un sous-agent qui n'a PAS vu le travail reçoit la tâche, le diff, CLAUDE.md (et les captures
    avant/après si c'est visuel). Il répond ACCEPTE ou REFUSE avec raisons. REFUSE → retour à 7.
    Écrire son verdict dans `pilotage/etat/controle-<branche>.json` : `{"verdict":"ACCEPTE","commit":"<sortie de git rev-parse HEAD, 40 caractères>","raisons":"…"}`
    (`<branche>` = nom de branche, `/` remplacé par `-`). Le sous-agent travaille dans une COPIE jetable (`git worktree add`) et ne pousse jamais.
11. **Mettre en ligne** (depuis le 11/12/2026 au soir, Ilias veut que le moteur fasse « tout solo ») : `node outils/moteur/livrer.mjs`.
    Il refuse sans porte PASSE complète + contrôle ACCEPTE sur ce code-là, ou si main a avancé (alors : fusionner origin/main, relancer porte et contrôle).
    Il avance main en avance rapide et suit le déploiement. Si `fusion_auto` est false dans moteur.json : ouvrir une PR à la place.
    Avant d'appeler livrer : BACKLOG (statut `fait`, preuve), PROGRESS, 2-3 lignes en bas de HISTORIQUE.md — dans le même commit
    que le code, AVANT la porte (étape 8), pour que tout parte ensemble. Après : `journal.mjs fin_cycle tache=T-xxx resultat=en-ligne`.
    livrer.mjs supprime la branche `auto/*` une fois en ligne (sinon choisir.mjs la croirait coupée et la reprendrait).
    **Résumé final pour Ilias** : ce qui a changé, en une phrase qu'il comprend, avec une capture avant/après si c'est visible.
    Déploiement en échec : ne jamais relancer le même run ; corriger sur une nouvelle branche, ou revenir en arrière par `git revert` livré de la même façon.
12. **Échec** (porte ou contrôle toujours rouges) : `tentatives: +1`, cause écrite dans la tâche, statut `a-faire` (ou `bloque` à 3), `journal.mjs fin_cycle resultat=echec`. Passer à autre chose au cycle suivant.

## Ce qu'Ilias fait
Rien d'obligatoire : il reçoit le résumé de chaque cycle (notification). S'il n'aime pas un changement, il le dit ;
son retour est recopié dans FEEDBACK.md et devient une tâche. Il peut tout remettre en mode « PR » : `fusion_auto: false`.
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
