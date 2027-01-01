# Historique de Magofeed

## À quoi sert ce fichier

Ce fichier raconte d'où vient l'application et où elle en est. Il est écrit
pour quelqu'un qui arrive sans rien connaître du projet : un nouveau fil de
travail, ou Ilias lui-même dans six mois. Dix minutes de lecture doivent
suffire pour comprendre ce qui a été construit, pourquoi, et ce qui attend.

Il ne remplace ni le README (comment le code est rangé), ni les documents
listés à la fin. Il les relie dans le temps.

La règle, sans exception : chaque fil de travail qui livre quelque chose
d'important ajoute deux ou trois lignes en bas de ce fichier, dans le
« Journal des fils » : la date, ce qui a été fait, pourquoi. Pas de bilan.
Le détail reste dans les messages de commit, la vraie mémoire du projet : ils
disent le problème vécu, la mesure faite, et ce qui a changé.

## L'app en une page

**Ce qu'elle fait.** Magofeed répond à une question : quel magasin près de
moi a la boisson que je cherche. La réponse vient des gens qui y sont passés
et l'ont vue en rayon. Le domaine est volontairement étroit : des boissons
rares ou introuvables (Mountain Dew, Mogu Mogu, éditions limitées de Red Bull,
sodas importés), et jamais d'alcool, pas même du 0,0 %. Le site est en ligne
sur GitHub Pages ; les données vivent chez Firebase, en Europe.

**Les écrans.** L'accueil (« Autour de toi », la mission du jour). La
recherche, qui propose dès la deuxième lettre. La fiche d'une boisson : la
réponse d'abord (le plus proche qui l'a), une carte courte, les magasins, le
sucre et les calories, les alternatives au même goût. La fiche d'un magasin :
boissons, horaires, « Y aller ». La carte d'exploration : pins verts (vu en
rayon), ambre (possible), gris (en retrait). Le scanner, qui reconnaît aussi
une canette sans code. La chasse : chasses en cours, veilles, codes-barres à
confirmer, recommandations. Le profil : points, niveau, série, amis,
messagerie. Les réglages. L'administration, réservée à un seul compte.

**La pile technique.** Un seul fichier index.html (38 306 lignes au 27
novembre 2026, 88 grands en-têtes), en HTML, CSS et JavaScript sans
framework et sans étape de compilation. app.css pour les styles, sw.js pour
le hors ligne. Le dossier data/ porte le catalogue (drinks.js, 4 450 fiches,
6 650 codes-barres), les traductions (textes.js), la nutrition, les dessins
de canettes, les horaires belges d'OpenStreetMap. Firebase fournit Firestore,
Auth, les Cloud Functions (Node 22, dossier functions-a-deployer/) et les
notifications. Leaflet dessine les cartes, OpenStreetMap et Overture Maps
fournissent les commerces, Open Food Facts les photos et la nutrition.

**Les deux distributions.** Le site, publié à chaque poussée sur main. Et la
même page embarquée dans une coquille native Capacitor : un APK Android signé
publié en release GitHub, un projet iOS prêt pour TestFlight. Même base.

**Les deux comptes.** Le compte utilisateur : anonyme au départ, puis Google,
ou un compte Magofeed par adresse et mot de passe, ou les deux liés sur un
même joueur. Le compte commerçant : un gérant revendique sa boutique avec
trois preuves, l'administrateur certifie, et le gérant obtient la pastille
bleue, sa fiche modifiable, sa vitrine, son annonce, son tableau de bord.

**Les points et la chasse.** Le score est calculé par le serveur à partir des
preuves que les contributions laissent dans Firestore. Un « vu en rayon » à
moins de 500 m paie plein tarif ; au-delà il paie un point. La chasse est une
alerte sur une boisson introuvable : les gens dans leur zone (1 à 50 km,
choisie par celui qui reçoit) sont prévenus, celui qui la trouve gagne des
points, la chasse s'arrête quand quelqu'un l'a eue en main.

**L'administration.** Un écran dans l'app, en français, protégé par isAdmin() :
demandes de commerçants, journal des alertes serveur, erreurs clients,
sauvegardes, points offerts ou rendus, recalcul des scores, collabs de marque.

## La chronique

### Septembre 2026 (du 15 au 30)

**La carte téléchargeait des dizaines de mégaoctets.** Sur iPhone, l'app
« se relançait toute seule » dès qu'on ouvrait Paris. Mesure en production :
65,7 Mo à 12 km, dont 96 % pour le champ drinks, des assortiments probables
posés en masse et jamais confirmés. La carte ne demande plus ce champ : Paris
passe à 2,82 Mo, Bruxelles de 37,8 à 2,40 Mo, zéro magasin perdu (12d5749,
9609c27). « Qui a cette boisson ? » devient une requête à part, bornée par
deux index composites que l'app détecte seule (0b02af2). Un seul fichier
d'index dans le dépôt : un déploiement d'index remplace la liste entière et
en aurait effacé huit (eba7d73).

**Un rayon probable n'est jamais un stock.** Les 25 936 indépendants de la
base (sur 34 137 magasins) reçoivent un rayon probable par type de commerce,
comme les 8 201 magasins d'enseigne, sans recopie : 22 ensembles et une
étiquette par magasin (2fb8b45). « En stock » n'a plus qu'une définition,
magasinConfirmePour : quelqu'un l'y a vue. Les pins, la liste et les flèches
de bord disaient chacun autre chose (8e35166, 9b49dea).

**La chasse, auditée et rejouée.** La mission du jour ne se validait que par
un chemin, la chasse partait sans position GPS, un verrou de six heures par
personne faisait taire tout le téléphone (17e1bfb). Un seul rayon, celui du
destinataire, écrit dans pushTokens et relu par le serveur (90e6323). La
chasse annonçait son succès avant d'avoir écrit (1024c0c). Le voisin à 200 m
était invisible : les positions publiques sont arrondies à 11 km et le filtre
comparait à l'exact (b3e8806). Confirmer une boisson déjà rattachée ne
prévenait personne (4ab2003). La chasse dure jusqu'à la validation en main et
tout le monde la voit (c7618bc). Pas de chasse pour une boisson déjà
trouvable à 400 m : on dit où elle est (daf51e1).

**Les points qui restaient à zéro.** Le rapport ne portait pas la distance
quand le magasin ne venait pas de la liste des proches ; le serveur lisait
« inconnue » et ne créditait rien, pendant que l'app affichait +3 (daf51e1).

**Les amis, complets.** Six états de relation, chacun avec sa liste, son
action et son retour. Le trou réel : on pouvait bloquer sans jamais pouvoir
débloquer. Onglets Amis, Demandes, Bloqués, et un clavier d'emojis (c705ba4).

**Zéro alcool, pour de vrai.** 27 noms passaient la barrière (whiskies,
cocktails, bières, spritz). Un « 0,0 % » dans le nom annulait tout le reste de
l'étiquette. Chaque degré est examiné ; un seul degré non nul refuse. Trois
mots essayés puis retirés parce qu'ils bloquaient treize boissons sans alcool
(mojito, pina colada, bavaria) : un parfum n'est pas un alcool (b4e1504).

**Le dépôt devient reprenable.** Un README, et les 260 épreuves des règles
Firestore dans la chaîne de publication : rouges, rien n'est publié (a2711b4).
Douze parcours utilisateur rejoués sur l'émulateur deviennent des tests
permanents (77da443). ESLint est lancé en local avant chaque poussée (e341671).

**Le scan dit vrai.** Les deux Mountain Dew françaises (sans sucre, aux
édulcorants) manquaient : scanner la canette qu'on croise vraiment ici ne
donnait rien (ca1c613). 981 magasins avaient deux fiches ; elles sont
fusionnées à la lecture, rien n'est écrit en base (709703a).

**Android depuis GitHub.** Un bouton construit un .aab signé pour la Play
Console, sans Android Studio ni Mac ; la clé vit dans quatre secrets GitHub
(84965a6).

### Octobre 2026

**Le scanner lisait une autre image que celle qu'on cadrait.** Deux flux
caméra, deux balises vidéo : la cause tenait en un mot de configuration.
Les UPC-E (petites canettes américaines) passaient à 58 % ; 100 % après. Le
lecteur matériel du téléphone est utilisé quand il existe (8bf5e7d).

**Les crashs iPhone en balade.** Tuiles et marqueurs gardés après fermeture,
écouteurs jamais retirés, caches sans borne : tout est rendu. Plafond de
1 200 marqueurs au lieu de 3 000, et la bannière de recherche ne s'affiche
plus que si l'app n'a rien à montrer (e5ec387, 8c7c815).

**La recherche refaite.** Trois personnes écrivaient la même boisson de trois
façons et une seule la trouvait. Mots voisins en trois langues, tournures
ramenées à un jeton, classement par score : 30/40 puis 39/40 requêtes réelles
dans les cinq premiers (8bb4c63). Suggestions dès la deuxième lettre, couleur
qui mène au parfum (« fanta jaune »), marque demandée qui écarte les autres
(28614cf). Passe exhaustive de 12 319 recherches : 100 % des noms exacts en
premier (d741749, 18ec182). Fautes de pouce, catégories, pluriels
néerlandais, volumes qui précisent sans exclure (2ca3391).

**Les doublons du catalogue.** La peur d'Ilias était fondée : le garde-fou
anti-doublon se taisait sur 1 339 fiches, 29 % du catalogue, parce qu'il
cherchait les marques comme des morceaux de texte (aa3022c). La barrière
apprend le produit phare, les couleurs d'édition, les tailles (4b3746b,
163f6ff). 88 doublons retirés en deux passes, chaque groupe fusionné seulement
à l'unanimité de trois vérificateurs : 4 543 fiches puis 4 455, 6 650
codes-barres avant comme après (52c3146, 0dbd9c4). « Pur jus » et « jus »
restent deux produits. Le nom donné par la personne survit en alias quand le
nom officiel arrive (0b727a0). Le doublon serveur vu par Ilias a sa cause
fermée (c9ba02a, 27cc390).

**Recommander, sans jamais parler de santé.** Quatrième onglet de la chasse,
vocabulaire fermé à cinq motifs, seuils affichés en chiffres, aucun classement
du pire. Les +3 points de l'ancien bouton et le compteur indéfendable sont
retirés (6afe9bd).

**Plus léger au démarrage.** 8,1 s puis 5,8 s pour être utilisable ; 680 Ko
puis 352 Ko téléchargés. Les traductions sont découpées par langue au
déploiement, un francophone n'en télécharge aucune ; les commentaires sortent
de ce qui est livré (f37e375). Plein écran sous 560 px (1547aaa).

**La fiche d'une boisson, la réponse d'abord.** Trente actions cliquables
tombent à une action principale et quatre outils ; la carte réponse dit
« Pas encore confirmé ici » tant que personne n'a vu (d75c7e1, 27e1310).
Alternatives au même goût, tirées du catalogue (c9050b9). Sucre et calories
pour 3 801 boissons sur 4 455, récoltés une fois chez Open Food Facts et figés
dans data/nutrition.js (34fa5c2, 67c6268). On cesse d'afficher des absences
(f7c6874) ; la liste des magasins passe de 190 à 103 px par carte (2d56ec4).

**La carte de la fiche, honnête et lisible.** La légende est tirée du
comptage réel des pins ; la vue cadre sur moi et le plus proche, plancher de
zoom 11 ; « 2 possibles · +10 plus loin » (d23325c, 00033fa, ee502e0,
1d02814). L'en-tête sépare « en rayon » et « possibles » (5feb257, 14d7b84).
Retour revient d'où l'on vient (8fd8b69). Les autres magasins restent sur la
carte, gris, sinon on ne peut pas déclarer un stock là où l'app l'ignore
(ecec465). Un contrôle avant mise en ligne parcourt les écrans et échoue à la
moindre erreur JavaScript (349a9f7).

**Le verre et le sonar.** Le carré de chargement devient un verre qui se
remplit, plein quand l'app est prête, et un sonar aux quinze endroits qui
attendent (8fc8e82). La couleur du verre se gagne avec le niveau et se
choisit dans Paramètres ; la règle Firestore en fait une vraie récompense
(81dede6).

**Le compte Magofeed natif.** Adresse et mot de passe sans Google, liaison
avec Google sur un même compte, les inverses qui manquaient (se déconnecter,
délier, changer, supprimer). Le piège : sans e-mail de vérification, Firebase
détruit le mot de passe à la première connexion Google (3c38b45). Trois trous
mesurés à l'émulateur : « mot de passe oublié » disait qui est inscrit,
changer d'adresse était impossible, changer de mot de passe ne déconnectait
pas le voleur (598cc92). 28 scénarios sur les vraies fonctions, dans la CI.

**Le balayage des affirmations.** Partout où l'app affirmait ce qu'elle ne
savait pas. Le bouton Waze n'avait jamais fonctionné (743853e). Confirmer un
stock depuis un pin n'enregistrait rien (92838de). Huit gestes annonçaient des
points que rien ne versait ; Ilias a tranché : l'app dit la vérité plutôt que
de hausser le barème (7bea75a, 8b01fb9, 40dc561). Le désabonnement e-mail
n'écrivait rien (3aa9645). La nutrition n'invente plus de contenance et se
tait quand elle se contredit (e07db97). « Zéro » n'est pas « on ne sait pas »
(40e9515).

**Les horaires.** Un bouton d'administration promettait de ne rien écraser et
aurait effacé les horaires saisis par les commerçants : débranché (0f5f90d).
À 23 h, la puce « Ouvert » montrait 100 devinettes pour 18 faits ; trois tas
désormais : ouverts, fermés, inconnus (485de49). Le fichier d'horaires sait
se refabriquer : récolte hebdomadaire le lundi à 03h17, garde-fous de volume
et de dérive, une clé par ligne, et rien n'est écrit dans Firestore (068dfe9).
La première récolte a appris que le fichier couvre Lille et pas la frontière
belge, et qu'Overpass cite les trois quarts des valeurs (9bf60c4, 12cc371).

**L'app se tient à la verticale** sur Android, iOS et web (bb8405b). L'APK
installable est produit à côté du .aab (8341068). Le build iPhone pour
TestFlight existe, non vérifié faute de Mac (5dd4c49). Le scanner reconnaît
une canette sans code-barres par la brique IA déjà déployée ; l'utilisateur
confirme toujours d'un tap (1a3bc04). La carte repliée s'ouvre au toucher et
passe en plein écran pour un itinéraire (ff877ff).

### Novembre 2026

**Le serveur ne déployait plus.** Google a retiré Node 20 le 31 octobre ; le
dossier passe à Node 22, mesuré sur le paquet assemblé (9cca8a7). Rien ne
figeait les versions : package-lock.json versionné, npm ci, engine-strict, et
un garde-fou qui lit la table des runtimes du CLI (3c55998, de26532). Un
journal de chasse appelait une fonction avant sa déclaration (0fc201e).

**Le commerçant, de bout en bout.** Un paiement ne prouve pas qui tient une
boutique (18bb083). Revendiquer demande trois preuves : numéro d'entreprise à
clé vérifiée, téléphone de la boutique, photo d'un code du jour écrit sur
place (55a3147). Répétition générale sur émulateurs, filmée : le pass complet
est offert au lancement, l'admin change le pass sans console (5442899). Huit
gérants fictifs relisent le parcours : guide, « Modifier ma fiche », alertes
serveur au gérant, 317 épreuves de règles (c0e1701). 114 textes traduits ; le
✓ du gérant remet vraiment en stock (81aa699).

**Les notifications arrivaient au mauvais endroit.** Le tap ouvrait toujours
l'accueil : le service worker ne lisait pas le lien là où FCM le met
(ccf5781). Le bouton de mise à jour disait « à jour » hors ligne (3be2595).
Une traduction périmée pouvait s'épingler pour tout un déploiement à cause du
cache de dix minutes de GitHub Pages (4330909). L'APK a un lien permanent en
release, sans compte GitHub (95bed5e).

**La carte au doigt.** Deux doigts déplaçaient déjà l'aperçu, et le plein
écran les tuait pour de bon (1fef07d). « +10 plus loin » n'est pas une porte
(ed7f5bf). « Aldi Paris » ne montrait qu'un Aldi sur huit à cause d'un
dédoublonnage de villes homonymes (eae5133). Les cartes démontées recevaient
encore des ordres ; initLeafletMap devient idempotente ; le contrôle avant
mise en ligne redevient vert après des semaines de rouge (4019afd, 22eb570).
Un seul chargeur de regroupement, Overpass au calme, zoom 13 de 2,8 s à
0,3 s (229f9dc).

**Les doublons, à l'envoi.** Un nom déjà au catalogue ouvre sa fiche au lieu
d'en créer une ; l'ordre des mots est ignoré ; cinq doublons déguisés tombent,
4 455 fiches puis 4 450 (fd5fd94, 9b109fd). Banc de torture : triple-tap et
double-envoi ne cassent plus rien (df6e63a). Audit par personas : quatre
failles hautes et seize moyennes corrigées (43e3ac2).

**Le vert se mérite.** Trois endroits traitaient le rayon probable comme une
preuve : la pastille « Près de toi », l'élargissement de la recherche, le
signal de demande (49fe0c0). Le repli du remplissage d'enseignes écrivait des
pastilles vertes en base avec une provenance inventée (8ef7aed). La
déclaration de marque : une collab est un seul document, aucun magasin
modifié, affichage toujours signé « Annonce par X », outil d'administration
qui refuse l'alcool avant d'écrire, 322 épreuves (fe1b89c, f6dbab8, 1cc2542).

**Les points de la chasse n'arrivaient jamais.** Ils tombaient dans un champ
que personne ne lit ; une colonne pointsChasse entre dans la somme, et la
règle ferme la porte (1a2c2d2, 327 épreuves). Un outil recalcule tous les
scores sans gonfler ceux jamais figés (1d2b863). Relecture adverse : l'ancienne
colonne, écrivable depuis un navigateur, ne doit pas être payée ; elle est
comptée et affichée, et c'est une personne qui décide (5368cd6).

**Démarrage et hors ligne.** Une clé localStorage corrompue tuait l'app ;
journal des erreurs clients vers l'administration (c3c7459). Le service
worker n'interrompt plus personne en pleine saisie (178 mises en ligne en
66 jours), installe le bon code malgré le cache de dix minutes de GitHub
Pages, et a une page de repli (0c3875b). Liste non rebâtie au retour, catalogue
indexé, splash qui n'attend plus (04e831b). Firestore en long polling : le tas
JavaScript montait à 1,1 à 1,6 Go au premier lancement et iOS tuait la page ;
90 à 101 Mo après (93c52d9). Les photos ont un cache et le stockage plein ne
perd plus les favoris (b8f1637).

**Les alertes admin et la chaîne.** Un secret non déclaré rendait le secours
e-mail muet ; tout refus de poussée ouvre le secours ; un bouton teste la
chaîne entière (36ec4e2). Un déploiement Pages en échec ne se relance jamais :
une exécution neuve, sinon il devient irréparable (c07741f). Une fusion avait
laissé trois marqueurs de conflit dans index.html (d043f2d). Le build iPhone
est sauté tant que la clé Apple est absente (9577739).

## Les décisions prises et pourquoi

### Sécurité

- **La clé Firebase web est publique par conception.** Elle est dans la page,
  comme chez tout site Firebase. Ce qui protège, c'est firestore.rules : tout
  ce que le client peut écrire, n'importe qui peut l'écrire. Toute
  modification des règles passe par le banc sur émulateur (327 épreuves au 24
  novembre). Reste à restreindre la clé par référent HTTP (DEPLOIEMENT-
  SECURITE.md §4). App Check n'est pas activé : sans initialisation côté app,
  il couperait tout.
- **Les points ne sont jamais écrits par le client.** Le serveur recalcule le
  score depuis les preuves (reports, discoveries, pointsChasse, pointsOfferts).
  La règle users/{uid} tient une liste d'interdits, champsServeur() ; toute
  colonne calculée par le serveur s'y ajoute. Le compteur local n'est qu'un
  affichage optimiste, écrasé au prochain chargement du profil.
- **Les photos de preuve sont réservées à l'administrateur.** La photo du code
  du jour vit dans shopClaims, lisible par l'admin et le demandeur, effacée à
  la décision. La vitrine d'un commerce, elle, est publique et bornée à douze.
- **Aucun secret dans le dépôt.** Clés de signature Android, compte de service
  Firebase, clés Apple, clés Stripe : tout vit dans les secrets GitHub ou dans
  firebase functions:secrets:set. Le .gitignore refuse les fichiers de clés.
  Personne de légitime ne demandera jamais une clé dans une conversation.
- **Les positions publiques sont arrondies** au dixième de degré (environ
  11 km) : croisées avec un profil public, des coordonnées précises donneraient
  le quartier d'une personne nommée. Le profil public ne porte jamais d'e-mail.
- **Le lien gérant-boutique** vit dans merchants/{uid}, lisible par son seul
  propriétaire, plus dans stores.owner.

### Monétisation

- Tout ce qu'un commerçant paierait existe et est offert : pass à trois
  niveaux (aucun, frigo, complet), écrit par l'admin seul ; vitrine ; annonce ;
  tableau de bord. La caisse Stripe est écrite et débranchée.
- Ligne rouge : un paiement n'achète jamais un signal de confiance sur la
  carte. La pastille bleue se gagne ; une publicité s'achète et se voit.
- Reprise quand trois conditions sont réunies : l'app dans les stores, trois
  commerçants actifs par semaine, une structure juridique (numéro
  d'entreprise). Tant qu'une manque, MONETISATION-decision.md reste une note.
- Le don existe (une carte du profil, une ligne des réglages, une demande
  unique après la troisième contribution) et ne débloque rien : dès qu'un
  paiement débloque quelque chose, c'est un achat soumis aux stores. Il
  s'allume en remplissant DON_LIEN dans index.html.

### Langues

- Le texte français est la clé. tr("Ta zone") suffit si l'entrée existe dans
  data/textes.js avec ses traductions : anglais, néerlandais, allemand,
  espagnol, italien, portugais, turc, polonais, arabe, chinois.
- verifier-textes.mjs doit sortir à zéro ; francais-restant.mjs mesure les
  phrases françaises hors table (74 au 25 novembre) et ne doit pas monter.
  L'écran d'administration reste en français, par choix, et ses fonctions sont
  nommées dans cet outil.
- Au déploiement, la table est découpée en un fichier par langue ; un
  francophone n'en télécharge aucun.

### Catalogue

- Zéro alcool, pas même 0,0 % : data/alcool.js, barrière à l'écriture partout
  (catalogue, annonces, déclarations de marque, imports de commerces).
- Chercher et identifier ne sont pas la même chose. La recherche canonise
  (« sans sucre » vaut « zero ») ; l'identification compare les mots tels
  qu'écrits (chez Red Bull, Sugarfree et Zero sont deux recettes). Une
  contenance n'est pas une fiche ; pur jus et jus sont deux produits ; une
  couleur est souvent un parfum. Les fusions passent par DRINK_MERGES, qui
  suit rayons, favoris et veilles ; aucune chaîne de redirection n'est tolérée.
- Un rayon probable (enseigne, type de commerce, annonce de marque) n'est
  jamais un stock. Seul un humain allume le vert.
- La nutrition est récoltée une fois et figée dans data/nutrition.js, bornes
  0 à 40 g de sucre et 0 à 100 kcal ; on ne devine jamais une contenance.

### Comment on teste

- outils/essai-*.mjs : 37 bancs qui font tourner le vrai code dans un vrai
  navigateur ou contre l'émulateur, sans réseau sortant. Règle : un test est
  prouvé dans les deux sens, il échoue sur l'ancien code et passe sur le
  nouveau ; un test qui passe des deux côtés ne prouve rien.
- outils/controle-avant-mise-en-ligne.mjs parcourt les écrans et doit dire
  « TOUT EST VERT ». outils/controle-deploiement.mjs vérifie que la commande
  de déploiement emporte tout ce qu'index.js exige (trois fois mordu).
- functions-a-deployer/tests-regles : le banc des règles Firestore (Java
  requis) et le banc des comptes contre l'émulateur Auth, tous deux bloquants.
- outils/repetition-commercant.mjs rejoue le parcours du gérant à cinq rôles,
  filmé. ESLint, même version que la CI, avant chaque poussée.

### Comment on déploie

- **pages.yml**, à chaque poussée sur main : épreuves des règles, ESLint,
  allègement du site, estampillage du service worker (vérifié), publication.
  Si un déploiement Pages échoue, ne jamais le relancer : lancer une
  exécution neuve.
- **serveur.yml**, à la main (bouton « Run workflow ») : règles, index,
  fonctions, en Node 22 avec npm ci. Volontairement manuel : il touche aux
  données de vrais gens et à une facture.
- **android.yml**, à la main : .aab pour la Play Console, APK installable,
  release GitHub avec lien permanent.
- **ios.yml**, à chaque poussée sur main et à la main : construit l'app et
  l'envoie sur TestFlight depuis une machine Apple louée. Sauté tant que les
  secrets Apple ne sont pas posés.
- **horaires.yml**, le lundi à 03h17 : récolte des horaires belges, commit
  seulement s'il y a un changement, puis déclenche pages.yml.
- **lint.yml** à chaque poussée sur main.

## Où on en est (fin novembre 2026)

- Le site est en ligne et se publie à chaque poussée. Le serveur se déploie
  depuis GitHub ; 36 fonctions exportées au 1er novembre, sauvegardes
  quotidiennes déployées.
- Mesures connues : 34 137 magasins (16 septembre), 4 450 fiches et 6 650
  codes-barres, 3 801 fiches avec nutrition, 169 comptes dont 164 sans point
  (13 octobre), 178 mises en ligne entre septembre et novembre.
- Le parcours commerçant est complet et répété sur émulateur. Aucun
  commerçant réel n'a encore été démarché.
- Android : un APK signé avec lien permanent. iOS : le workflow attend ses
  secrets. Aucune des deux apps n'est dans un store.
- La déclaration de marque est prête de bout en bout ; aucune collab n'est
  déclarée.
- Une réécriture native en React Native et Expo a été commencée dans un autre
  fil (dossier mobile/, v1 : recherche, fiche, carte, « Y aller »). Elle ne
  porte ni confirmation, ni scan, ni points, ni chasse. Rien n'est décidé entre
  continuer l'app actuelle et cette réécriture ; le site reste la référence.

## Ce qui reste

Les décisions qui attendent Ilias :

1. **Les secrets Apple pour TestFlight** : APPSTORE_ISSUER_ID, APPSTORE_KEY_ID,
   APPSTORE_PRIVATE_KEY, APPLE_TEAM_ID, à poser dans GitHub (Settings,
   Secrets). Le build iPhone part tout seul ensuite. Il faut un compte Apple
   Developer (99 $ par an) et un compte Play Console (25 $ une fois).
2. **Continuer l'app actuelle ou la réécriture Expo de mobile/.** Les deux
   parlent à la même base ; la réécriture repart de zéro sur tout ce qui fait
   vivre l'app (confirmer, chasser, scanner, points). À trancher avant d'y
   remettre du temps.
3. **Kombucha et kéfir dans la liste des mots alcool** (data/alcool.js). Ils y
   sont parce que la fermentation laisse des traces d'alcool et que la règle
   est « pas même 0,0 % ». Mais ce sont des boissons vendues comme sans alcool,
   et une fiche bloquée ne s'affiche nulle part, donc personne ne peut la
   signaler. À décider : garder la règle stricte, ou les retirer de la liste.
4. **Déployer le serveur** après les derniers lots : points de la chasse,
   recalcul des scores, alertes commerçant et admin. Vérifier que la dernière
   exécution verte de serveur.yml est postérieure au 26 novembre.
5. **Les points de l'ancienne colonne « pts »** : comptés et affichés par le
   recalcul, pas versés. Regarder les valeurs (un petit multiple de cinq est
   une vraie confirmation, un grand nombre rond ne l'est pas), puis décider.
   Et regarder la liste des comptes jamais figés avant de figer : un compte à
   999 999 points écrit depuis une console y figure.
6. **Nettoyer les pastilles vertes inventées** : les magasins portant la
   provenance « missions 1-5 (07/2026) » sans qu'on y soit allé. Un outil
   d'administration de vingt lignes suffit ; c'est une suppression de données
   de production, donc une décision.
7. **La migration geohash** : code prêt des deux côtés, 43 % de lectures en
   moins mesurées, derrière l'interrupteur MAGO_GEOHASH_READY à false. À faire
   à deux, une fois, sur toute la base.
8. **Restreindre la clé web par référent** et, plus tard, App Check.
9. **La monétisation**, aux trois conditions ci-dessus. Numéro d'entreprise
   d'abord (guichet d'entreprises), puis Stripe en mode empreinte.

Les chantiers techniques ouverts, pour un prochain fil :

- essai-carte-fiche.mjs est instable sans réseau (Leaflet chargé du CDN) et
  essai-signalement reste à 91/92 : servir les octets épinglés depuis un
  cache, comme essai-carte-demontee.
- Les pins peuvent chevaucher la bande d'information de l'aperçu de carte
  (branche plancher de cadrerSurLesPins, noté dans ed7f5bf). L'étiquette
  verifiedSource « photos rayon (07/2026) » est en dur. Pas de CSP complète.
- Snacks et friteries : growth/compter-snacks.js mesure d'abord de combien la
  carte grossirait, à lancer depuis le PC d'Ilias (Overpass est injoignable
  depuis les conteneurs de travail).
- Côté commerçant : déléguer à un employé, déplacer le pin, alerter le gérant
  quand quelqu'un cherche près de chez lui (COMMERCANT.md). Une ligne de test
  dans searchLog à effacer depuis la console Firebase.

## Où chercher

| Besoin | Document |
|---|---|
| Comprendre le code, le lancer, les contrôles | README.md |
| Déployer le serveur, les droits de la clé, les sauvegardes, les décisions en attente | DEPLOIEMENT-SECURITE.md |
| Le détail des fonctions serveur et la commande PowerShell de secours | functions-a-deployer/README.md |
| Les règles de sécurité, avec le raisonnement de chacune | functions-a-deployer/firestore.rules |
| Les index Firestore, et pourquoi un seul fichier | INDEX-FIRESTORE-a-creer.md, functions-a-deployer/INDEX-A-DEPLOYER.md |
| La bascule des points vers le serveur | functions-a-deployer/BASCULE-POINTS-ET-PARRAINAGE.md |
| Le parcours du commerçant et sa répétition | COMMERCANT.md |
| Ce qui est décidé et reporté côté argent | MONETISATION-decision.md |
| Le chemin de l'argent, Stripe, les dons, les arnaques | ARGENT-COMMENT-CA-MARCHE.md |
| Les textes des fiches store | STORE-LISTING.md |
| Publier sur Google Play et l'App Store, permissions, captures | STORE-SUBMISSION.md |
| La réécriture Expo, chantier parallèle non décidé | mobile/README.md |
| Dépôt de concept et de marque ; stratégie et mesures OSM ; vidéos et kit réseaux | PROPRIETE-INTELLECTUELLE/, growth/, promo/GUIDE-PUBLICATION.md |
| Les bancs d'essai | outils/ (essai-*.mjs, controle-*.mjs) |
| Avant et après des écrans refaits ; provenance des horaires belges | apercu-*.html, data/horaires-osm-be.meta.json |
| Le pourquoi de chaque changement | git log, les messages de commit |

## Journal des fils

Format : une date, ce qui a été livré, pourquoi. Deux ou trois lignes par
fil. Les plus récents en bas.

- 2026-12-05 : écriture de HISTORIQUE.md, la chronique du 15 septembre au
  27 novembre 2026 (214 commits), pour que le projet garde sa mémoire quand
  les conversations changent.
- 2026-12-05 : le chargement du demarrage (fbLoadNearbyStores) passe par le
  chemin leger REST au lieu du SDK : sur une base fabriquee de 4 865 magasins,
  2,5 Mo au lieu de 10,1 Mo, premier lot a 1,8 s au lieu de 5,1 s (reseau simule
  a 20 Mbit/s). Pourquoi : le long polling rallongeait le premier chargement et
  `drinks` (96 % des octets) etait presque tout jete. Le SDK reste le filet,
  inchange, sur toute anomalie. Preuve : outils/essai-demarrage-leger.mjs (23
  epreuves ; sur l'ancien code 8 sur 13 echouent). Limites dites : l'« avant »
  mesure est le meme contenu en documents entiers, pas le SDK (injouable hors
  ligne) ; la memoire du SDK ne se mesure que sur iPhone.
- 2026-12-05 : PREMIERE TRANCHE de index.html posee. Les 444 dernieres lignes
  du bloc <script> de 31 225 lignes vivent dans app/90-demarrage.js, un
  `<script src>` classique, sans etape de construction. Pourquoi ce choix,
  conseille par une amie developpeuse : un fichier de 39 431 lignes est
  illisible, et un `<script src>` s'execute exactement la ou il est ecrit,
  donc l'ordre d'execution ne change pas d'un octet. Mesure : le code recolle
  est IDENTIQUE a l'octet au code d'avant la coupe (1 382 243 caracteres,
  commentaires et blancs retires). Preuves : outils/essai-source-app.mjs
  (20 controles), outils/essai-tranche-absente.mjs (8 controles : sans la
  tranche, le filet de demarrage s'affiche — mesure, pas suppose), et neuf
  regles de outils/controle-deploiement.mjs qui tiennent d'accord les cinq
  listes ou une tranche doit figurer (balises, APP_SHELL, pages.yml, l'app
  installee, l'estampille ?v=).
- 2026-12-05 : les 16 outils qui lisaient index.html lisent maintenant l'app
  RECOLLEE (outils/source-app.mjs). Pourquoi : sans ca, chaque tranche sortie
  du fichier leur devenait invisible SANS QU'AUCUN ESSAI NE ROUGISSE — mesure :
  essai-navigateur tombait de 91 a 90 epreuves. Le garde-fou ne reconnaissait
  que `readFileSync` alors que 15 fichiers sur 19 lisent avec `await readFile`.
- 2026-12-05 : l'arabe s'affiche enfin de droite a gauche (dir="rtl" pose par
  setLang, donc au demarrage comme au changement de langue). Pourquoi : l'app
  servait a un lecteur arabe une page montee a l'envers — premier onglet a
  gauche, fleche de retour du mauvais cote. Mesure avant de basculer, sept
  ecrans en 390x844 : 118 elements depassent l'ecran en ltr, 117 en rtl (les
  memes rangees de pastilles qui defilent), zero erreur JavaScript des deux
  cotes. Au passage, deux fuites vues sur les captures arabes : le bouton
  « Activer ma position » n'appelait pas tr() et sa traduction n'existait pas ;
  l'onglet « Recommandées » reclamait une cle (segReco) qu'AUCUNE des onze
  langues ne portait — il restait donc francais en arabe comme en chinois.
  Nouveau compteur dans outils/verifier-textes.mjs : toute cle reclamee par
  l'app (data-i18n ou _tr) et absente de data/i18n.js fait rougir le
  deploiement en se nommant. L'ecran Chasse passe de 69/70 a 70/70.
- 2026-12-05 : une fiche de boisson ouverte pendant que les magasins chargent
  ne peut plus tourner dans le vide pour toujours. Pourquoi : la fiche attend
  l'evenement fbStoresLoaded, que le chargement emet quand il reussit ET
  quand il echoue — mais pas quand le reseau accepte la connexion sans jamais
  repondre (Wi-Fi de gare, portail captif, quota epuise). Ni succes ni erreur,
  donc aucun evenement, donc un squelette qui tournait sans fin. Une minuterie
  de 15 s dit desormais que la liste n'arrive pas et propose de reessayer, sans
  jamais pretendre qu'il n'y a aucun magasin. Preuve : outils/essai-fiche-sans-
  reponse.mjs (11 controles), qui sert la page une seconde fois avec la
  minuterie repoussee pour montrer le defaut d'avant.
- 2026-12-05 : correctif du correctif, et il valait la peine. La minuterie
  du squelette (livrée une heure plus tôt) RETIRAIT l'écoute de
  fbStoresLoaded en même temps qu'elle affichait son message. Sur un réseau
  lent, les magasins arrivaient juste après et la fiche restait bloquée sur
  « la liste n'arrive pas » pour toujours, données en main. Attrapé par
  essai-retour, qui a fait rougir le portail : vert 10 fois sur 10 avant,
  rouge 2 fois sur 9 après, vert 10 fois sur 10 une fois corrigé. L'écoute
  reste maintenant en place et la fiche se refait toute seule ; un douzième
  contrôle l'éprouve. Au passage : la liste des « essais connus pour
  échouer » de CLAUDE.md était fausse sur quatre entrées sur cinq, et elle
  disait de ne pas s'occuper de essai-retour — c'est-à-dire d'ignorer la
  seule mesure qui ait attrapé cette régression. Liste remesurée.
- 2026-12-05 : 19 outils à navigateur sur 37 mesuraient l'app SOUS l'écran
  d'introduction. Trouvé en prenant une simple capture : « magoOnboard=1 », la
  clé que CLAUDE.md recommandait, ne suffit plus — l'écran « Magofeed · 1 sur
  5 » est tenu par magoob. Ce que ça faussait, mesuré avant/après sur les mêmes
  outils : essai-chinois comptait 285 caractères chinois sur l'écran Messages,
  il y en a 28 ; essai-carte-fiche sortait en « SCÈNE NON JOUÉE » depuis des
  semaines parce que sa carte était couverte — il est vert depuis, trois fois
  sur trois, et il est entré dans pages.yml. Nouvelle règle de
  controle-deploiement.mjs : un outil qui pose magoOnboard sans magoob est
  refusé, en se nommant. La liste des « essais connus pour échouer » de
  CLAUDE.md, fausse sur ses cinq entrées, est remesurée.
- 2026-12-05 : l'écran Confidentialité disait la vérité de travers. Il
  annonçait une position de chasse « arrondie à environ 11 km » ; la case fait
  11,12 km du nord au sud mais ~7 km d'est en ouest à Bruxelles (un degré de
  longitude rétrécit vers le nord), et on situe donc le compte à 6,58 km au
  pire. Le commentaire du code disait juste depuis le début (« environ 11 km
  sur 7 ») : c'était l'écran qui arrondissait la promesse. Texte corrigé dans
  les onze langues, et l'épreuve 1h de scenarios/vie-privee-et-compte.mjs
  vérifie maintenant la promesse telle qu'elle est faite. Les deux scénarios
  d'émulateur ont été relancés pour la première fois depuis longtemps :
  decouvertes 36/44, vie-privee 73/79 — ce sont des trouvailles réelles, pas
  des épreuves cassées, et elles sont notées pour un prochain chantier.
- 2026-12-05 : trouvé en regardant le site PUBLIÉ, pas le dépôt. Un téléphone
  en arabe affichait un accueil entièrement arabe — sauf deux lignes :
  l'en-tête (« Bonsoir, Lynx Éclair 500 ») et les compteurs (« 8 du jour ·
  4450 en tout »). La langue était bien chargée ; c'était un problème d'ordre,
  setLang ne redessinait pas ces deux-là, et traduirePage ne peut pas les
  atteindre puisque leur texte porte déjà un pseudo et des chiffres. Deux
  appels ajoutés dans setLang. Preuve : outils/essai-entete-traduite.mjs
  (8 contrôles, branché), qui sert le site ALLÉGÉ — un fichier par langue,
  comme en ligne — et ralentit ce fichier de 700 ms : sans ce retard la course
  n'existe pas et l'essai serait vert pour rien. Ma première version servait
  le dépôt tel quel et son témoin était vert : elle ne mesurait rien.
- 2026-12-06 : les huit trouvailles de la veille (découvertes et vie privée)
  ont été reprises une par une, puis **attaquées par des vérificateurs
  adverses**. Les huit propositions ont été réfutées au moins une fois, sur
  mesures — dont deux que j'aurais livrées sans eux. Ce qui a été livré est ce
  qui ne touche **aucune règle Firestore**, pour une raison qu'un vérificateur
  a formulée mieux que moi : une règle arrive en production dès que serveur.yml
  tourne, alors que l'app installée sur un téléphone ne change qu'après un
  build TestFlight — une règle plus stricte que la plus vieille app ferait
  taire des contributions en silence.
  - **Un dessin sur 23 laissait sortir du balisage.** data/drinkart.js porte
    23 gabarits de canette ; 22 échappent le nom du parfum avant de l'écrire
    dans le SVG, un seul ne le faisait pas (milkis, qui interpolait FL brut).
    C'était atteignable malgré nomPropre : un nom écrit en entités HTML ne
    porte aucun chevron littéral, donc il traverse toute garde qui ne cherche
    que `<` et `>`, et discoveryIconHTML le **décode** volontairement avant de
    dessiner, pour réafficher les vieux noms pollués. La balise `<text>` se
    refermait et un lien s'insérait dans chaque carte. Chaîne mesurée de bout
    en bout. Preuve : outils/essai-dessins-echappes.mjs (11 contrôles, les 23
    gabarits avec un nom puis une marque hostiles — 46 essais — et un passage
    témoin qui retire la garde d'une copie en mémoire).
  - **Le vote d'une découverte mentait.** voteDisc créditait 2 points et
    affichait « +2 pts ! » avant d'appeler le serveur ; fbVoteDiscovery avalait
    le refus dans un catch muet. Quand le serveur disait non, la marque « déjà
    voté » restait pour toujours et le bouton ne revenait jamais : la voix
    était perdue sans que personne ne le sache, ni la personne, ni le journal
    des plantages. Désormais trois états (« Voter », « Vote en cours… »,
    « ✓ Voté »), rien d'annoncé avant la réponse, et sur refus la voix rendue
    et la marque **retirée** — un deuxième essai est inoffensif, votedBy
    n'accepte que la création. On ne nomme **aucune** cause : un vérificateur a
    mesuré quatre causes distinctes pour un seul permission-denied (déjà voté,
    fiche sans champ votes, votes non numérique, fiche effacée entre la lecture
    et l'écriture), et le code ne les distingue pas. Garde-temps de 12 s pour
    le hors ligne, où le SDK ne tranche jamais. Preuve :
    outils/essai-vote-decouverte.mjs (27 contrôles dans un vrai navigateur,
    plus un passage témoin qui remet l'ANCIENNE voteDisc et reproduit le
    mensonge exact : « +2 pts ! », votes=4, marque posée, bouton disparu —
    pendant que le serveur refusait).
  - **Le magasin de « Je sais où ! » était perdu.** Il partait avant que le
    document existe : les règles lisaient resource.data.by sur un document nul
    et refusaient, le refus était avalé deux fois, et la mémoire du magasin
    était déjà effacée. Il part maintenant avec la création. **Et c'est ici que
    la vérification adverse a changé le correctif** : la proposition voulait
    supprimer le rattrapage tardif ; un vérificateur a mesuré que ça aurait
    fait PERDRE le magasin dans les deux états où il arrive aujourd'hui (la
    fiche existe déjà côté serveur sans être dans la liste locale, qui ne porte
    que les 150 plus récentes et les 60 plus votées). Le rattrapage est donc
    gardé, déplacé après la naissance du document, et le magasin n'est oublié
    que si le serveur a accepté CE magasin.
  - **Le rescan ne garde plus ce qu'il a annoncé.** addDiscovery finissait par
    un catch vide. On défait le vote, le nom, la marque et les points, et on le
    dit. La découverte reste dans la liste locale : on ne jette jamais une
    contribution.
  - Deux libellés (« Déjà voté par toi · », « Déjà suggérée par la communauté
    · ») existaient dans data/textes.js depuis toujours mais, collés à un
    chiffre, devenaient inatteignables par la passe DOM : ils restaient en
    français dans les dix autres langues.
  - scenarios/decouvertes.mjs : **36/44 → 41/48**. Quatre épreuves neuves
    (8i-8l) mesurent les quatre états où le nouvel ordre peut tomber, des deux
    côtés : ce que porte le serveur, et si le téléphone a gardé son magasin
    pour un prochain essai. Et 8a, qui comptait pour un ÉCHEC du banc alors
    qu'elle mesurait exactement le défaut constaté, est réécrite en
    reproduction (`doitEchouer`) et passe au vert.
  - **Ce qui n'a pas été livré, et pourquoi.** La moitié RÈGLES de la
    trouvaille du rescan est écartée : deux vérificateurs ont mesuré qu'elle
    laisserait n'importe quel compte connecté — compte anonyme compris, l'app
    en crée un automatiquement — écrire le nom de la découverte d'un autre,
    deux fois par document (poser « Produit &lt;id&gt; » remet l'état
    renommable), sans trace de qui l'a fait, et sans aucun filtre alcool côté
    serveur : fiche « Leffe Blonde Triple 8,5% » fabriquée, votes=3, donc
    PRÊTE sous le bouton Promouvoir de l'administrateur. L'épreuve 8e reste
    donc rouge, et sa note dit tout ça.
  - **Un compte supprimé emporte maintenant sa position de chasse.** `/hunts`
    est `allow read: if true` : la carte `seekers` porte un uid et une position
    arrondie par chercheur. Supprimer son compte n'y touchait pas, et
    l'administrateur ne pouvait pas les effacer non plus. `fbDeleteAccount`
    retire ses entrées avec `deleteField` — pas `null`, qui laisse la clé donc
    l'uid en clair — pour chaque chasse de `drinkWatches`, **avant**
    `deleteUser` : après, le jeton est parti et les règles refusent tout. Là
    encore la vérification adverse a changé le correctif : la proposition
    ouvrait une branche admin dans `firestore.rules` ; `removedKeys()` rend un
    Set dont on ne peut pas nommer l'élément, donc aucune règle ne distingue un
    compte parti d'un chercheur **vivant**, et la branche aurait laissé
    l'administrateur effacer la date `at` figée que `crediterEntraide` lit pour
    payer l'entraide. Reste ouvert : les entrées des comptes **déjà** supprimés,
    qui demandent une Cloud Function.
  - **L'écran Confidentialité disait moins que ce que la base publie.** Il
    affirmait que les chasses partagées sont « le seul endroit public ». Mesure
    à l'émulateur : faux. `/discoveries` est lisible par tous et porte le pseudo
    en clair plus les magasins ; `/stores` aussi. Un visiteur **sans aucun
    compte** remonte donc « Alice » vers « Delhaize Ixelles » et ses
    coordonnées exactes. Un compte **bloqué** par Alice lit la même chose, et ça
    reste après suppression du compte. Trois puces corrigées ou ajoutées
    (Position GPS, Trouvailles, Profil public) dans `index.html` **et**
    `privacy.html`, avec leurs dix traductions. L'écran Amis ne présente plus
    « tu vois ses derniers gestes » comme un privilège de l'amitié. Et le
    commentaire de `firestore.rules` qui disait « agrégées, sans noms » est
    corrigé : c'est la position qui est arrondie, pas l'identité.
    Preuve : `outils/essai-vie-privee-ecran.mjs` (19 contrôles, les trois puces
    à l'écran en français **puis traduites en arabe** sur le site allégé, plus
    un passage témoin qui remet la phrase fausse).
  - `scenarios/vie-privee-et-compte.mjs` : **73/79 → 75/81**. Et le contrôle 9c,
    qui était **vert à tort** parce qu'il testait la *valeur* de `seekers.dave`
    (donc `null` passait) au lieu de la *clé*, teste maintenant la clé.
  - **Ce qui attend un déploiement serveur** (une tâche dédiée porte le dessin
    exact validé par les vérificateurs) : le rescan d'une découverte sans nom,
    les bornes de taille des découvertes, l'effacement des orphelins par
    l'administrateur, et la position au mètre dans `hunts`. Les quatre
    demandent `serveur.yml` avec `quoi=tout`, **et** un build TestFlight
    d'abord : une règle plus stricte que l'app installée ferait taire des
    contributions en silence.

### 06/12/2026 (fin de soirée) — deux chantiers mesurés, deux corrections refusées

Huit agents, deux chantiers, **et les deux correctifs proposés ont été réfutés
par mesure**. Ce qui suit est donc surtout du savoir acheté cher, pas du code
livré ; je l'écris ici parce que la prochaine session ne doit pas le repayer.

- **Les bornes de texte des découvertes ne sont PAS « à venir » : elles sont
  déjà déployées.** `functions-a-deployer/firestore.rules` l.852-858 borne, à la
  création, `name<=60`, `brand<=40`, `cat<=30`, `byPseudo<=24`. Mesure émulateur :
  60 unités acceptées, 61 refusées. Et `size()` compte des **unités UTF-16**,
  mesuré par quatre sondes qui séparent les trois hypothèses (60 « é » acceptés,
  60 caractères chinois acceptés → ce ne sont pas des octets ; 30 emoji acceptés
  mais 31 refusés → ce ne sont pas des points de code). À la **mise à jour**, les
  règles ne bornent **rien** : un `name` de 300 passe.
  Conséquence vivante : un nom OpenFoodFacts long (mesuré sur une fiche réaliste :
  203 caractères, et l'app concatène la marque devant le nom, l.13452) est refusé
  pour toujours, et l'app dit « réessaie ». C'est un cul-de-sac. Tâche 40.
- **Pourquoi couper le nom en silence serait pire que le défaut.** Trois
  vérificateurs indépendants, chacun avec sa lunette, ont refusé le correctif, et
  chacun avec un chiffre : couper avant la fourche anti-doublon emporte les mots
  de fin qui distinguent une variante, donc **57 découvertes perdues sur 60**
  (0 sur 60 avant), et `confirmFamilyFormat` relie en prime le code-barres du
  produit neuf à l'ancienne fiche ; un seul témoin pour deux champs fait dire
  « nom trop long » alors que le nom n'a pas bougé d'un caractère ; un
  `maxlength="60"` sur `#dispute-name` rend le champ **effacement-seulement**
  quand un script y a posé 211 caractères (mesure 3/3, `validity.tooLong` reste
  faux, et l'indice juste en dessous promet « corrige-le si besoin ») ; et le
  correctif ne livrait pas son essai : trois dérives posées en même temps
  laissaient **tout vert**, banc des 350 compris.
- **La fuite pseudo + magasin a neuf routes, pas deux.** La première analyse en a
  mesuré trois et recommandé une option ; un vérificateur l'a réfutée en
  mesurant que cette option laisse **cinq routes ouvertes** — parce que l'uid
  n'est pas écrit sur un seul document public mais sur cinq (`stores.addedBy`,
  `photos.par`, `annonces.par`, `hunts.seekers[uid]`, `chasseCodes.par`), et que
  `/users` reste l'oracle qui rend un pseudo à partir d'un uid. La seule option
  mesurée qui ferme vraiment coupe cet oracle, donc **ferme le profil public** —
  et le rendre autrement demande une Cloud Function. C'est une décision d'Ilias.
  Tâche 43, avec les neuf routes, le coût dans le seul ordre possible, et les
  **31 crans perdus sur cinq scénarios** du banc, dont deux qui *plantent* au
  lieu de rougir.
- **Deux trouvailles que personne ne cherchait.** N'importe qui peut écrire le
  pseudo d'un autre dans `stores.confirmedBy` : l'app affiche alors « Vu par
  Alice · hier » pour une boisson qu'Alice n'a jamais vue (tâche 41, et le code
  le sait déjà : l.21862 refuse de payer les points pour cette raison). Et un
  chevron peut entrer dans un pseudo, aucune des quatre sources ne passant par
  `nomPropre` : inoffensif aujourd'hui car **les cinq rendus échappent, vérifiés
  un par un ce soir**, mais la garde est au rendu et non à l'écriture — la même
  asymétrie que `data/drinkart.js` l.947 documente (tâche 44).
- **Livré, lui** : les trois derniers totaux d'épreuves figés du dépôt sont
  retirés (`COMMERCANT.md` disait « 342 », le README « 280 » deux fois ; le banc
  rend **350/350**, remesuré). `serveur.yml` et `DEPLOIEMENT-SECURITE.md` avaient
  déjà retiré le leur en expliquant pourquoi. Et la consigne de `CLAUDE.md` qui
  demandait de *mettre à jour* ce nombre dans trois fichiers fabriquait le défaut
  qu'elle croyait éviter : elle dit maintenant de ne le reporter nulle part.

- **Première livraison du chantier « fuite pseudo + magasin » : le profil
  public ne nomme plus le magasin.** Ilias a tranché, question posée avec les
  trois options et leurs coûts mesurés : *on ferme, et on garde le classement*
  (un tableau d'honneur des 30 premiers calculé sur le serveur, sans
  identifiant). Première tranche, **client seul, aucun déploiement serveur** :
  `fbSyncUserStats` n'écrit plus le nom du magasin dans un geste, et
  `ppGestesHTML` ne le lit plus du tout — y compris pour les gestes **déjà en
  base**, que la migration n'a pas encore nettoyés. Les 44 phrases de
  `data/i18n.js` ont perdu leur « chez {s} » dans les onze langues. Sans
  déploiement de règles : `gesteValide` (`firestore.rules` l.107) fait déjà
  `hasOnly(['t','d','s','j'])` avec `'s'` **optionnel**, donc le retrait ne
  peut refuser aucune écriture, même depuis une app encore en cache.
  **Le second défaut, trouvé en mesurant le premier** : le repli qui retirait
  « chez {s} » quand il n'y avait pas de magasin était la regex
  `/\s\S+\s\{s\}/` — elle suppose un mot entre deux espaces. **7 chaînes sur 44
  cassaient** : 4 en turc, où « {s} » *ouvre* la phrase, et 3 en chinois, où il
  n'y a pas d'espace. Elles affichaient « {s} » en clair. Le retrait du magasin
  les rend sans objet, donc les deux défauts tombent ensemble.
  Et la puce « Profil public » disait « la boisson, **le magasin** et le jour » :
  elle dit maintenant ce qui est vrai des deux côtés de la fenêtre — le magasin
  n'est plus publié, celui des vieux gestes reste en base jusqu'au nettoyage
  (dix traductions ; au passage une faute polonaise corrigée, « napojój »).
  Preuve : `outils/essai-gestes-sans-magasin.mjs`, **26 contrôles**, trois
  passages verts sur trois, branché dans `pages.yml` (`essai-workflows`
  129/129 → **130/130**). Il appelle la vraie fonction dans un vrai navigateur,
  sur un geste qui **porte** un magasin puis sur un geste qui n'en a pas, en
  français, en turc et en chinois — et son passage témoin remet l'ancien corps
  **et** les anciennes chaînes pour retrouver les deux défauts. Les deux
  premières versions de cet essai étaient d'ailleurs rouges par ma faute : mon
  propre commentaire contenait le motif que le contrôle cherchait, et mon
  témoin n'avait qu'un jeu de gestes, donc il ne pouvait pas reproduire un
  défaut qui n'apparaît que *sans* magasin.

- **Plus aucun outil du dépôt n'est attaché à cette machine — et le garde-fou
  couvre enfin tout le monde.** Les **huit derniers** portaient encore
  `import("/opt/node22/…")` puis `executablePath: "/opt/pw-browsers/chromium"` :
  `essai-annonce-affichage`, `-marque`, `-outil`, `essai-firestore-reseau`,
  `essai-hors-ligne-probables`, `essai-nutrition-hors-ligne`,
  `essai-vert-merite`, `repetition-commercant`. Tous passent par
  `outils/navigateur.mjs`, tous relancés, **les huit sont verts**.
  **La vraie trouvaille est ailleurs** : le contrôle qui interdit un chemin de
  machine ne lisait que les outils **lancés par un workflow** — c'est écrit noir
  sur blanc dans son commentaire. Les autres pouvaient donc pourrir librement,
  et le jour où l'un entre dans un workflow il casse le déploiement : c'est
  exactement l'histoire que ce même commentaire raconte (« quatre fichiers sont
  entrés dans un workflow après »). Le contrôle lit maintenant les **137 outils
  hors workflow** aussi. Vérifié en posant un faux coupable : il rougit en
  nommant le fichier et le motif, puis redevient vert une fois le témoin retiré.
  **Deux conséquences que la conversion a déterrées, et c'est le garde-fou qui
  les a dites.** `essai-hors-ligne-probables` coupait par une **liste de refus**
  de neuf familles d'hôtes — une liste laisse sortir tout ce qui n'y figure pas.
  Inversé en route universelle : seul le serveur local passe, et il refuse et
  **compte 47 requêtes** qui sortaient avant sans que personne le sache. Et
  `essai-firestore-reseau` a basculé dans l'autre population : sa coupure passe
  par une route **à fonction** (tout refusé sauf 127.0.0.1, plus le seul hôte
  que chaque scène mesure), forme que le motif littéral du contrôle ne reconnaît
  pas. Il rejoint `essai-amorcage` dans l'exception, avec sa mesure écrite, et
  l'exception reste verrouillée à deux noms. Le cran de la dette passe de
  **7 à 0** et ne doit plus remonter.

- **Un chevron ne peut plus entrer dans un pseudo, et la garde est passée du
  rendu à l'écriture.** Mesure du 06/12 : aucune des **quatre** sources de
  `magopseudo` ne passait par `nomPropre`, la seule fonction qui retire `<` et
  `>`. Un pseudo posé à `<img src=x onerror=alert(1)>Ju` produisait
  `byPseudo = "<img src=x onerror=alert"`, chevron ouvrant **intact**, et les
  règles Firestore ne vérifient que `is string` et `size() <= 24`.
  **Il n'y avait pas de trou vivant, et l'essai le dit** : les cinq rendus de ce
  pseudo échappent, vérifiés un par un. Ce qui change, c'est *où* la garde vit :
  une garde au rendu tombe le jour où un sixième rendu oublie `sanitize`, et
  `data/drinkart.js` l.947 documente le cas où cette asymétrie a déjà mordu — un
  nom en entités HTML traverse `nomPropre` sans chevron littéral, puis
  `discoveryIconHTML` le **redécode** exprès avant de dessiner. Un seul
  nettoyeur, `pseudoPropre`, et les quatre portes y passent : la saisie de
  l'introduction, le `prompt()` du changement de pseudo (aucun `maxlength`
  possible), le pseudo qui revient **du compte Firestore**, et ce qui est déjà
  dans le stockage local — nettoyé une fois au chargement, sans quoi les comptes
  existants auraient continué à publier un chevron indéfiniment. Un pseudo qui
  ne garde rien après nettoyage ne remplace plus l'ancien en silence : l'app le
  dit, en dix langues. Preuve : `outils/essai-pseudo-propre.mjs`, **18
  contrôles**, deux passages témoins qui retrouvent le chevron, trois passages
  verts sur trois, dans `pages.yml`.
- **Le dernier rouge connu du dépôt est réparé — et la cause qui y était écrite
  était fausse.** L'épreuve 4b de `essai-demarrage-leger` était rouge une fois
  sur trois. Le fichier expliquait que la coupure tuait une « poignée de main »
  du canal long. **Mesure, en élargissant sa propre trace** (qui coupait avant
  le `from`, c'est-à-dire avant la seule partie qui décide) : sur 32 requêtes de
  canal, **aucune n'est une poignée de main nue** — toutes portent déjà un
  `addTarget`, et le motif du compteur est juste (il reconnaît « stores » 7 fois
  sur 30). La vraie cause, lue dans trois passages de 4b étiquetés par scène :
  tout étant **coupé**, le SDK réessayait avec un délai qui double, et sa cible
  `stores` pouvait rester derrière des écoutes de documents au-delà des 90 s de
  patience (passage rouge : discoveries, documents, documents, documents, et
  jamais `stores`). Corrigé en **répondant** au canal — 200, corps vide — au
  lieu de le couper : rien ne sort du conteneur, un corps vide ne porte aucun
  document donc aucun faux magasin n'apparaît (4e rend toujours 783), et quand
  4b passe, l'attente est de **0,8 à 1,3 s** là où c'était « une seconde ou
  jamais ».
  **MAIS J'AI CONCLU TROP VITE, ET JE ME SUIS CORRIGÉ LE MÊME JOUR.** J'avais
  écrit ici « six passages sur six verts, et l'essai entre dans `pages.yml` ».
  Les six passages étaient réels ; la conclusion était fausse. Remesuré après un
  redémarrage du conteneur : **1 rouge sur 3** machine au repos, **6 rouges sur
  6** pendant que d'autres travaux tournaient. Le défaut est **sensible à la
  charge** : sous charge, les 90 s de patience ne suffisent pas. La cause que
  j'avais trouvée était donc réelle et utile, mais ce n'était **pas la seule**.
  L'essai est **ressorti de `pages.yml`** le même jour, avec la raison écrite sur
  place : un essai rouge une fois sur trois dans le gate obligerait Ilias à
  relancer un déploiement à la main, puisqu'un déploiement Pages en échec ne doit
  jamais être rejoué. `essai-workflows` : 130 → **131**.
  **ET IL Y AVAIT PIRE QUE 4b, trouvé en cherchant.** Cet essai construit le SDK
  Firebase localement avec esbuild ; quand esbuild manque, `preparerSdk()` rend
  `null` **sans rien dire** et la doublure laisse alors le navigateur
  **télécharger le vrai SDK** depuis gstatic. L'essai mesure le réseau au lieu de
  l'app, et se déclare vert ou rouge sans prévenir. C'est exactement ce que le
  redémarrage a produit : `/tmp/outillage` effacé, esbuild disparu, 4b à 3 rouges
  sur 3 — et j'ai d'abord cru à une régression de l'app. Il **s'arrête maintenant
  en code 2** et nomme le remède ; vérifié en cachant esbuild.

### 06/12/2026 (fin) — deux défauts visibles, trouvés par des vérificateurs qui cherchaient autre chose

Deux manches de conception sur la fuite pseudo + magasin, **six verdicts, six
réfutations**. Aucun des deux dessins n'est livré, et c'est le bon résultat :
chacun aurait fait mentir l'app. Mais les vérificateurs ont trouvé au passage
deux défauts **vivants**, indépendants du chantier, et ceux-là sont livrés.

- **Signaler une rupture laissait la fiche dire « Vu par X · hier »** pour la
  boisson qu'on venait de déclarer absente. Mesure : des **dix** appelants de
  `fbConfirmStock`, **neuf** étaient appariés à `_noterObservation` ; le seul qui
  ne l'était pas est la branche « rupture » de `report()`. Or c'est
  `_noterObservation` qui pose l'observation sur l'objet magasin **en mémoire**,
  donc sans elle `vuParInfo` lisait encore la vieille confirmation positive —
  jusqu'à l'arrivée de l'instantané Firestore. Une ligne. Et le commentaire de
  `_noterObservation` **affirmait** qu'elle était appelée par tous les chemins de
  confirmation : c'était faux à cause de cette ligne, et cette phrase non mesurée
  a fait tomber un dessin entier le même jour. Elle nomme maintenant les dix.
- **Deux écrans disaient deux choses du même signalement.** Pour un objet de
  chasse dont le verdict vaut encore `null` — la personne n'a pas répondu
  « elle y était ? » — `renderAlertsCard` affirmait « **Trouvée** · Delhaize ·
  400 m · hier », tandis que `renderTrouveesSemaine`, sur la **même** donnée,
  affichait « vu · hier ». Les commentaires de `renderAlertsCard` disent
  eux-mêmes que ce point « n'est qu'un SIGNALEMENT ». Corrigé par
  `_tr("seenWord")` : déjà traduit dans les onze langues, déjà employé par
  l'autre écran, **zéro texte neuf**.
- **Le contrôle qui manquait, et c'est le vrai apport.**
  `outils/essai-observation-honnete.mjs` compte les appelants de
  `fbConfirmStock` et exige que chacun ait son `_noterObservation` à proximité :
  un onzième appelant posé sans son observation fera rougir le déploiement en se
  nommant. Sa limite est dite dans le fichier — il mesure une **proximité** de
  quarante lignes, choisie parce que le plus éloigné des dix vrais est à
  trente-deux, mesuré et non deviné. Un découpage par accolades paraîtrait plus
  précis : c'est ce qu'un dessin réfuté le même jour avait fait, et son découpage
  tronquait les fonctions à 12 %, 25 %, 57 % et 69 % sans que rien ne le dise.
  **14 contrôles**, deux passages témoins (un défaut à la fois), trois passages
  verts sur trois, dans `pages.yml`. `essai-workflows` : 131 → **132**.

### 10/12/2026 — « La recherche des commerces a echoue » : un seul serveur, et aucun secours

Ilias cherche Cancun et lit « La recherche des commerces a échoué ». Son mot :
« avant le monde entier générait des magasins existant, et maintenant plus
rien, je ne sais pas ce qui change à chaque fois ». **Rien ne changeait chez
lui.** Mesure faite le soir du 09/12 depuis un navigateur, avec la requête
exacte de l'app : Cancún n'est pas vide — OpenStreetMap y connaît **75
commerces** — mais `overpass-api.de` a répondu « 502 — at capacity » **quatre
fois de suite, en 30 ms**, puis a rendu ces 75 commerces en **36,8 s**, pour un
délai d'abandon de 40 s. Les deux miroirs mesurés le même soir étaient eux
aussi en panne (kumi.systems : « runtime error » en XML **avec un code 200** ;
maps.mail.ru : 504). Un service extérieur, gratuit et partagé, qui marche par
intermittence — et l'app concluait au premier refus.

- **Les quatre chemins Overpass ne connaissaient qu'un serveur**, sans recours,
  alors que ce même fichier portait déjà une liste de miroirs vingt mille
  lignes plus bas (`_HZ_MIROIRS`, pour les horaires). Nouveau `overpassJSON()` :
  les trois serveurs à la suite, deux tours, une pause de 1,2 s entre les deux.
  Un refus coûte 30 à 600 ms (mesuré), donc six tentatives ratées coûtent moins
  de deux secondes — seule une vraie réponse est lente. Un corps qui commence
  par `#` ou `<` est un refus, même quand le code HTTP dit 200 : c'est la règle
  que `_hzPoster` appliquait déjà, et c'est exactement le cas kumi.systems.
- **Le secours existait et ne servait jamais.** Overture Maps (74 millions de
  lieux, sur notre propre serveur) n'était appelé que si OpenStreetMap avait
  *répondu* moins de cinq commerces. S'il ne répondait pas du tout — le cas le
  plus fréquent — on affichait « échec » sans jamais consulter le second
  fournisseur. Désormais le `.catch` passe la main à Overture. Et si Overture
  ne trouve rien non plus, la zone n'est **pas** marquée « faite » pour une
  semaine : échec noté, nouvel essai dans dix minutes, sinon une panne
  passagère condamnerait le quartier jusqu'au mercredi suivant.
- Preuve : `outils/essai-overpass-miroirs.mjs`, **15 contrôles**, deux passages
  témoins qui rejouent l'ancien code sur les mêmes serveurs truqués et doivent
  échouer, trois passages verts sur trois, dans `pages.yml`.
  `essai-workflows` : 132 → **133**.
- **Ce qui n'est PAS mesuré, et qu'il ne faut pas deviner :** les notifications
  de nouveaux utilisateurs, qu'Ilias dit ne plus recevoir. Vérifié seulement que
  les Cloud Functions répondent (`chercherCommerces` rend bien UNAUTHENTICATED
  à un appel nu, donc elle est déployée et vivante) et que le projet est en
  forfait Blaze. `notifyAdminNewUser` est un déclencheur Firestore : son silence
  n'est pas expliqué. Chantier à part.

### 10/12/2026 (soir) — le correctif d'Overpass ouvrait un trou, bouche avant qu'il ne morde

Ilias remet une capture : Cancún, 20h02, toujours « La recherche des commerces
a échoué ». En relisant le chemin que le correctif de l'après-midi venait
d'ouvrir — et qui ne s'exécutait **jamais** avant lui — un cas manquait.

`chercherCommerces` (commerces-monde.js l.261) répond `{ok:true, deja:true,
ajoutes:0, trouves:N}` quand la zone a déjà été lue ce mois-ci : ses commerces
**sont** dans la base. Ma règle lisait « zéro ajout » comme « on ne sait
toujours rien » et affichait « échec » — pour une zone pourtant lue, et à
chaque ouverture jusqu'à la fin du mois, puisque la réponse ne change plus.
Une zone lue est une zone lue : elle est désormais marquée faite.
`essai-overpass-miroirs` : 15 → **17 contrôles**, et les deux nouveaux ont été
vus rouges avec le correctif retiré, puis verts trois fois sur trois.

**Toujours pas mesuré, toujours pas deviné :** les notifications. Ilias dit
n'avoir pas été prévenu, et son propre récap affiche « 1 NOUVEAU » le même
jour — c'est un signal, pas une cause. L'outil qui tranche existe déjà :
Administration → *Journal des alertes* → **Envoyer une alerte de test**
(`testerAlerteAdmin`), qui rend les chiffres bruts (combien d'administrateurs,
combien de jetons, combien de poussées parties, le code d'erreur exact de
Google). Tant que ces chiffres ne sont pas lus, toute cause avancée serait
inventée.

### 10/12/2026 (nuit) — « out center 200 » jetait les trois quarts d'une ville, en silence

Cancún marche. Ilias demande alors la seule bonne question : « je sais pas
s'il y a tous les magasins affichés ». Mesure, dans la boîte de 2,5 km que ce
chemin interroge :

| | commerces dans 2,5 km |
|---|---|
| Cancún centre | **75** |
| Bruxelles centre | **751** |
| Paris Châtelet | **1657** (715 Ko, 39,7 s) |

Le plafond était de **200**. Overpass ne prévient pas qu'il a coupé : il rend
200 commerces, l'import les écrit, et la zone est marquée faite **pour une
semaine**. Dans sa propre ville, Ilias perdait **551 commerces sur 751** sans
qu'aucun écran ne le dise — et ce défaut-là est bien plus ancien que la panne
d'Overpass d'hier.

Porté à **800**, et pas plus : c'est la valeur que l'autre chemin
(`autoOsmForArea`, la carte qu'on promène) utilise déjà en production,
`fbImportStores` écrit par lots de 400 donc deux lots suffisent, et 1657
commerces pesaient 715 Ko pour 39,7 s — hors de question sur un téléphone.
Les centres plus denses que 800 continuent de se remplir en promenant la
carte, cellule par cellule.

`essai-overpass-miroirs` : 17 → **19 contrôles**. Au passage, l'épreuve 8 est
passée rouge en écrivant les deux nouvelles : l'espion posé sur
`overpass-api.de` restait prioritaire et renvoyait l'épreuve suivante sur le
vrai réseau. `pg.unroute()` après usage. Un essai qui mesure le réseau au lieu
du sujet est un essai qui ment ; celui-là l'a dit tout seul.

### 11/12/2026 — le système autonome, et son premier cycle réel

Ilias ne veut plus découvrir les bugs lui-même. Mis en place : la mémoire
`pilotage/` et un moteur (`outils/moteur/`) qui choisit une tâche, la prouve
par un essai rouge, la corrige, la fait juger par une porte mécanique puis
par un sous-agent qui n'a pas vu le travail, et pousse une branche `auto/*`.
**Il ne pousse jamais main.** Livré éteint : Ilias l'allume.

Premier cycle, T-001, trouvé par l'audit et non par un utilisateur : après
une suppression de compte incomplète, le message « N donnée(s) à retirer »
restait en français dans les neuf autres langues. Le contrôleur indépendant
a d'abord REFUSÉ (le service worker échappait à la coupure réseau de
l'essai), puis ACCEPTÉ. Le cycle a aussi révélé trois défauts du moteur
lui-même, corrigés avant la livraison. Batterie complète du jour :
61 essais, 46 verts, les 15 autres classés dans pilotage/TESTS.md.

**11/12/2026 — moteur autonome, T-009.** Les cinq essais de carte téléchargeaient Leaflet depuis cdnjs, injoignable
dans le conteneur du moteur : 0/5 mesurés. Un module partagé (outils/leaflet-local.mjs) lit d'abord node_modules, en
1.9.4 / 1.5.3 seulement ; preuve outils/essai-leaflet-local.mjs. Après : 5/5 mesurés, 4 verts ; essai-retour bute sur gstatic (T-010).

### 12/12/2026 — zones bondées : piles de points au lieu des boules noires

À 2h, Ilias envoie deux captures de l'écran « Magasins » à Laeken et écrit
« Rien a changé » : la tâche validée la veille (T-013) était 5e dans la file
du moteur. Faite en direct : les groupes deviennent des piles de 2-3 points
aux couleurs des magasins + « +N » discret ; dans la rue, gros pin seulement
pour les magasins sûrs, certifiés ou qui ont la boisson cherchée, les autres
en petits points à initiale (zone touchable 32 px). Preuve :
outils/essai-carte-piles.mjs, rouge avant, vert après.
Leçon pour le moteur : une demande qu'Ilias vient de valider passe devant.

### 12/12/2026 — piles de points en version vive

Ilias, devant la première version en ligne : « transparent, fade, pas attirant ». Causes trouvées dans le code :
points gris pour les magasins sans enseigne, voile d'opacité .4 + noir et blanc sur ceux qui n'ont pas la boisson,
le tout sur une carte déjà en gris. Version vive : points pleins 18 px (24 px dans la rue) contour blanc et ombre,
or Magofeed au lieu du gris, « +N » orange, pop à l'apparition, plus aucun voile. essai-carte-piles mesure tout ça
(épreuves E) : rouge sur la version pâle (5 échecs), vert sur la vive.

### 12/12/2026 — captures avant/après à chaque cycle (T-003)

Le moteur a désormais des yeux : `node outils/captures-ecrans.mjs --avant origin/main` photographie six écrans
(accueil, recherche, fiche boisson, fiche magasin, carte, réglages) en clair et en sombre, taille iPhone, réseau
coupé, magasins fabriqués, heure figée, et dessine en rouge ce qui a bougé. Il avertit sans bloquer : c'est le
contrôleur indépendant qui regarde les images. Images ignorées par git (48 par cycle gonfleraient le dépôt).

### 12/12/2026 — le parcours de base joué de bout en bout (T-011)

`outils/essai-parcours-base.mjs` joue, sans réseau et avec cinq magasins fabriqués, le trajet complet : ouvrir, chercher,
fiche, magasin vert le plus proche, « Y aller », confirmer en rayon avec un prix, revenir. Le trajet tient (17/17, ×3).
Il a trouvé cinq accrocs, chacun mesuré à chaque passage et devenu sa tâche (T-021 à T-025), dont deux qui comptent :
les boutons de l'itinéraire cachés sous la barre d'onglets, et une confirmation faite hors ligne annoncée mais perdue.

### 13/12/2026 — le pop des pins, partout et une seule fois

Ilias : « parfois ils spawnent sans animation […] ça doit marcher partout ». Mesuré : seuls les piles et les points de rue
faisaient le pop ; points de ville et de quartier sans rien, gros pins d'Explorer coupés (ancien anti-crash), fiche boisson
et choix de magasin sur une autre animation (« pinIn »), et chaque reconstruction de la carte refaisait poper ce qui était
déjà là. Désormais un seul pop (magoPop) sur tous les dessins, et installerPopPins (index.html) retient ce qui était à
l'écran pour ne pas le rejouer. Preuve : essai-pop-partout.mjs, branché dans pages.yml.

### 13/12/2026 — l'accueil dit ce qui est en rayon à deux pas (T-014)

La carte « Autour de toi » comptait les magasins sans parler des boissons. Elle ouvre maintenant sur « Près de toi
maintenant » : les boissons confirmées en stock à moins de 1 km (solde positif, dernière observation ni négative ni
vieille de 30 jours), une par boisson, sur le magasin le plus proche ; un tap ouvre la fiche. Rien de confirmé : pas
de rail. Preuve : outils/essai-pres-de-toi.mjs (6/27 avant, 28/28 ×3 après), branché dans pages.yml. Le contrôle a
attrapé une injection par un nom de magasin à guillemets (sanitize n'échappe pas ") : attr() dans tout attribut.

### 14/12/2026 — « Y aller » : Annuler et Google Maps de nouveau touchables (T-023)

Sur la fiche boisson, la carte plein écran restait SOUS la barre d'onglets malgré son z-index 8500 : .screen porte un
transform, qui enferme la carte « fixe » dans son contexte d'empilement. Un doigt sur « Annuler » ou « Google Maps »
touchait l'onglet dessous. La barre se retire tant que cette carte est en plein écran (app.css, body:has sur l'écran
allumé). Le carré vide du bandeau reçoit une flèche. Preuve : essai-parcours-base, 2 ECHEC avant, 19/19 après.

### 15/12/2026 — une confirmation faite sans réseau finit par partir (T-025)

Sans réseau, l'app disait « enregistré · +3 pts » et le geste était perdu : module Firebase absent, ou écriture gardée
seulement en mémoire par le SDK. Les quatre écritures du stock (confirmer, ajouter, prix, rapport) sont maintenant décrites
(envoiDecrire), gardées dans localStorage « magoEnvois » si le réseau manque ou si l'accusé tarde (8 s), puis rejouées par
envoisVider. Aucune règle Firestore changée. Preuve : outils/essai-envoi-hors-ligne.mjs (faux SDK), branché dans pages.yml.

### 15/12/2026 — horaires : un outil pour mesurer, pas encore de mesure (T-026)

Avant d'ajouter des sources d'horaires, il faut savoir combien de magasins belges en ont un, et d'où il vient.
outils/mesurer-horaires.mjs le compte en lecture seule, avec les vraies fonctions de l'app et le tracé de la frontière.
La mesure n'est pas faite : le réseau des sessions refuse la base. Elle attend un accès d'Ilias. Aucun chiffre inventé.

### 16/12/2026 — les messages « à trous » sont traduits (T-002)

toast() cherche la phrase entière dans la table ; « Rattaché à » + nom + points n'y est jamais, donc 39 messages restaient
en français dans les dix autres langues. Ils passent par trh() et un modèle (49 ajoutés). Au passage, les noms ne sont plus
échappés avant toast(), qui écrit du texte (« & » devenait « &amp; »). Preuve : outils/essai-toast-a-trous.mjs, qui exige
maintenant zéro hors administration et joue 29 gestes dans les dix langues.

**18/12/2026 — dessin des boissons sans photo (T-016, cycle autonome).** 272 boissons sans photo tombaient sur le gabarit
générique : une canette étroite dont la carte de boisson ne montre que le milieu, nom à 4-9 px, « 33cl » sur des canettes
de 25, eaux en canette. Refait dans data/drinkart.js (cinq formes selon le format puis la catégorie, étiquette blanche en
Space Grotesk, contraste AA calculé). Preuve : outils/essai-dessin-generique.mjs (rouge 11/17 avant, vert 17/17 après).
- 17/12/2026 : prototype interactif de la direction D (prototypes/fusion-d/, branche exp/prototype-fusion, hors production et hors moteur). Pour que la direction soit jugée sur un vrai ressenti iPhone avant tout code dans l'app.
- 17/12/2026 : « Pour toi » sur l'accueil (app/80-pour-toi.js, branche exp/pour-toi, pas sur main). Suggestions calculées sur les favoris, notes, scans et recommandations de l'utilisateur + marque et saveurs lues dans le nom ; en dessous de 3 signaux, rien n'est proposé ; une boisson confirmée près de toi passe devant. Preuve : outils/essai-pour-toi.mjs (10 contrôles).
- 17/12/2026 : cartes « Pour toi » refaites dans la grammaire de « À découvrir » (la boisson d'abord, la raison en un mot), diversité imposée (une fiche par famille, une par marque d'abord, trois par raison) et boissons vues près de toi toujours devant. Site de test séparé : outils/construire-test.mjs + .github/workflows/test.yml, projet Firebase de test, refus de construire s'il reste une mention de la production. En attente de la création du projet de test par Ilias.
- 17/12/2026 : accueil « Vitrine » dans la vraie app (app/85-vitrine.js, branche exp/vitrine, pas sur main). Radar d'une ligne dont la carte complète s'ouvre en feuille ; Découverte du jour (196 px, même règle que « Boisson du moment », qu'elle remplace) avec mystère facultatif ; explorer par saveur aux vrais comptes ; gestes Déjà goûtée / Je veux la trouver (vraie veille) / Pas pour moi qui nourrissent « Pour toi » ; choix de saveurs pour les nouveaux ; ordre des blocs selon les habitudes ; interrupteur magoVitrine=0. Preuve : outils/essai-vitrine.mjs (17 contrôles).
- 17/12/2026 : Vitrine peaufinée — couleurs franches en sombre, scanner central en disque orange, photos réelles préférées au dessin générique (gabarits de marque gardés), « Déjà goûtée » neutre (c'est la note qui dit si on a aimé), « Pas pour moi » annulable (bouton Annuler + liste des boissons masquées). Nouvel essai outils/essai-isolation-test.mjs : le site de test ne tente aucune requête vers la production ; il tourne dans test.yml avant chaque déploiement de test.
- 18/12/2026 : finitions Vitrine (branche exp/vitrine, site de test) — plus jamais d'image cassée (illustration de repli partout), en-tête qui se resserre au défilement, choix des saveurs sur une ligne (250 → 92 px), étiquette dessinée fidèle à la marque (Sangaria n'est plus « RAMUNE »). Audit « nouvel arrivant » rendu à Ilias avant tout changement plus large.
- 18/12/2026 : vues ≠ scans (ouvrir une fiche ne fait plus progresser le badge Scanneur ; acquis figé dans magoScanBase, rien remis à zéro), navigation avec libellés et « Chasse » sous une cible, un seul scanner orange, introduction en deux écrans, « Bonjour » seul tant que le pseudo est celui tiré au sort. Preuve : outils/essai-finitions.mjs (7 contrôles). Branche exp/vitrine, site de test.

**18/12/2026 — le rond « i » de la carte suit l'en-tete (T-020, cycle autonome).** La hauteur de l'en-tete de la carte
(--exhead) etait mesuree une seule fois, avant que les puces de filtre soient dessinees : le rond « i » et le haut de la
feuille restaient 20 a 30 px trop haut, a moitie sous les puces. exploreSuivreTete la remesure a chaque changement de taille
(ResizeObserver, remesure manuelle sur les vieux iPhone). Preuve : outils/essai-rond-legende.mjs (11/19 avant, 19/19 ×3 apres). La feuille, posee en pixels,
voit son decalage recalcule a chaque remesure (sinon « Voir la liste » glissait), sans rien reafficher pendant une fiche
magasin ou un itineraire (refus du controle independant sur un premier jet, corrige).

**19/12/2026 — hors ligne, les magasins gardes sans attendre (T-021, cycle autonome).** Les magasins du cache IndexedDB
(« stores:last ») n'etaient lus qu'apres un minuteur fixe de 6 s ; lireMagasinsGardes les lit des le demarrage et redessine
aussi l'accueil. Un fbStoresLoaded vide qui ne vient pas d'applyStores (echec reseau) ne les efface plus. L'annonce
« Mode hors-ligne » reste a 6 s si le telephone se croit connecte. Preuve : outils/essai-magasins-hors-ligne.mjs (5/9 en echec avant, 10/10 x3 apres). Une vraie reponse « zone vide » du serveur n'est ni recouverte par le cache ni annoncee « hors ligne » (refus du controle independant sur un premier jet, corrige).

- 20/12/2026 (exp/vitrine, site de test seulement) : fiche boisson à la manière de la Vitrine — en-tête à la couleur de la boisson (assombrie pour le texte blanc), ses saveurs lues dans le nom, les trois gestes (Déjà goûtée, Je veux la trouver, Pas pour moi, chacun réversible). T-022 corrigé : la fiche recalcule la distance des magasins depuis la position actuelle (essai-fiche-vitrine, 9/9). Bandeau de test logé dans l'encoche.

- 20/12/2026 (exp/vitrine, site de test seulement) : enquête « 1 magasin · Bruxelles ». Mesuré en lecture seule : production 35 189 magasins (2 101 dans 12 km de Bruxelles, 1 686 après réunion des doublons), base de test 0. Le magasin affiché était un faux « Carrefour Ixelles » écrit en dur avec 8 boissons inventées : retiré. Correctifs de carte : zone chargée = cadre affiché (jusqu'à 20 km, et dit au-delà), plafond de pins 1 200 → 3 000 avec regroupement (+1 Mo mesuré), liste au-delà de 80 lignes, horaires inconnus gardés avec « Ouvert », fiche ouvrable hors de STORES, doublon prévenu à l'ajout, en-tête traduit, import d'une zone neuve sans coupe à 150. Preuve : outils/essai-carte-zone.mjs (21/21 ; 16 rouges avant).

- 22/12/2026 (exp/vitrine, site de test seulement) : CAUSE de « aucun magasin » sur l'iPhone d'Ilias trouvée par le relevé #diag. firebase-messaging.js (notifications) ne se chargeait pas dans son Safari (« Load failed ») ; les quatre autres fichiers du SDK, si. Comme le module principal l'IMPORTAIT, le navigateur refusait tout le module : ni base, ni carte, ni position. La vraie app marchait sur le même téléphone. Le module des notifications est maintenant chargé à la demande (chargerMessaging) : s'il est bloqué, seules les notifications le sont, avec un message traduit. Preuve : essai-sdk-notifs-bloque (avant : 4 échecs, « Aucun magasin ici » reproduit ; après : 8/8).
**20/12/2026 — 28 essais de plus au deploiement (T-004, cycle autonome).** Les 41 essais hors pages.yml ont ete passes
trois fois ; 28 verts 3/3 et rapides tournent desormais avant chaque mise en ligne (61 en tout) ; leur tenue sur un
runner GitHub est deduite, pas mesuree. Premier run GitHub : essai-service-worker rouge (son proxy mort n'y laisse pas passer 127.0.0.1), ressorti, comme essai-nutrition-par-nom (vraies requetes a Open Food Facts, ne rougit jamais) ; 26 restent. Les 15 autres sont nommes dans pages.yml avec leur raison, et outils/essai-essais-deployes.mjs rougit si
un nouvel essai n'est ni lance ni explique. Pourquoi : un essai que personne ne lance pourrit sans bruit.

**21/12/2026 — les essais ne sortent plus par le service worker (T-008, cycle autonome).** page.route ne voit pas les requetes
d'un service worker : 13 outils croyaient tout refuser et demandaient quand meme des images et des bibliotheques a Internet
(mesure par un mandataire compteur). outils/navigateur.mjs le bloque desormais par defaut ; un essai qui l'eprouve ecrit
« allow » et s'inscrit dans controle-deploiement.mjs. Preuve : outils/essai-sans-service-worker.mjs (4 echecs sur 6 avant, 6/6 x3 apres).

- 22/12/2026 (production, validé par Ilias : « exact comme ça ») : le SDK des notifications (firebase-messaging.js) n'est plus importé au démarrage mais chargé à la demande dans fbEnablePush. Mesuré sur l'iPhone d'Ilias (site de test, relevé #diag) : Safari refusait ce seul fichier (« Load failed », bloqueur de contenu probable), et cet import manquant faisait refuser TOUT le module Firebase — ni base, ni carte, ni position. Preuve : essai-sdk-notifs-bloque (main d'avant : 3 échecs, « 1 magasin » = le Carrefour Ixelles écrit en dur ; après : 6/6, 52 magasins). Seul ce correctif part en production, sans le reste de exp/vitrine. À SURVEILLER : essai-demarrage-leger 4b, déjà instable, a donné 5 rouges sur 6 avec le correctif contre 2 sur 6 sans ; échantillon trop petit pour conclure.

### 22/12/2026 — sept essais rouges expliqués, aucun défaut de l'app (T-010)
Les essais rouges hors déploiement venaient du conteneur (cdnjs et gstatic refusés), d'essais restés sur l'ancien design
(gros pins, voile gris refusé par Ilias le 12/12) et de mesures de temps bruitées comptées comme verdicts. Avant : 1/7 vert.
Après : 4 verts, 3 « non mesuré » honnêtes. Le SDK Firebase des essais se construit en local (outils/sdk-local.mjs).

### 22/12/2026 — liste et carte : mêmes trois statuts, même ordre « sûr d'abord » (T-017)
Quatre endroits (carte Explorer, liste sous la carte, aperçu et liste de la fiche) calculaient chacun le statut d'un
magasin : un même magasin vert ici, orange là. Une seule fonction désormais (statutStockPour) ; la liste sous la carte
porte la pastille de la fiche et trie sûr d'abord. Preuve : outils/essai-liste-carte-statuts.mjs (6/18 avant, 19/19 ×3 après).

### 23/12/2026 — tour des écrans vides, d'attente et d'erreur (T-018)
Les captures de T-003 ne montraient l'app que quand tout va bien. outils/tour-etats.mjs joue 17 états « quand rien ne
va » × 3 variantes ; 6 défauts listés dans pilotage/ETATS.md, chacun devenu une tâche (T-038 à T-043). Aucun code de
l'app changé. Preuve que la liste tient : outils/essai-etats.mjs (1/5 avant, 10/10 après).

### 23/12/2026 (soir) — l'accueil dit la vérité quand la zone est vide (T-038)
« On explore ta zone… » restait affiché pour toujours, réseau coupé ou import OpenStreetMap échoué. nearbyPhaseZone
distingue : on cherche (onde, avec plafond) / pas de réseau / échec / aucun magasin connu (+ « Ajouter un magasin »).
L'import redessine l'accueil à son échec et à sa fin. Preuve : outils/essai-accueil-zone-vide.mjs (4/10 avant, 10/10 ×3).

- 22/12/2026 (branche sortie/vitrine, PRÉPARÉE, pas encore en production — attend le oui d'Ilias) : Vitrine + correctifs de carte + main fusionnés. Retirés pour la production : le panneau #diag et sa sonde, et la « réparation unique » du service worker (fondée sur une fausse piste ; elle rechargeait la page en pleine mesure dans essai-service-worker). Ajouté : une tranche app/ absente fait voir le panneau de panne au lieu d'une Vitrine amputée en silence (essai-tranche-absente 4 échecs → 14/14). essai-horaires mis à la règle d'Ilias du 20/12 (une devinette reste avec « Ouvert », marquée inconnue, jamais comptée ouverte). La tâche T-031 du moteur, numéro déjà réservé, devient T-037.

23/12/2026 — Retours d'Ilias sur le site de test (branche sortie/vitrine, pas en production).
Toute image de boisson s'agrandit au toucher, avec pincement à deux doigts et glissement vers le bas pour fermer ; la vignette de la carte n'est plus un carré blanc après un scan. Le bandeau ne dit plus « Personne ne vend » (on compte des signalements, pas des ventes). Quand personne n'a signalé une boisson, la liste montre les magasins autour et chaque magasin demande « Tu la vois en rayon ? », même sans position. Base de test : 3 110 fiches de lieux copiées (Bruxelles + Liège, champs publics seulement, aucun avis ni prix). Parcours réel vérifié sur le site de test dans WebKit et Chromium (diag/parcours-scan), chaque signalement refusé à la relecture : rien n'a été écrit.

### 24/12/2026 — finitions demandées par Ilias après essai de la Vitrine dans la PWA (branche exp/finitions-2, PAS en production)
Direction artistique validée, aucun redesign. Ce qui était un vrai défaut et ce qui ne l'était pas :
- Radar : il comptait les DOUBLONS (sonde Bockstael, 5 km : 1 164 annoncés, 854 réels). applyStores envoyait la liste brute
  à l'accueil. La carte, elle, compte ce qui est à l'écran : l'écart restant est normal, et désormais écrit.
- Chasses : la liste demandait toutes les chasses et les titrait « près de toi ». Trois groupes : les miennes, celles de ma
  zone, les lointaines repliées. Les positions restent arrondies (vie privée) : une chasse à moins de 7 km est dite locale.
- Tendances : « les plus consultées » était un total depuis le lancement, sans date. Compteurs journaliers ajoutés
  (stats/vuesJ-AAAA-MM-JJ, sans identifiant, règle existante) ; le classement de la semaine part donc de zéro.
- Magasins homonymes : adresse si on l'a, sinon voisin ou position. On n'invente pas de porte d'aéroport.
- Photos : cadrerPhoto donne la même taille de produit partout. 4 007 photos passées au détecteur : 124 dos ou mauvaises
  vues remplacés par la face du même produit, 28 sans meilleure photo passent au dessin (sansPhoto). Le détecteur lit des
  vignettes de 400 px : il peut en avoir manqué.
- Dessin de secours : il sortait en carré BLANC dès que la même boisson était dessinée sur un écran caché (même « id » de
  dégradé deux fois dans la page), et dans Safari parce que le dessin n'avait pas de dimensions (0 pixel de large). Vu dans le moteur de Safari sur le site de test. Chaque dessin a désormais les siens.
- Recommandation : rien n'est écrit avant « Confirmer ma recommandation » ; modifier et retirer ensuite.
- Barre basse, halo du scanner, catégories dans l'en-tête fixe. Partage et « Y aller » pour un magasin connu de la carte seule.
Preuve : outils/essai-finitions-prod.mjs (25 échecs sur main, tout vert ici).
Au passage, essai-retour (rouge une fois sur trois, production comprise) : il appuyait sur « retour » pendant la transition de
140 ms. Défaut de l'essai, pas de l'app ; il attend maintenant la fin de la transition.

### 24/12/2026 — le message court ne se pose plus sur le bandeau de la carte (T-039)
Le toast (96 px du bas) et le bandeau #explore-status (92 px) se chevauchaient : « La carte de fond ne répond pas »
couvrait le bandeau. placerToast (data/ui.js) le monte au-dessus du bandeau quand celui-ci est à l'écran, et au-dessus
du bouton « + Magasin » s'il le rencontre ; sans bandeau, rien ne change. Le débordement latéral, lui, était déjà corrigé (sortie Vitrine). Preuve : outils/essai-bandeau-carte.mjs, fr + de (19/27 avant, 27/27 ×3).

### 25/12/2026 — les états vides traduits jusqu'au dernier mot (T-040)
Recherche sans résultat, carte, fiches boisson et magasin gardaient des morceaux français en anglais et en allemand : des
phrases absentes de la table, et surtout des phrases recollées (« Enseigne » + « ▾ », nombre + « référencée » + « s »)
que la passe DOM ne pouvait pas trouver. 22 phrases entières ajoutées (singulier et pluriel, trUn), openLabel traduit à la source.
Preuve : outils/essai-etats-traduits.mjs (10/37 avant, 51/51 après) ; tour-etats.mjs sait jouer l'allemand.

### 26/12/2026 — « Mes goûts » : choisir plusieurs saveurs, enregistrer, revenir (branche exp/finitions-2, PAS en production)
Retour d'Ilias : toucher Citron enregistrait aussitôt, les suggestions surgissaient et le choix des saveurs disparaissait.
On coche dans un brouillon, « Enregistrer mes goûts » décide, et « Mes goûts » à côté de « Pour toi » rouvre les 30 saveurs
(ajouter, retirer, réinitialiser). La phrase sous le titre ne cite que les sources qui ont vraiment servi. Compte : document
privé users/{uid}/prive/gouts, règle Firestore existante, jamais le profil public ; même compte = le plus récent gagne, choix
fait sans compte = réuni, autre compte sur le même téléphone = jamais mélangé. Supprimer son compte efface ce document, et
aussi le journal de scans, qui restait. Moteur de calcul inchangé. Preuve : outils/essai-gouts.mjs, tests-regles.
Trois points des cartes : pendant l'appui, la photo passait devant le bouton et avalait le toucher (vu dans le moteur de Safari
sur le site de test). Le bouton est sorti du fond qui rétrécit, et fait 44 px.

### 25/12/2026 — 44 px au doigt, sans changer le dessin (T-024)
Pastilles 34 px, coeurs 26 px, croix « Effacer » 13 px : on les ratait au pouce. Un ::before transparent de 44 × 44 au moins
(app.css, en tête) agrandit la zone ; rangées qui défilent remplies par leurs marges ; boîte de recherche en <label>.
Preuve : outils/cibles-doigt.mjs (mesure au doigt, point par point), essai-parcours-base 0/0/0, essai-cibles-doigt 5 échecs sur 16 → 16/16.
Recherches de la fiche magasin, des amis et de l'ajout de boisson passées en <label> aussi ; la croix « Effacer » laisse le curseur dans le champ vide.
captures-ecrans.mjs capture enfin la vraie fiche boisson (#s-results) : avant, « fiche-boisson » montrait la carte d'exploration.
26/12 : mis en ligne après reprise (porte PASSE, contrôle ACCEPTE). Réserve : la zone de la croix mord 5,6 px au bout du champ, notée en T-044.

### 26/12/2026 — connexion sur le site de test, et ce qui suit vraiment le compte (branche exp/finitions-2, PAS en production)
Ilias : « Cette connexion n'est pas encore activée côté Firebase ». Mesuré : le projet de TEST n'avait que l'anonyme.
L'e-mail y est activé par l'API d'administration (compte de service du test) ; Google demande un geste d'Ilias en console.
Trouvé en chemin : les favoris n'étaient sauvés dans AUCUN compte (dix montrés sur le profil, jamais relus) et les scans
faits avant de créer un compte ne partaient pas. Les deux rejoignent users/{uid}/prive/favoris et users/{uid}/scans, à la
connexion comme à la liaison ; deux comptes sur un même téléphone ne se mélangent pas. Les points officiels viennent des
Cloud Functions, absentes du projet de test : leur conservation ne se vérifie là-bas que par l'uid et les compteurs.
Limite connue : se connecter à un compte EXISTANT depuis une session anonyme laisse les points anonymes sur l'ancien uid.
Pastille de Paramètres : initiale claire sur fond clair, réparée.
Suppression de compte : elle restait figée et les données restaient en ligne (deleteDoc après deleteUser n'aboutit jamais, la
session a changé). Les effacements passent par l'API REST avec le jeton pris avant. Mesuré sur le site de test.
Régression du 24/12 corrigée avant toute mise en production : le plafond de slimStores, devenu effectif, retirait les magasins
au-delà de 4 000 dans une zone dense (4 000 affichés sur 4 628). Attrapée par essai-demarrage-leger (1e, 2a, 2f).

27/12/2026 — T-037 : deux essais remis au vert par T-010 entrent au déploiement (pages.yml) : essai-carte-fond (la carte qui se repeint
en arrière-plan ne fausse pas les comptes) et essai-recherche-rendu (le retour d'une fiche ne reconstruit pas la liste). Verts 3/3, et
rouges chacun contre une app sabotée exprès. essai-firestore-reseau reste dehors : rouge 3/3, il cherche encore le nom du magasin sur
l'accueil Vitrine qui ne l'affiche plus (T-045). Contre-épreuve : le scénario A de carte-fond ne rougit pas sans sa garde (T-046).

28/12/2026 — T-041 : sans fond de carte (Leaflet injoignable), la carte Explorer remplit enfin sa liste de magasins : elle
ne savait la charger qu'à partir des bords de la carte. Même requête et mêmes filtres, autour de la position. Le toast
« Carte indisponible » de la mini-carte se tait quand la carte Explorer dit déjà l'échec, et la bulle « Chargement… » reste
éteinte. Base injoignable aussi : magasins déjà connus, sinon « Pas de réseau pour l'instant ». Preuve :
outils/essai-fiche-sans-carte.mjs (rouge 9/19 sur main, 19/19 ×3 après), branché dans pages.yml.

### 28/12/2026 — première publication des finitions refusée par essai-dessin-generique
Deux des 28 boissons passées au dessin (photo de dos retirée) avaient deux lignes de parfum qui se touchaient, seulement avec
le rendu de texte du serveur GitHub. Interligne du parfum 1,24 -> 1,38. L'ancienne version était restée en ligne.

### 28/12/2026 — se connecter sur un appareil neuf écrasait le profil
Ilias, après connexion dans Safari : 663 points, mais 1 signalement, 0 confirmation et un pseudo tiré au sort. Les points,
calculés par le serveur, étaient justes. Un geste fait avant l'arrivée du profil envoyait les zéros et le pseudo de
l'appareil par-dessus le compte (reproduit : outils/essai-profil-connexion.mjs, 3 rouges avant). Désormais on n'écrit pas un
profil qu'on n'a pas lu. « Magonyos » attend aussi le verdict admin au lieu d'être remplacé. Les compteurs déjà perdus ne
reviennent pas seuls.

- **29/12/2026 — Compte d'Ilias réparé, et deux compteurs du profil qui mentaient.** Sur son accord (« oui tout »), après sauvegarde relue dans `_meta/` : pseudo « Magofeed Admin », 84 confirmations et 9 signalements remis sur son compte Gmail (points intacts, 663) ; l'ancien compte anonyme du même nom supprimé. Ensuite, « Scans » et « Découvertes » affichaient 0 alors que le compte en contient 32 et 26 : la base des scans se figeait avant le retour du journal, et les découvertes comptaient les notifications lues. Le profil compte désormais le journal et les découvertes elles-mêmes. Preuve : `outils/essai-profil-connexion.mjs`, épreuves 5 à 8.

- **29/12/2026 — Carte : ce que les captures d'Ilias montraient.** Appui simple, trajet réel et envoi d'un magasin confirmés par Ilias sur son iPhone. Corrigé : la flèche « ↗ » du bouton GPS devenait un emoji bleu sur iOS (dessinée en SVG désormais), l'encadré du magasin à envoyer était plus étroit que la liste, le texte du champ de recherche était coupé, les icônes de l'appui long manquaient de contraste en sombre. Preuve : `outils/essai-carte-fond.mjs`, partie D.

- **29/12/2026 — Codes-barres : un code inconnu ne devient plus une autre boisson.** Les 6 650 codes du catalogue étaient justes (aucun partagé, aucune clé fausse). Le défaut était à côté : pour un code pas encore connu, l'app comparait les noms par morceaux de texte et proposait une autre boisson pour 841 des 4 450 (« Pago Nectar Bio Abricot » → « Pago Abricot », « Auchan Cola zéro » → « U Cola zero »), en la notant déjà dans le journal. Désormais même marque et mêmes mots, ou l'app demande. Les confusions qui restent sont des doublons du catalogue (Boni Jus d'orange / d'oranges, Vichy Célestins…), à fusionner. Preuve : `outils/essai-codes-barres.mjs`.

- **30/12/2026 — Amis : trouver quelqu'un et l'ajouter.** Captures d'Ilias : « Phenix » sans accent ne trouvait rien, quatre « Phénix Magnétiq… » coupés avant leurs chiffres, et son père introuvable. La recherche ignore accents et majuscules, accepte plusieurs morceaux (« phenix 120 »), montre d'abord le nom exact puis les joueurs qui ont des points ; le pseudo s'affiche en entier ; une demande reçue porte le nom du demandeur au lieu de « Un joueur ». Le père, lui, avait installé l'app de TEST (autre base) : celle-ci s'annonce désormais en plein écran une fois installée et s'appelle « Mago TEST ». Preuve : `outils/essai-amis.mjs`. Le même jour, essai entre Ilias et son père sur la vraie app (ami, message, magasin : reçus) : un ami à qui on n'avait jamais écrit manquait dans la liste d'envoi d'un magasin ; il y est maintenant.

- **30/12/2026 — Identité et amis (branche exp/identite, app de TEST seulement).** Nom choisi au lieu d'un pseudo tiré au sort, @identifiant unique garanti par la collection `identifiants`, compte demandé pour les amis et les nouvelles conversations (une session anonyme ne vit que dans une icône d'écran d'accueil), avertissement avant de rejoindre un compte existant. Puis QR code scanné dans l'app, lien d'ami `#a=`, boisson envoyée sans magasin. Essai : `outils/essai-identite-compte.mjs`. Rien en production : il faudra d'abord déployer les règles.
- **31/12/2026 — Un magasin inconnu ne dit plus « 497 référencées » (T-043).** Un night shop dont personne n'a rien signalé présentait les boissons qu'un magasin de ce type a souvent (le rayon probable, voulu pour qu'on aide à vérifier) comme s'il les avait. La fiche et la feuille de carte comptent désormais « vues ici » et « à confirmer », et disent « Personne n'a encore rien signalé ici » quand c'est le cas ; la liste à confirmer reste. Preuve : `outils/essai-fiche-magasin-honnete.mjs` (6/14 sur main, 19/19 après) ; le texte de partage du magasin ne compte plus que les boissons vues, branché au déploiement.

- **31/12/2026 — Scanner, phase 1 de l'audit (app de TEST seulement).** Quatre défauts réparés : les codes validés par l'administrateur sur une boisson du catalogue de base n'arrivaient chez personne (fiche serveur sans nom, jetée : 17 codes retrouvés sur les données réelles, sans toucher à la base) ; un vieux lien faux restait à vie dans le téléphone (reposé une fois, jamais effacé) ; les contenances supposées (2 618 fiches) sont remplacées par `size` ou « Format à confirmer » ; un scan sans réseau est gardé et identifié plus tard. Tout est dans `app/74-scan.js`, preuve dans `outils/essai-scan-fiable.mjs`. Les clés locales sont nouvelles : l'ancienne version de l'app les ignore. Rapport : audit du 31/12 dans le projet.
- **31/12/2026 — Les cartes, au pouce (T-044).** La carte d'exploration n'avait jamais été mesurée : 11 cibles sur 12 sous 44 px (pastilles de 31 px, retour de 40), et « En rayon » sur la carte de la fiche n'offrait que 21 px parce que la bande qui défile rognait sa zone. Zones invisibles de 44 px partout (le dessin ne bouge pas, sauf + et − de la grande carte, 44 au lieu de 40), bande enveloppée d'un calque transparent, croix de la recherche qui ne mord plus le champ. Les pins ne grandissent pas, exprès (voisins). Preuve : `outils/essai-cibles-carte.mjs`, 8 échecs sur 15 avant, 17/17 après.
- **01/01/2027 — Scanner, phase 2 (app de TEST seulement).** Une boisson garde une seule fiche, et chaque code-barres devient un article : emballage, contenance, lot, photo, source (`data/articles.js`, fabriqué par `outils/generer-articles.mjs`, lu par `app/75-articles.js`). Après un scan, la fiche s'ouvre sur l'article scanné ; sans scan, aucun format n'est choisi à la place de la personne. Un signalement fait après un scan porte le code lu (`stores.articlesVus`, champ nouveau, aucune règle changée) ; les anciens restent sans format et l'app le dit. Onze codes rangés sous la mauvaise boisson redemandent au lieu d'affirmer (`CODES_ECARTES`), rien n'est effacé. `app/76-boisson.js` refuse tout ce qui n'est pas une boisson sans alcool, y compris après un scan hors connexion : l'ancien tri prenait les biscuits pour des boissons à cause du rayon « plant-based-foods-and-beverages ». Le même verrou est écrit côté serveur (`catalogue-ia.js`, `reconnaissance-ia.js`), **pas déployé**. Preuve : `outils/essai-formats.mjs`.
