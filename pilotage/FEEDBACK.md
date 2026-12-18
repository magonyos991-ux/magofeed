# FEEDBACK — ce qu'Ilias valide, refuse, corrige

Sert aussi de MEMORY.md (préférences du créateur). Ajouter en haut de chaque section, daté.
Le moteur autonome **ajoute ici** chaque retour d'Ilias (message, commentaire, PR ou Studio), mot pour mot.

## 15/12/2026 [demandé] — deux textes fondateurs (fusionnés, pas remplaçants)
« Ces deux prompts sont complémentaires et constituent désormais la vision stratégique de Magofeed. Ils ne remplacent pas nos précédentes décisions, nos fonctionnalités existantes, nos principes fondateurs ni notre système de développement autonome. »
Priorités dites : préserver l'identité et les principes fondateurs ; résoudre l'attractivité et la rétention ; développer une vraie dimension sociale ; donner une raison **personnelle** de contribuer et de revenir ; **boissons seulement au lancement** ; anticiper techniquement tous les produits alimentaires ; **gratuit pour les particuliers** ; préserver la monétisation future.
« Ne considère pas les idées proposées comme des obligations absolues. Tu es chargé de les remettre en question. » — « Je ne veux pas reconstruire Magofeed. Je veux le faire évoluer sans perdre ce qui fait son identité. »
« Avant toute modification majeure, analyse l'existant, identifie les contradictions et présente-moi une vision consolidée. » → fait dans `VISION-SOCIALE.md` (branche `exp/vision-sociale`).
Règles qu'il a posées : jamais de faux utilisateurs, commentaires, découvertes ou statistiques ; pas de mécanisme manipulateur ; ne pas favoriser la consommation excessive ; le scan doit être une satisfaction, pas un remplissage gratuit de ma base ; ne jamais confirmer un prix ou une disponibilité sans information fiable ; mesure respectueuse de la vie privée, jamais de résultat fabriqué ; ne jamais sacrifier l'expérience à une monétisation prématurée ; prototypes sur branche expérimentale sans toucher la version publique ; migrations réversibles, pas de renommage massif sans mesure.
Grille pour toute fonction : (1) pertinente pour Magofeed aujourd'hui ? (2) pourra-t-elle évoluer avec lui demain ? Ne pas payer aujourd'hui une complexité hypothétique.

## Comment il veut qu'on travaille [demandé]
- Français, phrases courtes, concret. Pas de théorie.
- Il n'est pas développeur : **décider seul le technique**, ne demander que pour argent, clés, marque, stores, données réelles.
- Livrer **fini**, pas par petits bouts ; **proposer**, pas seulement exécuter. (24/07 : « tu fais tout ce que je dis parfaitement mais tu ne proposes pas… fais tout d'un coup »)
- **Ne plus jamais dire « c'est fiable »** sans preuve (26/07, après deux semaines de « ça marche » démentis). Le verdict vient de son iPhone.
- Finir chaque message par : fait / pas fait / ce qu'il doit faire lui-même.
- 11/12 : veut que l'équipe **anticipe** les bugs au lieu qu'il les découvre en testant chaque bouton.

## 18/12 [demandé] — fiche boisson et site de test
« Je valide la première proposition visuelle pour la fiche boisson. » Exigences : distinguer clairement confirmé et
possible ; jamais l'info d'une autre boisson pendant le chargement ; le plus proche vraiment le plus proche quel que soit
le tri ; noms en entier ; marges iPhone ; cohérence avec la Vitrine (scanner central orange) ; dix langues, deux modes.
« Tu peux déployer le résultat sur magofeed-test après validation des contrôles, mais pas en production. » « Je souhaite
conserver tes cycles autonomes du matin et du soir, mais les modifications doivent rester dans l'environnement de test
jusqu'à ma validation. » Une autre discussion travaille sur la Vitrine : ne jamais écraser son travail.

## Réponses du 11/12/2026 [demandé]
- Moteur autonome : **allumé, 2 cycles par jour**.
- Priorité : **parcours de base fiable** avant les stores et la croissance.
- Animations (11/12, après les maquettes) : **« expressif me plaît bien, mais faudrait pas que ça vibre trop »**.
  Il veut que les choses **apparaissent soudainement en gardant la même énergie** : un pop franc, pas de chute ni de
  rebonds en série. Et il pense aux **zones bondées** : des pins posés les uns sur les autres seraient moches.
  Proposition faite : maquette « Expressif, sans vibration » (arrivée totale 0,25 s quel que soit le nombre ;
  magasins collés regroupés en bulles numérotées). **Verdict : « oui c'est bon » pour le pop.**
- Bulles noires numérotées pour les zones denses : **« je trouve ça grave moche »** (refusé). Trois options proposées
  sans bulle (A points discrets, B piles, C halos). Réponse : **« j'aime énormément A et B »** → proposé A+B combinés → **validé : « ok faisons ça »**.
- Succès dans un an mesuré en **revenus** (dons, vérifications payantes, autre).

## 11/12, 22h31 [demandé] — « je veux que tu fasses tout solo »
Mot pour mot : « si t'as d'autre idée de design comme tu viens de faire sur la recherche des magasins avec les pins,
ou le design des détails de boisson, ou les images de boissons qui n'ont pas de photo officiel, ou surtout
l'interface de l'accueil de Magofeed ou tu vois la map les boissons etc l'écran principal bref je veux que tu fasses
tout solo ». Donc : proposer ET décider ET livrer le design, sans lui demander. Ce qu'il a validé ce soir donne le cap :
expressif mais sans vibration, rien d'empilé, l'info utile d'abord, zéro émoji, identité actuelle (crème, Space Grotesk, orange).

## Validé [demandé]
- Logo M + point or (avec Moha). Space Grotesk, fond crème.
- Carte façon VTC, pins à 3 niveaux, tracé « Y aller » à pied statique (pas de suivi GPS temps réel).
- Cafés glacés au catalogue (OUI, 24/07). Snacks/restos à emporter acceptés comme lieux.
- Aller vers les stores (contre l'avis de patienter).
- Découpe de index.html « par tranches, sans build » (05/12).

## Refusé [demandé]
- Import ville par ville (22/07) → un seul outil monde.
- Émojis dans l'interface ; monogrammes à la place des logos.
- Outils placés à un endroit illogique (« la pièce ne colle pas »).
- Faire de la pub tant que l'app a des défauts visibles (10/12, accord).

## 13/12 [demandé] — « ça doit marcher partout »
Mot pour mot : « l'animation qui fait apparaitre les pins quand tu zoom, parfois juste ils spawnent sans animation rebondit
légèrement comme tu l'as fais pour la plupart, tu dois comprendre que quand je te demande de faire un truc, ça dois marcher
partout, par exemple si je change de langue, c'est absolument chaque mot doit être traduit et pas une partie ».
→ Règle pour tout le projet : **un changement demandé s'applique à TOUS les endroits concernés** (toutes les cartes, tous
les écrans, toutes les langues), et l'essai le prouve partout, pas sur un exemple.

## 12/12, 1h56 [demandé]
Deux captures de l'écran « Magasins » (boules noires partout ; pins gris qui se chevauchent) + « Rien a changé ».
Il attendait la mise en ligne dès la validation. **Règle : ce qu'Ilias vient de valider passe en tête de file.**

## 12/12, 2h49 [demandé] — sur les piles de points mises en ligne
« Le design me plaît pas du tout, c'est transparent, c'est fade, c'est pas attirant, c'est rien. »
→ Retenu pour tout le design : **jamais de voile d'opacité, jamais de gris sur la carte grise**, des couleurs pleines,
contours blancs nets, vraies ombres, l'orange Magofeed pour ce qui doit attirer l'œil. Petit ≠ discret ≠ fade.
Il a aussi cru que l'écran « Magasins » n'avait pas changé : sa capture (2h43) précédait sans doute le chargement de la
mise à jour. Lui rappeler que la version se lit dans Réglages (« build xxxxxxx »).

## 12-14/12 [demandé] — carte et horaires
- Version vive des piles : « J'aime énormément ». Le grisé des magasins fermés : il l'aime, **on le garde** (pas de croissant).
- Horaires : veut d'autres sources que OpenStreetMap pour être plus complet, « mais uniquement si elles sont fiables ».

## Frustrations récurrentes (= ce que le système doit attraper avant lui)
- Une fonction marche chez moi, casse ailleurs (cache, position figée, magasins « que le sud »).
- Un correctif livré **non mis en ligne** ou écrasé par une autre session (collisions 27/07, 29/07).
- « Je ne sais pas ce qui change à chaque fois » (10/12) → chaque cycle doit dire en une ligne ce qui a changé.
- Notifications de nouveaux utilisateurs qui ne lui arrivent plus (10/12, **non expliqué**).

## [inconnu] — goûts pas encore connus
Animations (sobres ou expressives ?), densité d'information, ton des textes, place de la gamification.

## 17/12/2026 [demandé] — direction D et critique des maquettes
Direction D validée comme orientation. Maquettes jugées trop fonctionnelles, statiques, « tableaux de bord » : veut immersion, personnalité, photo produit, cartes soignées, typo, animations fluides. Pas de pourcentage inventé. Prototype interactif testable sur iPhone, étape par étape, sans toucher à la production.
