# PROTOCOLE DE TEST — Magofeed donne-t-il envie de revenir ?

Écrit le 15/12/2026. Ilias recrute les testeurs lui-même [demandé]. Rien ici ne change la production.
Objectif unique : **savoir si des gens reviennent sans qu'on les relance, et pourquoi** [demandé].
Avec 10 à 20 personnes, ce sont des **indices**, pas des statistiques. On ne publie jamais un pourcentage sans écrire « sur N personnes ».

## 0. Avant de construire : test de concept (5 à 8 personnes, 15 min chacune)
Montrer les quatre planches de maquettes (A Carnet, B Radar, C Cercle, D Fusion), **sans les expliquer**.
1. « Qu'est-ce que c'est, à ton avis ? » (laisser parler 30 s)
2. « Laquelle t'donnerait envie de l'ouvrir un soir chez toi ? Pourquoi ? »
3. « Laquelle tu montrerais à un ami ? »
4. « Qu'est-ce qui te dérange ou te paraît inutile ? »
Noter les mots exacts. Ne pas défendre les maquettes. Ne pas dire laquelle on préfère.

## 1. Qui recruter (15 personnes visées)
- **5 curieux de boissons** (importés, éditions limitées, TikTok).
- **5 occasionnels** qui ne cherchent pas de boisson rare : c'est eux qui disent si l'app a une raison d'exister.
- **5 proches** (famille, amis) : utiles pour trouver les bugs, **exclus du verdict de rétention**, car ils reviennent par politesse.
- Adultes seulement. Pas de rémunération à l'usage (elle fausse le retour). Un petit remerciement à la fin, annoncé après le test.
- Chacun reçoit un code (T01, T02…). **Aucun nom dans les fichiers du dépôt** ; la liste nom/code reste chez Ilias.

## 2. Déroulé sur 14 jours
**Jour 0 (10 min, en personne ou en visio)**
- Consentement oral ou écrit : ce qu'on mesure (compteurs anonymes), ce qu'on ne mesure pas, droit de partir à tout moment, effacement sur demande.
- Le testeur ajoute Magofeed à l'écran d'accueil **sans mode d'emploi**. Observer en silence ses cinq premières minutes. Noter où il hésite, ce qu'il touche en premier, ce qu'il ne comprend pas.
- Trois scénarios, un par un, sans aide : (1) « tu cherches un soda japonais près de toi » ; (2) « tu es chez toi, tu n'as rien à faire » ; (3) « tu vois une canette bizarre dans un magasin ».
- Question de fin : « Qu'est-ce que tu t'attends à retrouver demain dans l'app ? »

**Jours 1 à 13 : silence.** Aucun rappel, aucun message, aucune notification poussée par nous. Un message de relance mesure le message, pas l'app.
Seule mesure : les compteurs anonymes (§4).

**Jour 14 (15 min, appel ou message vocal)**
1. « La dernière fois que tu as ouvert Magofeed, c'était quand ? Qu'est-ce qui t'y a amené ? »
2. « Qu'est-ce que tu faisais juste avant ? »
3. « Si Magofeed disparaissait demain, ça te ferait : très déçu, un peu déçu, pas du tout ? Pourquoi ? »
4. « Une chose que tu as aimée. Une chose qui t'a fait fermer l'app. »
5. « Tu l'as montrée à quelqu'un ? À qui, et qu'est-ce que tu as dit ? »
6. Pour ceux qui n'ont plus ouvert : « Qu'est-ce qui aurait dû se passer pour que tu reviennes ? » (sans culpabiliser)

## 3. Ce qu'on regarde, et ce qui compte comme un signal
Seuils **proposés** (à calibrer avec Ilias avant le test, jamais après avoir vu les résultats) :
- Retour à J1, J3, J7, J14 (pas J30 : le test dure 14 jours).
- Signal fort : au moins la moitié des testeurs hors proches ouvrent l'app **3 jours différents** sans relance.
- Signal d'alerte : moins d'un quart revient après J3.
- « Très déçu » à la question 3 : la référence du secteur est autour de 40 %. Indicatif seulement.
- Le **pourquoi** vient des entretiens, pas des compteurs. Les compteurs disent QUAND on part ; seule la personne dit pourquoi.

## 4. Compteurs anonymes (D7 accepté sous conditions RGPD)
Conçus pour **minimiser** : aucun identifiant, aucune position, aucun appareil identifiable côté serveur.
- Retour par jour d'installation : un compteur agrégé `retention/{jour d'installation}/j{N}`.
- Autres compteurs agrégés : écrans ouverts, scans, découvertes rangées, prix ajoutés, invitations envoyées, abandon à chaque étape de l'introduction.
- Pas de compteur individuel sous un seuil (jamais une ligne avec une seule personne).
- **Consentement** : voir VISION-SOCIALE §14.4. Proposition : un choix clair, une seule fois, refus aussi simple que l'acceptation, et rien n'est compté avant la réponse. Je ne suis pas juriste : à faire relire avant la mise en ligne.

## 5. Biais à connaître
- Les amis sont gentils. Les proches ne comptent pas dans le verdict.
- Savoir qu'on est testé fait revenir davantage. Le chiffre réel sera plus bas : le test sert à **comparer** (avant/après, direction A contre D), pas à prédire.
- Une seule ville (Bruxelles) : ne dit rien sur les villes vides.
- 15 personnes : un seul testeur très actif peut tout changer. Toujours montrer la distribution, pas la moyenne.

## 6. Ce que Claude prépare, et ce qu'il ne fait pas
Prépare : grille de notes, fiche d'entretien, tableau de synthèse anonyme, lecture des compteurs.
Ne fait pas : recruter, contacter un testeur, interpréter un silence comme une adhésion, ou arrondir un résultat. **Ne fabrique jamais de résultat** [demandé].

## 7. Rapport final (une page)
Pour chaque testeur : code, groupe, jours d'ouverture, phrase exacte du pourquoi. Puis : ce qui a surpris, ce qui est décidé, ce qui est abandonné. Les citations restent anonymes.
