# QUALITY — critères de lancement mesurables

Règle : **aucun pourcentage global**. Chaque critère est oui / non / non mesuré, avec sa preuve.
Un critère sans méthode de mesure n'est pas un critère : il est listé en bas comme « à définir ».

| # | Domaine | Critère | Méthode de mesure | État au 11/12 |
|---|---|---|---|---|
| Q1 | Stabilité | 0 erreur JS sur le parcours de base | controle-avant-mise-en-ligne.mjs | **oui** (0 erreur) |
| Q2 | Stabilité | Tous les essais du déploiement verts | moteur/batterie.mjs (liste de pages.yml) | voir TESTS.md |
| Q3 | Stabilité | Tous les essais du dépôt verts, ou rouge expliqué | moteur/batterie.mjs --tous | voir TESTS.md |
| Q4 | Stabilité | L'app ne se relance pas seule après 10 min d'usage sur iPhone | **appareil réel** (Ilias) | non mesuré |
| Q5 | Sécurité | Règles Firestore : banc d'essais vert | npm test dans tests-regles (émulateur) | non mesurable ici (émulateur bloqué par le réseau du conteneur) |
| Q6 | Sécurité | Aucun secret dans le dépôt | porte.mjs (motifs) sur chaque changement | oui pour les changements du moteur ; historique complet non scanné |
| Q7 | Sécurité | Points jamais écrits par le client | règles + essai-recalcul-scores | partiel |
| Q8 | Performance | Premier magasin affiché < 3 s sur cache, < 6 s sans cache (4G simulée) | essai-demarrage-leger.mjs | mesuré 1,8 s premier lot (base fabriquée, 20 Mbit/s, 05/12) |
| Q9 | Visuel | Pas de régression visuelle non voulue | captures 390×844 clair/sombre vs main | **outil à construire** |
| Q10 | Accessibilité | Contraste AA des couleurs du thème | verifier-contraste.mjs (racine) | **oui** (≥ 4,5:1 clair et sombre ; 57 couleurs brutes hors thème, plafond 70) |
| Q11 | Mobile | Fonctionne en PWA iPhone (Safari) et Android Chrome | **appareil réel** | non mesuré |
| Q12 | Données perso | Suppression de compte efface les données de l'utilisateur | essai à écrire (émulateur) | non mesuré |
| Q13 | Communauté | Un vert ne s'affiche jamais sans source | essai-vert-merite.mjs | voir TESTS.md |
| Q14 | Langues | 10 langues complètes | verifier-textes.mjs + francais-restant.mjs | **oui** |
| Q15 | Lancement | Build iOS signé | ios.yml | non : 4 secrets Apple absents (décision Ilias) |

## Validations humaines obligatoires avant lancement
Q4 et Q11 (iPhone + un Android réel), parcours commerçant de bout en bout avec un vrai commerçant,
paiement Stripe réel en mode test puis live.

## À définir avec Ilias
Taux de « fiabilité » d'une info de disponibilité (quelle durée de validité pour une confirmation ?).
