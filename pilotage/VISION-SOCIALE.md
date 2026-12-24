# VISION SOCIALE — la fusion du 15/12/2026

Branche `exp/vision-sociale`. **Rien de ce fichier n'est en ligne ni validé par Ilias.** Les étiquettes de
LISEZ-MOI s'appliquent : [demandé] = Ilias l'a écrit ; [déduit] = mon analyse, à confirmer ; [mesuré] = lu dans le dépôt le 15/12.

Sources : deux textes d'Ilias du 15/12 — « Refonte stratégique de l'expérience utilisateur » (attractivité et
rétention) et « Vision long terme et architecture évolutive » (tous les produits alimentaires, plus tard).
Ilias demande : **fusionner avec l'existant, ne pas reconstruire, contester ses idées, présenter une vision
consolidée avant tout gros changement.**

---

## 1. La phrase, fusionnée
**Magofeed : trouve la boisson rare près de toi, range-la dans ta collection, partage ta trouvaille.** [déduit, à valider]
La recherche géolocalisée, la confirmation communautaire, les prix, la disponibilité, les commerces, les chasses
restent le cœur [demandé]. La collection et le social **enrichissent** ce cœur, ils ne le remplacent pas [demandé].
Lancement : **boissons seulement**. Les autres aliments sont anticipés techniquement et restent éteints jusqu'à son oui [demandé].

## 2. Ce qui existe déjà (ne pas recréer) [mesuré]
| Demande d'Ilias | Déjà dans l'app | Écart réel |
|---|---|---|
| Scan, caméra, code-barres | Scanner (code-barres + reconnaissance d'une canette sans code), scan-frigo, pipeline IA pour une fiche inconnue | Le scan sert à **confirmer**, il ne **récompense** pas la personne |
| Historique perso | `scanHist`, 3 derniers scans sur le profil | Pas de vraie collection |
| Liste de souhaits | Favoris (10 premiers sur le profil public) + veille « cloche » + chasse | Pas relié en une seule boucle visible |
| Profils, amis, messages | Profil public, `amis` (demande/accepte), messagerie, blocage, signalement | Pas de réactions, de commentaires, d'abonnés |
| Progression | Points calculés par le serveur, niveaux, série, badges à paliers, classement, parrainage | Rien de lié à ce qu'on **trouve** |
| Chasses | Alerte sur une boisson introuvable, zone 1-50 km, points à celui qui la trouve | Pas d'événements, de thèmes, de sponsors |
| Partage externe | Bouton partager + lien profond `#drink=` / `#store=` | Pas de carte image partageable |
| Accueil | « Près de toi maintenant » (T-014) | Utile seulement **en magasin ou presque** |
| Mesure | `presence` (battement de cœur, admin), `searchLog` | **Aucun taux de retour J1/J7/J30** |
| Contenu éditorial, collections thématiques, rareté, pays, saveur, éditions limitées | Rien | **Manque réel** : le catalogue (4 450 fiches) n'a ni pays d'origine, ni saveur, ni champ édition limitée (seul `imp:1`, import, sur 151 fiches) |

Conséquence [déduit] : la plupart des briques sociales demandées existent déjà. Ce qui manque, c'est la raison de revenir, pas des écrans.

## 3. Contradictions trouvées, et mon arbitrage [déduit]
| # | Contradiction | Arbitrage proposé |
|---|---|---|
| 1 | VISION.md (27/07) : « un utilitaire, pas un réseau social ». Les nouveaux textes veulent un univers communautaire. | Les deux sont vrais dans cet ordre : **utilitaire d'abord, carnet de collection ensuite, social en troisième.** Je propose de réécrire la ligne. Décision d'Ilias (D2). |
| 2 | HISTORIQUE : « domaine volontairement étroit : boissons rares ». Le catalogue compte 4 450 fiches dont 1 913 jus et 702 laitiers. | Les collections doivent être **choisies à la main** (thèmes, pays, éditions), pas « tout le catalogue » : une grille de 4 450 cases est une corvée, pas un jeu. |
| 3 | Priorité n°1 du 11/12 : parcours de base fiable avant stores et croissance. | Rien de ce chantier n'entre sur main avant que le parcours de base soit vert. Les prototypes vivent sur `exp/*`, sans passer par `livrer.mjs`. |
| 4 | Moteur « tout solo » (11/12, 22h31) vs « présente-moi la vision avant toute modification majeure » (15/12). | Une **direction produit** n'est pas une tâche ordinaire : les tâches de cette vision sont `autonomie: ilias` tant qu'il n'a pas validé. Le moteur continue son backlog actuel. |
| 5 | Mémoire de travail : 11/12 « design tout solo » ; 13/12 « propose des options sur le design visuel et je choisis ». | Je suis la plus récente : **3 options pour tout écran nouveau (Carnet, cartes), tu choisis.** À confirmer (D5). |
| 6 | « Zéro émoji » + effets de rareté à la Pokémon + règle anti-fade (jamais de voile d'opacité, couleurs pleines) + « expressif sans vibration ». | Les cartes de rareté se font en **couleurs pleines, contours nets, un seul pop**. Pas de brillance transparente, pas de secousse. |
| 7 | « Réseau social mondial de goûts » vs « ne sacrifie pas la simplicité actuelle ». | La couche universelle commence par **une façade invisible** (§6). Aucun écran, aucun texte ne change tant qu'une seconde catégorie n'est pas validée. |
| 8 | « Aucun mécanisme manipulateur » vs la **série de jours** et les points déjà en ligne. | La série est un classique de l'aversion à la perte. Je propose de **ne pas l'étendre** et d'étudier une « semaine active » sans compteur qui retombe à zéro (D3). |
| 9 | « Ne favorise pas la consommation » vs un carnet de « dégustations ». | Le carnet compte ce qu'on **trouve et range**, jamais ce qu'on boit. « Dégusté » = case facultative, sans points, sans objectif de volume. |
| 10 | « Statistiques commerciales agrégées » vs vie privée. | Seuil minimal d'agrégation (jamais une ligne sous k personnes), jamais de position individuelle ; à écrire dans privacy.html avant la première vente. |
| 11 | Monde alimentaire entier vs `data/alcool.js` (« 100 % sans alcool, non négociable »). | Cette règle **n'a pas de sens telle quelle** pour sauces, chocolats à la liqueur, vinaigres, extraits. À trancher **avant** d'ouvrir une catégorie non-boisson, pas maintenant (D4). |
| 12 | Catégorie Energy (240 fiches) + objectifs de collection + public jeune possible. | Aucun objectif de collection sur Energy tant que la question de l'âge n'est pas tranchée (D6). |

## 4. Là où je contredis les idées d'Ilias [déduit]
- **Le Pokédex ne marche que si l'ensemble est fini, rare et désirable.** Pokémon GO a ~150 créatures au départ. Ici, la plupart des fiches sont courantes. Collections **curatées** (Japon, ramune, éditions limitées de Red Bull, sodas américains) : 10 à 40 cases chacune, pas 4 450.
- **La rareté « fondée sur des données vérifiables » est biaisée par la couverture.** Dans une ville où peu de gens confirment, tout paraît rare. Règle : rareté **par zone**, calculée sur les confirmations récentes ; en dessous d'un minimum de données, afficher « pas assez de données », jamais « rare ». Seuils à calibrer sur la vraie distribution, pas sur mon intuition.
- **Un fil Instagram, même original, est vide avec 0 ami.** Le texte d'Ilias le dit lui-même (§9). Mon avis : pas de fil social avant d'avoir un signal de rétention. Le canapé se sert avec : mon prochain objectif, ce qui bouge près de moi, les sorties annoncées par Magofeed (étiquetées « Magofeed »).
- **À repousser, pas à construire maintenant** : commentaires, chasses en équipe, dégustations collectives, communautés locales, compatibilité gustative, sondages/débats, classements multiples, chasses sponsorisées. Chacune demande une communauté qui n'existe pas encore ; le classement et les amis existent déjà.
- **Les 13 idées « canapé » (§5) sont trop nombreuses.** Trois suffisent pour tester : mon prochain objectif de collection, les trouvailles confirmées près de moi (déjà fait, T-014), les sorties/éditions annoncées.

## 5. La boucle, améliorée
Ilias propose 10 étapes. Les étapes 1-6 existent presque (favori → veille → où → y aller → scan). Ce qui casse la boucle :
1. **Après le scan, on demande 3 choses (boisson, prix, dispo)** ; la récompense arrive après le travail. → Inverser : **le scan range la boisson dans le carnet immédiatement** (moment de découverte), puis *un seul* geste facultatif : le prix, prérempli grâce au magasin proche.
2. **Rien ne dit « il te reste 3 cases pour finir Japon »**. → Un objectif visible en haut du carnet donne la raison de la prochaine sortie.
3. **Le partage est un lien, pas une image.** → Carte de trouvaille partageable (Snapchat, Instagram, WhatsApp), qui ramène vers `#drink=`.
4. **La boucle ne se termine pas chez l'ami** → l'ami voit « Ilias a trouvé X à 400 m de toi » seulement s'il a activé la veille de X (cela existe).

Boucle consolidée : *Objectif de collection → boisson manquante → où elle est (pins 3 niveaux) → y aller → scan (déblocage + carte à partager) → ami/veille → nouvel objectif.*

## 6. Trois directions réellement différentes [déduit, maquettes à faire]
| | A · Carnet de trouvailles | B · Radar local | C · Cercle de goûts |
|---|---|---|---|
| Idée | Le profil devient une collection : cartes, objectifs, rareté par zone | L'app est une carte vivante : chasses, éditions, événements, sorties de magasin | Profil de goûts, avis, compatibilité, fil des amis |
| Inspiré de | Pokédex, Letterboxd (carnet) | Pokémon GO | Untappd, Instagram |
| Marche avec 0 ami | **Oui** | Oui si des chasses existent | **Non** |
| Réutilise | Scan, historique, badges, favoris, veille, partage | Chasses, veilles, carte, commerçants | Profil public, amis, messagerie |
| Rétention (hypothèse) | Objectifs finis → retours planifiés | Raisons de sortir → retours liés au lieu | Retours liés aux amis |
| Risque principal | Public de collectionneurs peut-être petit | Densité locale, charge d'animation, sécurité | Fil vide, modération, pousse à la consommation |
| Argent | Marques (éditions), commerçants | **Le plus direct** (chasses sponsorisées) | Surtout publicité, à éviter |

**Ma recommandation : A comme colonne vertébrale, B comme source d'objectifs (une chasse devient un objectif de collection), C seulement en version légère (carte partageable, comparer avec un ami déjà inscrit).**
Pourquoi : c'est la seule qui répond à « pourquoi scanner ? » sans communauté, elle réutilise surtout l'existant, et elle est universelle (une collection marche pour des épices comme pour des sodas).
Ce qui me ferait changer d'avis : si, au test, les gens partagent la carte mais ne reviennent pas → B ; s'ils reviennent pour leurs amis → C.

## 7. Les trois fonctions à tester vite avec de vrais gens
1. **Le moment de découverte au scan** : scan → fiche rangée dans « Ma collection » avec un pop franc → un geste facultatif (prix) → bouton partager. Remplace le parcours « confirmer » actuel sans en retirer les données.
2. **Le Carnet** : grille par collection curatée (pays / marque / thème), objectif visible, progression, mode hors ligne.
3. **La mesure de retour anonyme** : sans elle, aucun test ne prouve rien. Compteurs de cohorte sans identifiant (§9).
Le test : 10-20 vraies personnes sur 2 semaines ; question unique : **reviennent-elles sans notification ?**

## 8. Architecture universelle — audit [mesuré le 15/12/2026]
- **Données** : `window.DRINKS` (data/drinks.js, 4 450 fiches, ids numériques). Champs : name, brand, cat, tag, barcodes, formats, stars, couleurs. **Aucun** champ domaine, pays, saveur, édition. `cat` est un vocabulaire fermé de 10 catégories de boissons.
- **Code** : 159 occurrences de `DRINKS`, 329 de `drinkId`, 54 de `drinksVerified`, ~960 mots « boisson » dans l'interface (10 langues).
- **Firestore** : `stores.drinks[]` et `drinksVerified[]` portent des ids de boisson ; `hunts`, `watches`, `discoveries`, `drinkPhotos`, `drinkMerges` aussi. Règles dans functions-a-deployer/firestore.rules (**le moteur n'y touche jamais**).
- **Serveur** : catalogue-ia.js, reconnaissance-ia.js, scan-frigo.js ne connaissent que les boissons ; data/alcool.js aussi.
- **Déjà compatible** : scan code-barres, Open Food Facts (couvre tous les aliments), nutrition, magasins, confirmations, points, profil, amis.
**Plan sans casse, en quatre paliers, chacun réversible :**
- P0 (maintenant) : ce document + la grille de décision ci-dessous. Zéro code.
- P1 : lecture `d.domaine||"boisson"` partout où une fiche est lue (aucune migration, aucune donnée touchée) ; un seul point d'entrée `produits()` qui rend DRINKS. Essai qui prouve que rien ne change.
- P2 : champs `pays`, `saveur`, `edition` ajoutés **depuis Open Food Facts, jamais inventés** ; « inconnu » reste « inconnu ».
- P3 (seulement après validation d'une seconde catégorie) : document Firestore `meta/domaines` (interrupteurs, éteints), couche de mots (« boisson » → « produit »), catégories et règle alcool **par domaine**, IA par domaine.
Interdit : renommer `DRINKS`, `drinkId`, les collections, ou réécrire les ~960 textes tant que P3 n'est pas décidé.

**Grille d'évaluation de toute fonction** [demandé] : (1) pertinente pour Magofeed aujourd'hui ? (2) pourra-t-elle évoluer avec lui demain ? Si la seconde réponse coûte de la complexité aujourd'hui → on ne la paie pas aujourd'hui.

## 9. Mesure respectueuse de la vie privée
- **Retour J1/J7/J30 sans identifiant** : l'appareil garde localement son jour d'installation ; à chaque jour d'ouverture, il incrémente **un compteur agrégé** `retention/{jour d'installation}/j{N}`. Aucun uid, aucune position, aucun appareil identifiable côté serveur.
- Mêmes compteurs pour : découvertes par jour, contributions volontaires (prix, photo), invitations envoyées, abandons d'onboarding, écrans les plus ouverts.
- « Pourquoi reviennent-ils ? » : **une seule question, une fois, en réponse libre**, après le 3ᵉ retour — pas de sondage permanent.
- Interdit : fabriquer des résultats, afficher des compteurs gonflés, créer de faux utilisateurs ou de fausses découvertes [demandé].
- À faire avant : mention dans privacy.html, et accord d'Ilias (D7). Écrire dans `firestore.rules` demande **lui** (fichier interdit au moteur).

## 10. Lancement sans communauté (jour 1) [demandé §9, déduit]
Déjà là : catalogue de 4 450 fiches, 6 650 codes-barres, rayons vérifiés par enseigne, horaires, partenaires terrain (Fransman), nutrition. À ajouter, tout **vrai** : collections thématiques écrites par Magofeed (étiquetées « par Magofeed »), sorties annoncées avec source, objectifs individuels. Aucun faux compte, aucun faux commentaire, aucune fausse statistique.

## 11. Argent
Gratuit pour les particuliers [demandé]. Les chasses sponsorisées, les partenariats marques, les commerçants et les statistiques agrégées se branchent sur le Radar (B) et sur les collections thématiques (A). **Règle** : un sponsor n'achète jamais un pin vert, un niveau de rareté ou un classement. Tout contenu sponsorisé est étiqueté. Aucune monétisation avant que le retour soit mesuré.

## 12. Décisions qui demandent Ilias (regroupées)
- **D1** Direction : A comme colonne vertébrale (recommandé), B ou C ? *Avant les maquettes ? Ou je fais d'abord les 3 maquettes ?*
- **D2** Réécrire la ligne de VISION.md « utilitaire, pas un réseau social » en « utilitaire d'abord, carnet ensuite, social en troisième » ?
- **D3** Série de jours : la laisser telle quelle, ou la remplacer par une « semaine active » sans remise à zéro ?
- **D4** Alcool dans les futurs aliments : à trancher avant d'ouvrir la première catégorie non-boisson, pas avant.
- **D5** Design : pour le Carnet et les cartes, tu veux **3 options à choisir** (mémoire du 13/12) ou « tout solo » (11/12) ?
- **D6** Energy et public jeune : pas d'objectif de collection sur cette catégorie, d'accord ?
- **D7** Compteurs anonymes de rétention : oui/non (touche privacy.html et les règles Firestore).
- **D8** Qui sont les 10-20 premiers testeurs ? (Toi seul peux les recruter.)

## 13. Ce qui continue sans toi pendant que tu réponds
Le backlog actuel du moteur (T-015 fiche boisson, T-016 images, T-017 liste, T-026 à T-030 horaires). Côté vision : maquettes des trois directions, plan de migration P1, mesure de couverture « pays / saveur » dans Open Food Facts pour les 4 450 fiches. Aucune de ces trois n'est mise en ligne.

---

## 14. Réponses d'Ilias du 15/12 (matin) et suite
**D1** : le Carnet l'intéresse mais **n'est pas validé** comme direction principale. Magofeed ne doit pas devenir seulement un carnet ; la recherche, la géolocalisation, la disponibilité, les prix, les commerces et les contributions restent, avec une vraie dimension sociale. → quatre planches de maquettes (A, B, C et une **fusion D**) : artefact « Magofeed — trois directions et leur fusion ».
**D5** : voir d'abord les trois propositions pour que Claude comprenne ses goûts ; **après validation de la direction, travail autonome** dans l'identité choisie ; Claude mémorise choix, critiques et préférences pour ne plus redemander.
**D7** : compteurs anonymes **acceptés**, sous réserve RGPD, consentement et minimisation ; il veut comprendre pourquoi on revient ou on abandonne.
**D8** : il recrute lui-même ; protocole dans `PROTOCOLE-TEST.md`.
Consigne : tout doit pouvoir évoluer vers les autres aliments ; l'app doit être intéressante **seul chez soi**, sans intention de sortir ni d'acheter ; ne pas se limiter aux collections, badges et points.

### 14.1 Le canapé : sept mécanismes sans achat ni sortie [déduit, à tester]
1. **Magofeed raconte** : une micro-histoire par jour sur un produit (origine, pourquoi cette bouteille, d'où vient ce goût), **sourcée**, signée « par Magofeed ». Chaque histoire finit par une action : j'ai envie / où la trouver.
2. **Découvrir** : des cartes à trier en trois gestes (« pas pour moi », « déjà goûtée », « j'ai envie »). Aucun achat. Sert à nourrir les envies et le profil de goût.
3. **Duels de goûts** : « lequel tu préfères ? », un duel à la fois, jamais plus de quelques par jour.
4. **Recommandations qui s'expliquent** : « parce que tu aimes l'acidulé et le yuzu ». Une recommandation sans raison visible est interdite.
5. **Envies partagées** : deux amis comparent leurs envies ; un ami voit « il l'a trouvée à 900 m de toi » seulement si tu as activé la veille de cette boisson (cela existe).
6. **Voyage** : une page par pays avec ce que Magofeed sait vraiment (voir 14.3), sans inventer.
7. **Mystère de la semaine** (à tester, pas à promettre) : une boisson dont on découvre l'histoire par indices. À surveiller : la curiosité artificielle devient vite manipulatrice.

### 14.2 Compatibilité gustative : ce qui la rend honnête
- Calculée à partir des **réponses explicites** (envies, déjà goûté, duels), jamais devinée à partir de ce que la personne scanne ou d'où elle va.
- Montrée **avec sa raison** (« 11 envies en commun, 4 marques en commun »), jamais un nombre seul.
- Visible d'abord entre **amis**. La suggestion de personnes inconnues aux goûts proches est facultative, activée par chacun, avec pseudo seulement, et avec les protections qui existent déjà (blocage, signalement). **Pas de message à un inconnu** sans accord des deux.
- Attention aux goûts qui trahissent autre chose (sans sucre, halal, végétarien : santé, religion). **On ne stocke pas ces étiquettes comme des catégories**, on garde des préférences que la personne choisit et peut effacer.
- Fonctionne pour tous les aliments : le moteur compare des fiches et des réponses, pas des « boissons ».

### 14.3 Mesure faite le 15/12 : le pays dans le catalogue
Lecture des codes-barres de 4 260 fiches (sur ~4 450 : la lecture simple n'en voit pas davantage) ; 4 236 ont au moins un code. Préfixe GS1 = **pays d'enregistrement de l'entreprise**, pas pays d'origine du produit.
Répartition (fiches avec au moins un code de ce pays) : France 1 573, Belgique/Luxembourg 714, Allemagne 383, autre 318, Royaume-Uni 315, États-Unis/Canada 235, Pays-Bas 216, Italie 184, Autriche 162, Espagne 143, … **Japon 10**.
**Conclusion : le préfixe ne peut pas servir à « collection par pays ».** Les produits rares sont des imports : le code porte le pays de l'importateur, pas celui du produit (le Ramune vendu par un importateur européen a un préfixe européen). Le pays d'origine doit venir d'Open Food Facts (champ origines) ou d'une saisie contrôlée, et rester « inconnu » sinon (T-033).

### 14.4 Mesure et RGPD (D7) — ce que j'ai trouvé
- **Constat dans le code** : chaque app ouverte écrit un battement `presence/{uid}` toutes les 5 minutes, avec uid, position arrondie à ~1 km si autorisée, fuseau horaire, langue (lisible par l'administrateur seulement). **`privacy.html` ne le mentionne pas** (recherche sur « présence », « battement », « connexion »). À vérifier et à corriger **avant** d'ajouter quoi que ce soit : c'est exactement le sujet « minimisation » que demande Ilias.
- **Proposition** : les nouveaux compteurs anonymes **remplacent** le besoin de la présence individuelle (qui pourrait alors garder le strict nécessaire, sans position, sans uid durable). Rien n'est modifié ici.
- **Consentement** : stocker un jour d'installation sur l'appareil relève des règles ePrivacy ; l'exception « mesure d'audience » n'est pas uniforme selon les autorités. Je ne peux pas confirmer la position belge. **Option prudente** : un choix unique, clair, refus aussi simple qu'acceptation, rien de compté avant la réponse. À faire relire par un juriste ou par l'autorité compétente avant la mise en ligne.
- **Abandon** : un compteur ne dit pas pourquoi. Le « pourquoi » vient des entretiens du protocole et du bouton de retour qui existe déjà.

### 14.5 Les quatre décisions restantes du §12
- **D2** Ligne VISION.md « un utilitaire, pas un réseau social » → **oui, à réécrire** : « un utilitaire qu'on a envie d'ouvrir : trouver d'abord, partager ensuite ». Elle contredit ta demande sociale.
- **D3** Série de jours → **ne pas la toucher avant le test** (la changer fausserait la mesure), puis décider avec les chiffres. Si elle ne sert pas : la remplacer par une « semaine active » sans remise à zéro.
- **D4** Alcool et autres aliments → **pas maintenant.** Avant d'ouvrir la première catégorie non-boisson, trois options : (a) tout aliment qui liste de l'alcool est exclu ; (b) on exclut les produits alcoolisés, et un ingrédient (vanille, vinaigre) est signalé par une mention visible ; (c) exclusion large avec liste blanche. Ma pente : (b). Ta règle « 100 % sans alcool » reste intacte pour les boissons.
- **D6** Energy et jeunes → **aucun objectif de collection, rareté mise en avant ni points d'incitation sur Energy.** La catégorie reste cherchable. Reste à décider si une limite d'âge est demandée à l'inscription.

### 14.6 Travaux indépendants en cours (aucun en production, aucune dépense)
Maquettes (faites), protocole (fait), mesure du pays dans le catalogue (faite), audit RGPD des compteurs (fait, à relire par un juriste). À venir, toujours sur `exp/*` : plan P1 de la façade universelle, mesure de la couverture pays dans Open Food Facts (hors conteneur : à faire depuis un poste avec accès réseau).

## 15. Réponse du 17/12/2026 — direction D validée (orientation), design NON validé
- Ilias valide la direction D (Fusion) comme orientation stratégique. Il ne valide pas les maquettes comme design final : « trop fonctionnelles, trop statiques, encore des tableaux de bord ». Il veut une app immersive, avec une personnalité, digne d'une app mobile professionnelle ; couleurs et composants des maquettes non validés (l'identité existante reste le point de départ).
- Contenu d'un profil de goût : top perso, recommandations expliquées, notes et avis, collections, découvertes récentes, envies, marques et saveurs, amis, compatibilités, publications. Compatibilité : uniquement à partir d'informations réelles, méthode explicable, JAMAIS de pourcentage inventé.
- Accueil intéressant chez soi : recommandations, nouveautés, découvertes d'amis, comparaisons, éditorial, sondages, listes ; chaque bloc relié au catalogue, aux profils, aux collections ou au Radar.
- Non négociables inchangés ; aucune modification de la production sans sa validation.
- Prototype : `prototypes/fusion-d/` (branche exp/prototype-fusion, jamais déployée). `node construire.cjs` assemble `index.html` ; `node essai.mjs` joue le parcours à 390×844. Boissons et dessins réels ; magasins, amis, histoires = démo étiquetée ; pays et saveurs = attribution manuelle de démo (à remplacer par Open Food Facts, T-033). Compatibilité = moyenne de 3 indices de recouvrement (boissons, marques, saveurs) sur réponses explicites, minimum 6 réponses de chaque côté.
- Ordre : accueil, profils de goût, carnet, intégration Radar. À valider par Ilias sur iPhone avant toute reprise dans l'app.
