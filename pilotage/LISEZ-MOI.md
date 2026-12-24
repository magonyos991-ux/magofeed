# pilotage/ — le cerveau permanent de Magofeed

Toute session, tout agent, tout cycle autonome lit ce dossier **avant** de travailler.
Il ne remplace rien : il range ce qui existait déjà en morceaux, et il ajoute ce qui manquait.

## Ordre de lecture (5 minutes)
1. `../CLAUDE.md` — règles de travail et sécurité. **Fait foi en cas de conflit.**
2. `PROGRESS.md` — où on en est aujourd'hui, en mesures.
3. `BACKLOG.md` — la file des tâches ; le moteur y choisit la suivante.
4. `FEEDBACK.md` — ce qu'Ilias aime, refuse, a corrigé. À relire avant tout choix visible.
5. `CYCLE.md` — le protocole exact d'un cycle autonome.
Le reste se lit selon le chantier.

## Carte des fichiers
| Fichier | Contient | Remplace / s'appuie sur |
|---|---|---|
| VISION.md | pourquoi Magofeed existe, l'ambition | — |
| VISION-SOCIALE.md | fusion du 15/12 : collection, social, rétention, architecture universelle (EN ATTENTE de validation) | VISION.md, PRODUCT.md |
| PRODUCT.md | public, boucle d'usage, modèle économique, concurrence | MONETISATION-decision.md, COMMERCANT.md |
| DESIGN.md | identité visuelle mesurée dans app.css | — |
| FEATURES.md | inventaire des fonctions, avec l'essai qui les couvre (ou « aucun ») | README.md |
| FEEDBACK.md | validations, refus, préférences d'Ilias (sert aussi de MEMORY.md) | — |
| DECISIONS.md | décisions prises, avec la raison, et celles en attente | HISTORIQUE.md |
| ROADMAP.md | l'ordre des grands chantiers | CLAUDE.md « Où on en est » |
| BACKLOG.md | tâches unitaires, format strict lu par le moteur | — |
| QUALITY.md | critères mesurables de lancement | — |
| TESTS.md | couverture et derniers résultats réels | outils/essai-*.mjs |
| PROGRESS.md | état courant | — |
| ETATS.md | écrans vides / d'attente / d'erreur et leurs défauts (outils/tour-etats.mjs) | — |
| CYCLE.md | protocole du moteur autonome | outils/moteur/ |
| etat/ | fichiers écrits par les machines (journal, batteries) | — |

**MEMORY.md n'existe pas exprès** : les connaissances techniques sont dans CLAUDE.md et
HISTORIQUE.md, les préférences dans FEEDBACK.md. Un quatrième endroit ferait diverger les trois.

## Trois étiquettes, partout
- **[demandé]** Ilias l'a dit ou écrit.
- **[déduit]** conclusion d'une session, à confirmer.
- **[inconnu]** on ne sait pas ; ne pas inventer.

Quand Ilias change d'avis : on met à jour la ligne, on garde l'ancienne en « (avant : …) »
dans DECISIONS.md. Une vieille préférence n'est pas une loi.
