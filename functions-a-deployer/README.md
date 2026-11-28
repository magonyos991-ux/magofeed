# Le code serveur de Magofeed — un seul dossier, une seule vérité

Tout ce qui tourne sur Firebase est dans **ce dossier du dépôt**, et nulle part
ailleurs. Sur ton PC, il n'existe **qu'un seul** dossier de déploiement :

```
C:\Users\ilias\magofeed-functions\
    firebase.json              <- dit a Firebase ou trouver le reste
    firestore.rules            <- les regles de securite de la base
    firestore.indexes.json     <- les index composites
    functions\
        index.js               <- branche toutes les fonctions
        *.js                   <- les fonctions elles-memes
        node_modules\          <- installe par npm, jamais touche a la main
```

## Pourquoi ce fichier a été réécrit

Les fonctions avaient été déployées au fil des mois depuis **plusieurs dossiers
différents**. Le jour où on déployait depuis l'un, Firebase constatait que les
fonctions de l'autre n'étaient plus dans le code source et proposait de les
**supprimer**. Un « oui » de trop et huit fonctions qui marchent disparaissaient.

C'est fini. Un dossier, un `index.js`, tout dedans.

## La règle à ne jamais oublier

> Si Firebase demande **« Would you like to proceed with deletion? »**, la
> réponse est **N**.

Répondre non ne bloque rien : le message le dit lui-même, le reste du
déploiement continue. Ne réponds `y` que si tu sais exactement quelle fonction
disparaît et pourquoi.

## Remettre tout en ordre — une seule commande

Elle sauvegarde ton `firebase.json` et ton `index.js` actuels sous
`.avant`, télécharge la version de référence de chaque fichier, installe les
dépendances, puis déploie les index, les règles et les fonctions dans cet
ordre.

```powershell
cd C:\Users\ilias\magofeed-functions; $b="https://raw.githubusercontent.com/magonyos991-ux/magofeed/main/functions-a-deployer/"; if (Test-Path firebase.json) { Copy-Item firebase.json firebase.json.avant -Force }; Invoke-WebRequest -UseBasicParsing -Uri ($b+"firebase.json.modele") -OutFile "firebase.json"; Invoke-WebRequest -UseBasicParsing -Uri ($b+"firestore.rules") -OutFile "firestore.rules"; Invoke-WebRequest -UseBasicParsing -Uri ($b+"firestore.indexes.json") -OutFile "firestore.indexes.json"; cd functions; if (Test-Path index.js) { Copy-Item index.js index.js.avant -Force }; if (Test-Path package.json) { Copy-Item package.json package.json.avant -Force }; foreach ($f in @("package.json","index.js","points-et-parrainage.js","anti-farm.js","alertes-commercant.js","chasse-codes.js","notifications-push.js","emails-brevo.js","reconnaissance-ia.js","scan-frigo.js","commerces-monde.js","remplir-enseignes.js","importer-horaires.js","agreger-demande.js","comptes-securite.js","partage.js","sauvegarde.js","don-notification.js","messages-push.js","outils-admin.js","notif-admin.js","catalogue-ia.js","dons.js","verification-commercant.js","recap-fondateur.js","migration-geohash.js")) { Invoke-WebRequest -UseBasicParsing -Uri ($b+$f) -OutFile $f; Write-Host "ok $f" }; npm install; cd ..; firebase deploy --only firestore:indexes; firebase deploy --only firestore:rules; firebase deploy --only functions
```

> **Cette liste doit contenir tout ce que `index.js` entraîne.** Le 24 septembre
> 2026, `chasse-codes.js` y manquait : le déploiement s'est arrêté sur
> `Cannot find module './chasse-codes'` et **aucune** fonction n'a été mise à
> jour. Rien ne disait que la cause était un nom oublié dans ce fichier.
> `node outils/controle-deploiement.mjs` le vérifie désormais : il calcule ce
> dont le serveur a vraiment besoin et refuse qu'un fichier manque ici.

Après ça, les autres dossiers Firebase de ton PC ne servent plus à rien. Ne les
efface pas tout de suite : lis d'abord « Trois fonctions sans code source »
plus bas.

## Ce qui tourne, et d'où ça vient

| Fichier | Fonctions | Secret nécessaire |
|---|---|---|
| `points-et-parrainage.js` | crédit des points, parrainage, gel des soldes | aucun |
| `anti-farm.js` | sanction des faux stocks | aucun |
| `notifications-push.js` | découverte promue, photo refusée, chasse proche, stock guetté | aucun |
| `emails-brevo.js` | e-mails de chasse | `BREVO_API_KEY` (en place) |
| `reconnaissance-ia.js` | reconnaissance d'une boisson par photo | `ANTHROPIC_API_KEY` (en place) |
| `scan-frigo.js` | une photo de frigo, tout un rayon | `ANTHROPIC_API_KEY` (en place) |
| `commerces-monde.js` | commerces du monde entier via Overture Maps | aucun |
| `remplir-enseignes.js` | rayon **probable** d'une enseigne, jamais « vérifié » | aucun |
| `importer-horaires.js` | **débranchée** : elle écrasait les horaires saisis | aucun |
| `partage.js` | aperçu des liens partagés | aucun |
| `sauvegarde.js` | sauvegarde de la base, chaque nuit et à la demande | aucun |
| `don-notification.js` | notification à chaque don Ko-fi | `KOFI_JETON` (en place) |
| `notif-admin.js` | push quand quelqu'un s'inscrit ou lie son Gmail | aucun |
| `catalogue-ia.js` | fiche écrite par l'IA sur un code-barres inconnu, alcool écarté | `ANTHROPIC_API_KEY` (en place) |
| `points-et-parrainage.js` porte aussi | `direMerci` : le merci d'un coup de main, envoyé sans nom | aucun |
| `outils-admin.js` | **pas une fonction** : l'outil partagé qui prévient les admins | aucun |

### Une alerte de chasse laisse désormais une trace dans l'app

Jusqu'ici, « quelqu'un vient de repérer la boisson que tu cherches » ne passait
que par la notification push. Push refusé, bloqué par le téléphone ou jeton
expiré : l'information était perdue pour toujours. C'était le trou le plus
sérieux de la chasse, qui est la raison d'être de l'app.

Trois événements écrivent maintenant une ligne dans `userNotifs` — la
collection que la cloche de l'en-tête lit déjà, et qui sert à la promotion
d'une découverte depuis toujours : **la boisson repérée près de toi**, **ta
chasse lancée sans personne autour** (le champ `sansPortee` existait mais
n'était lu nulle part), et **le merci d'un coup de main** (sa seule trace
vivait du côté de celui qui remercie, jamais chez l'aidant).

Aucune règle Firestore à changer : `userNotifs` est déjà en lecture-destinataire
et écriture-serveur. Aucun index à créer.

**La commande, à coller telle quelle dans PowerShell.** Elle ne touche QUE les
trois fichiers modifiés et ne déploie QUE les trois fonctions concernées — ni
les règles, ni les index, ni les autres fonctions :

```powershell
cd C:\Users\ilias\magofeed-functions\functions; $b="https://raw.githubusercontent.com/magonyos991-ux/magofeed/main/functions-a-deployer/"; foreach ($f in @("notifications-push.js","points-et-parrainage.js","outils-admin.js")) { Invoke-WebRequest -UseBasicParsing -Uri ($b+$f) -OutFile $f; Write-Host "ok $f" }; cd ..; firebase deploy --only functions:notifyStockToWatchers,functions:notifyHuntNearby,functions:direMerci
```

Attendu : trois lignes `ok`, puis `Deploy complete!`.

**NE PAS lancer `firebase deploy --only firestore:indexes` pour cette
livraison.** Cette commande REMPLACE la liste complète des index du projet par
celle du fichier lu (voir INDEX-FIRESTORE.md) ; elle n'a rien à faire ici, et
rien dans ce changement n'en demande.

**Vérifier en deux minutes, sans provoquer de vraie chasse.** Dans la console
Firestore, crée le document `coupsDeMain/<TON UID>/recus/essai` avec
`aidantUid` = ton propre identifiant, `drinkId` = 200, `merci` = false. Repasse
ensuite `merci` à true. La notification arrive, et le document
`userNotifs/<TON UID>__merci__essai` apparaît avec `read: true` — pas de
pastille, mais la ligne est dans la cloche. Supprime ensuite
`pushTokens/<TON UID>` et refais la bascule : cette fois `read` vaut false, et
la pastille s'allume à la prochaine ouverture de l'app. Pense à supprimer le
document d'essai après.

## agreger-demande.js — combien de gens cherchent chaque boisson

Nouveau, à déployer (fichier `agreger-demande.js`, fonction `agregerDemande`).

L'application **enregistre déjà** chaque recherche dans la collection `demand`,
une fois par appareil, par boisson et par jour. Ce comptage tourne depuis
longtemps ; rien à faire de ce côté.

Mais `demand` n'est lisible que par l'admin, et c'est très bien ainsi : ce sont
des données de fréquentation. Cette fonction en fabrique chaque nuit, à 3 h 17,
un **résumé public** dans `stats/drinkDemand`, que l'app lit en une seule
lecture par session. Aucune règle de sécurité à changer : `stats/` est déjà en
lecture libre.

**Le seuil, et pourquoi il existe.** Seules les boissons atteignant **5
personnes sur 30 jours** entrent dans le résumé. En dessous, la boisson en est
absente et l'app n'affiche rien du tout. Un compteur qui annonce « 0 personne
l'a cherchée » sur presque chaque fiche ne renseigne personne et donne
l'impression d'une application déserte — l'inverse du but. Le chiffre
apparaîtra tout seul, boisson par boisson, à mesure que les gens viennent.

Si la fonction n'est pas déployée, il ne se passe rien de grave : le document
`stats/drinkDemand` n'existe pas, l'app ne trouve aucun chiffre, et n'affiche
simplement aucune ligne. Le comptage, lui, continue d'accumuler.

## Ce qui attend, et ce qui l'attend

| Fichier | Ce qui manque |
|---|---|
| `verification-commercant.js` | un compte Stripe, puis `STRIPE_CLE` et `STRIPE_WEBHOOK` |
| `chasse-codes.js` | **La chasse aux codes-barres** : pose le code sur la fiche quand deux personnes différentes ont confirmé l'avoir en main, et crédite les points à ce moment-là | Faible (n'écrit qu'un code déjà confirmé deux fois) | Quand tu veux — sans elle, les confirmations s'accumulent et tu poses le code à la main |
| `dons.js` | un compte Stripe, puis `STRIPE_CLE` et `STRIPE_WEBHOOK_DON` |
| `recap-fondateur.js` | ta décision : il t'envoie une push par jour, tous les jours |

Les trois sont dans le dossier mais pas branchés dans `index.js`. Les brancher
avant d'avoir leurs secrets ferait **échouer le déploiement du lot entier**,
points compris. Les lignes sont écrites en commentaire au bas de `index.js`,
il n'y a qu'à enlever les deux slashs.

`migration-geohash.js` n'est pas une fonction : c'est un script à lancer une
fois, à la main. Il ne doit jamais être branché dans `index.js`.

## Le code perdu, retrouvé le 4 septembre 2026

Trois fonctions tournaient en production sans qu'aucune copie n'existe dans le
dépôt. Elles avaient été déployées à la main, avant l'existence de ce dossier.
C'est pour elles que Firebase proposait une suppression à chaque déploiement,
et un « oui » les aurait effacées définitivement.

Leur source a été récupérée dans la console Cloud Run, onglet **Source** du
service. Les trois tenaient dans un seul `index.js`.

| Fonction | Décision |
|---|---|
| `aiCatalogDiscovery` | **gardée**, rangée dans `catalogue-ia.js` |
| `notifyAdminNewUser` | **gardée**, rangée dans `notif-admin.js` |
| `notifyWatchers` | **supprimée** : doublon avéré |

### notifyWatchers : la cloche qui sonnait deux fois

Elle écoutait `stores/{storeId}` en `written`. `notifyStockToWatchers`, celle
du dépôt, écoute le **même chemin** en `updated`. Les deux partaient à chaque
mise à jour d'un magasin : les gens recevaient deux notifications au lieu
d'une, depuis le 26 juillet 2026.

Celle qu'on garde est aussi la meilleure des deux. Elle porte le garde-fou
contre la tempête, qui la fait taire au-delà de trois boissons ajoutées d'un
coup — un remplissage d'enseigne en ajoute jusqu'à mille deux cents sur des
milliers de magasins, et sans ce garde-fou le déclencheur part une fois par
boisson et par magasin. Elle respecte aussi le rayon choisi par la personne, de
1 à 20 km, là où l'ancienne imposait 10 km à tout le monde. Et elle recoupe
l'identité du destinataire avant d'envoyer.

Son code a été lu, compris, et volontairement pas conservé.

### Ce qui a été corrigé en rangeant aiCatalogDiscovery

**L'emoji.** La version d'origine en demandait un à l'IA et l'écrivait dans la
fiche. Magofeed n'en affiche aucun, c'est une règle absolue, et les 696
boissons natives portent toutes `emoji:""`. Cette fonction était la porte par
laquelle ils revenaient : **39 des 65 fiches du catalogue partagé en portaient
un**, et l'application les affichait vraiment. Le champ est maintenant vide, et
le mot ne figure même plus dans la demande faite à l'IA. Pour nettoyer les
fiches déjà écrites, il y a un bouton dans Administration → Sécurité.

**L'alcool, deux fois plutôt qu'une.** On ne fait plus dépendre d'un seul
booléen renvoyé par un modèle la promesse la plus importante de l'app. Une
liste de mots passe sur le nom et la marque, avant l'appel à l'IA puis sur ce
qu'elle propose, et le degré d'alcool publié par OpenFoodFacts est lu
directement.

L'ordre compte dans ce filtre. La ginger beer, le ginger ale, la root beer, le
Virgin Cola et la Malta portent un mot d'alcool sans en contenir une goutte —
ce sont exactement les sodas exotiques que Magofeed existe pour trouver. Ils
sont reconnus **avant** la liste des mots interdits. Et chaque mot court est
borné des deux côtés : sans cela, `gin` attrapait Virgin Cola, `ale` attrapait
Pale, `rum` attrapait Serum. 35 cas d'essai passent, faux positifs compris.

**Le dédoublonnage** relisait le catalogue entier à chaque scan. Il cherche
maintenant d'abord par code-barres, ce qui est exact et ne coûte qu'une
lecture.

**L'identifiant** venait de `Date.now()`, donc deux scans dans la même
milliseconde recevaient le même numéro. La place est désormais vérifiée avant
l'écriture.

## Une collection morte, supprimée

La base contenait une collection **`Stores`** avec un S majuscule, à côté de la
vraie `stores` et ses 31 563 magasins. Elle ne contenait qu'un document, un
Carrefour d'Ixelles, et **aucun code ne la lisait ni ne l'écrivait**, ni dans
l'app ni sur le serveur.

Elle avait pourtant un jeu de règles complet de trente lignes, copié sur celui
de `stores`, qui autorisait **tout compte connecté à y créer des documents**.
Un entrepôt invisible et inscriptible. Rien de grave puisque personne ne
l'affiche, mais du code mort dans un fichier de sécurité est exactement ce qui
empêche d'y voir clair le jour où il faut relire vite.

Le bloc est retiré : la collection tombe maintenant dans le refus par défaut.
Deux épreuves du banc d'essai le vérifient, et vérifient surtout qu'elle n'y
revient pas si quelqu'un recopie l'ancien bloc un jour de fatigue.

Le document qui reste se supprime à la main dans la console Firestore. Il ne
gêne rien, il salit juste la liste des collections.

Vérifié au passage : `crawler`, `demand`, `aiQuota`, `aiVerified`, `emailSent`
et `emailStarted` ne sont pas des vestiges. Les quatre dernières n'ont
volontairement aucune règle parce que seul le serveur y touche, et `crawler`
est déjà verrouillé en écriture.

## Les règles de sécurité

Elles se déploient avec la commande ci-dessus. Avant tout changement, le banc
d'essai doit passer :

```
cd functions-a-deployer/tests-regles
npm install          # une seule fois
npm test             # doit afficher : 122/122 conformes
```

Il attaque une base jetable sur ta machine. Rien ne part en ligne. S'il
n'affiche pas `122/122`, ne déploie pas.

## Deployer la chaine d'alerte admin (26/11/2026)

Trois fichiers, trois fonctions. Ne touche a rien d'autre.

Ce qui change :
- `catalogue-ia.js` declare enfin BREVO_API_KEY : ses sept alertes — dont
  « Alcool ecarte » — avaient un secours par courriel muet depuis toujours ;
- `outils-admin.js` : TOUT refus de Google ouvre le secours, plus seulement le
  jeton mort, et le code d'erreur exact est trace ;
- `notif-admin.js` : nouvelle fonction `testerAlerteAdmin`, qui envoie une
  vraie alerte par le meme chemin et rend les chiffres bruts.

```powershell
cd C:\Users\ilias\magofeed-functions\functions; $b="https://raw.githubusercontent.com/magonyos991-ux/magofeed/main/functions-a-deployer/"; foreach ($f in @("outils-admin.js","notif-admin.js","catalogue-ia.js")) { Invoke-WebRequest -UseBasicParsing -Uri ($b+$f) -OutFile $f; Write-Host "ok $f" }; cd ..; firebase deploy --only functions:notifyAdminNewUser,functions:testerAlerteAdmin,functions:aiCatalogDiscovery
```

Ensuite, dans l'app : Administration, tout en bas, « Journal des alertes »,
puis le bouton « Envoyer une alerte de test ».

**A savoir, et c'est la cause de mois de doute :** ouvrir Magofeed soi-meme
sur son PC ne peut PAS declencher l'alerte « nouvel utilisateur ». Elle ne
part qu'a la CREATION du document de profil, et une session deja connectee
n'en cree aucun. Pour eprouver une vraie arrivee, il faut une fenetre de
navigation privee.

## Un jeton push par APPAREIL (28/11/2026) — deployer TOUT

C'est la cause reelle du « je ne recois toujours pas de notification ».

`pushTokens/{uid}` ne portait **qu'un seul champ `token`**, et l'app le
reecrivait a chaque ouverture ou la permission etait deja accordee. Le
**dernier appareil ouvert ecrasait donc le jeton de tous les autres**, et rien
nulle part ne disait a quel appareil ce jeton appartenait. Ouvrir Magofeed sur
le PC pour consulter le journal des alertes suffisait a faire taire l'iPhone,
definitivement. Google acceptait l'envoi, `poussees` valait 1, le journal
ecrivait « notification envoyee », et l'ecran concluait « le blocage est dans
les reglages de notification de l'appareil, pas dans l'app » — une phrase
fausse, qui interdisait de soupconner la seule cause vraie.

Ce qui change, cote serveur :
- `outils-admin.js` gagne `envoyerPush()`, la **seule porte de sortie** des
  poussees : elle envoie a **tous** les appareils de la personne, et n'efface
  que le jeton mort — plus jamais le document entier, qui porte aussi la
  position, le rayon de zone et le choix du secours ;
- `notifications-push.js`, `messages-push.js`, `anti-farm.js`,
  `alertes-commercant.js`, `recap-fondateur.js` passent tous par elle. Onze
  endroits construisaient chacun leur message : c'est ainsi qu'un seul d'entre
  eux a pu partir des mois dans une forme differente ;
- le secours par courriel part pour **chaque** administrateur qui n'a rien
  recu, et non seulement quand personne n'a rien recu (`if (!parties)`) ;
- `testerAlerteAdmin` separe ce qui est arrive a **mes** appareils de ce qui
  est arrive en tout, et les nomme.

**Deploie TOUT, pas une liste ciblee.** `outils-admin.js` est maintenant exige
par sept fichiers : une mise a jour partielle laisserait des fonctions appeler
une version du module qu'elles n'ont pas. C'est la commande du paragraphe
« Remettre tout en ordre — une seule commande ».

Ensuite, sur le telephone : **ferme completement Magofeed** (balaye-la hors du
selecteur d'apps) puis rouvre-la, pour que le nouveau service worker
s'installe et que l'appareil ecrive sa propre entree. Puis Administration,
« Journal des alertes », « Envoyer une alerte de test » : le verdict doit
nommer tes appareils.

Ce que l'ecran ne dira plus jamais, et c'est volontaire : que la poussee est
arrivee. Le serveur sait seulement que Google a accepte le message. Personne,
dans cette architecture, ne peut savoir qu'une notification a ete affichee.

### Ce que la relecture adverse a trouve dans ce correctif-la (28/11/2026)

Seize constats, aucun refute. Les voici dans l'ordre de ce qui te concerne.

**Il fallait un plafond, et il n'y en avait aucun.** En remplacant un champ
unique par une **carte**, le correctif avait ouvert une porte : la regle
Firestore ne verifiait rien du contenu de `pushTokens/{uid}`. Or l'app cree un
compte anonyme pour **chaque visiteur**, sans inscription. N'importe qui
pouvait donc ouvrir la console de son navigateur et poser **4648 entrees
inventees** dans son propre document — chiffre mesure contre l'emulateur, le
seul plafond etant la limite de 1 Mio d'un document. Comme le serveur fait un
appel a Google **par entree**, et que la diffusion de zone lit jusqu'a 3000
documents, un seul document gonfle suffisait a faire exploser une chasse. Sans
que l'attaquant depense un centime, et avec la facture pour toi.
La regle plafonne maintenant a **douze appareils** et type chaque champ ; le
serveur plafonne **aussi a la lecture**, parce qu'une regle ne protege que les
ecritures futures, jamais un document deja gonfle.
→ C'est pour ca que la commande complete est obligatoire : elle deploie les
**regles** en meme temps que les fonctions.

**Ce qui n'est pas resolu, et que tu dois savoir.** Rien n'empeche quelqu'un de
creer des milliers de comptes anonymes et donc des milliers de documents
`pushTokens`. Ca ne fait plus exploser les envois (douze appareils par compte,
au maximum), mais ca peut pousser tes 169 comptes reels hors de la fenetre des
3000 documents que la diffusion de zone lit. Si un jour tes alertes de chasse
ne touchent plus personne alors que tout le reste va bien, regarde le nombre de
**comptes lus** dans la ligne du journal : il est ecrit la exprès. Le fermer
pour de bon demande une autre facon d'interroger la base, et c'est un autre
chantier.

**La reponse de Google n'etait pas lue.** La diffusion de zone et le recap
appelaient `sendEach` sans regarder ce qu'il rend. Or `sendEach` ne leve pas
quand un message echoue : il rend une reponse **par message**. Donc aucun jeton
mort n'etait jamais elague par ces chemins, et le journal inscrivait le nombre
de messages **empiles** comme s'il s'agissait du nombre accepte. Nouvelle porte
de sortie partagee, `envoyerLot`, qui lit la reponse, elague par personne, et
rend des chiffres vrais.

**Le journal devinait, et il se trompait.** Sa regle disait « jetons > 0,
poussees 0 : Google a refuse ». Or l'appel passait le nombre de comptes de
**toute la base** en « jetons » — 169 chez toi. Donc la sortie **la plus
frequente** d'une chasse — personne dans sa zone, aucun appel a Google —
s'affichait « envoi refuse par Google », et t'aurait envoye chercher une cle
VAPID qui n'a jamais eu de probleme. C'est l'erreur du 28 novembre a l'envers :
au lieu d'accuser le telephone, on accusait Google. Le serveur dit maintenant
lui-meme lequel des cas s'est produit.

**Trois phrases disaient encore « va voir ailleurs ».** « si rien n'arrive ici,
c'est qu'un autre appareil l'a recue » (faux : cet appareil-ci fait partie des
acceptes) ; « Tout est bon cote telephone […] c'est la fonction serveur
notifyHuntNearby » (cet ecran ne lit jamais l'etat de cette fonction) ; et une
legende qui promettait « tu dois recevoir la notif » sous un bouton qui
n'envoie rien. Les trois sont retirees et interdites par un controle.

**Eteindre les notifications n'etait pas fiable.** L'ecriture n'etait pas
attendue, son erreur etait avalee. Hors reseau, l'ecran disait OFF et le
serveur continuait d'envoyer — **a vie**, puisque rien ne rejouait jamais
l'ecriture. Desormais l'echec est dit, et le demarrage suivant rattrape.

**Une alerte ne pouvait plus jamais partir.** « Compte Google lie » attendait
un champ que les regles Firestore **interdisent** d'ecrire. Tu croyais etre
prevenu quand quelqu'un relie son Gmail ; tu ne l'as jamais ete. La branche est
retiree plutot que de promettre ce qui ne peut pas arriver.

**Et mes propres garde-fous ne voyaient pas le defaut.** Trois d'entre eux :
le nettoyage des commentaires de `index.html` avalait 33 % du fichier — dont la
totalite du panneau des notifications — a cause d'un `accept="image/*"` pris
pour un debut de commentaire ; le detecteur de suppression du document ne
reconnaissait pas la forme que le defaut avait reellement prise ; et le
scenario qui « prouvait » le correctif recopiait le code de l'app, si bien
qu'en cassant l'original il affichait encore 17/17. Tous les trois sont
reparés, chacun eprouve sur le defaut remis en place. Et ils entrent dans le
gate de publication : ils existaient depuis des semaines **sans qu'aucune
machine ne les lance**.

**Enfin : rouvre l'app une fois sur CHAQUE appareil.** Un compte ne porte
aujourd'hui qu'un seul jeton, ecrit par l'ancien code. Le premier appareil qui
tourne le code neuf prend sa place — exactement comme avant, et une seule fois
au lieu de chaque ouverture. La fenetre se referme des que l'appareil victime
rouvre Magofeed. C'est mesure dans `scenarios/jeton-par-appareil.mjs`, acte 8.
