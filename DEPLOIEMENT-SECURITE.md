# Le serveur de Magofeed — état et mode d'emploi

Tout ce qui est dans l'app est **déjà en ligne**. Ce fichier ne concerne que le
serveur, qui ne se déploie pas tout seul.

## 0. Où on en est — tout est en place

Mesuré directement dans le projet, pas déclaré.

| Vérification | Résultat |
|---|---|
| Fonctions déployées | 29 sur 29 (`importerHoraires` débranchée exprès, voir plus bas) |
| Soldes figés (`pointsHerites`) | 115 sur 115 |
| Profils ayant perdu des points à la bascule | 0 |
| Profils remis à zéro | 0 |
| Règles de sécurité actives | oui (`_meta` et `zonesOverture` fermés au public) |
| Sauvegardes | déployées, quotidiennes plus bouton |

Le crédit des points, le parrainage, la sanction anti-triche, les
notifications, la reconnaissance par photo, le scan de frigo, la recherche
mondiale, les horaires, les e-mails, l'aperçu des liens et les sauvegardes
tournent tous depuis le même dossier.

**Le seul essai qui reste** : confirme un stock quelque part, recharge la page.
Le score doit avoir monté et rester. Puis Administration → Sécurité : aucune
pastille rouge.

## 0. Déployer le serveur depuis GitHub — un bouton, plus de PowerShell

C'est désormais le chemin normal. La commande PowerShell du 0 bis reste plus
bas, pour le jour où GitHub serait indisponible ou où tu voudrais déployer
depuis ta machine.

### Une seule fois : ouvrir la porte

1. Va sur **console.firebase.google.com** → ton projet **magofeed-7f621**
   → la roue dentée en haut à gauche → **Paramètres du projet**
   → onglet **Comptes de service** → bouton **Générer une nouvelle clé privée**.
   Un fichier `.json` se télécharge. **Ne le mets jamais dans le dépôt.**
2. Va sur **github.com/magonyos991-ux/magofeed** → **Settings** → dans la
   colonne de gauche, **Secrets and variables** → **Actions** → bouton vert
   **New repository secret**.
3. Nom : `FIREBASE_SERVICE_ACCOUNT` — Valeur : **ouvre le fichier .json avec le
   Bloc-notes, sélectionne tout (Ctrl+A), copie (Ctrl+C), colle**. Accolades
   comprises, du premier `{` au dernier `}`. Puis **Add secret**.
4. Supprime le fichier `.json` de ton dossier Téléchargements. Il ne sert plus :
   GitHub en a une copie chiffrée que personne ne peut relire, pas même toi.

C'est tout. Tu ne referas jamais ces quatre étapes.

### Une seule fois aussi : donner les droits à cette clé

La clé que Firebase vient de te donner sait lire et écrire dans la base, mais
elle n'a pas encore le droit de **remplacer des fonctions**. C'est un réglage
Google, pas Firebase, et il se fait sur une seule page.

Deux symptômes, même cause. Sur « tout » ou « fonctions seulement » :

> `Missing permissions required for functions deploy. You must have permission`
> `iam.serviceAccounts.ActAs on service account`
> `magofeed-7f621@appspot.gserviceaccount.com`

Sur « règles et index seulement » — vérifié, la clé neuve ne passe pas non plus :

> `Request to https://firebaserules.googleapis.com/v1/projects/magofeed-7f621:test`
> `had HTTP Error: 403, The caller does not have permission`

Donc tant que cette page n'est pas faite, **rien** ne part : ni les règles, ni
les fonctions. Ce n'est pas le fichier de déploiement qui coince — ses neuf
étapes passent, le serveur démarre, le banc d'essai est vert.

Comment le régler :

1. Ouvre **console.cloud.google.com/iam-admin/iam?project=magofeed-7f621**
   (c'est la console Google Cloud, le même compte que Firebase — c'est le même
   projet vu de l'autre côté).
2. Repère la ligne dont le nom commence par **firebase-adminsdk-** et finit par
   **@magofeed-7f621.iam.gserviceaccount.com**. C'est ta clé.
3. Clique sur le **crayon** au bout de sa ligne.
4. **AJOUTER UN AUTRE RÔLE**, et ajoute ces quatre-là, un par un :
   - **Éditeur** (*Editor*)
   - **Utilisateur du compte de service** (*Service Account User*)
   - **Administrateur Firebase** (*Firebase Admin*)
   - **Administrateur Secret Manager** (*Secret Manager Admin*)
5. **ENREGISTRER**.

Pourquoi ces quatre, et pas un seul : *Éditeur* couvre les fonctions, Cloud
Run, la construction des images et les déclencheurs. *Utilisateur du compte de
service* est celui que l'erreur réclame : il autorise la clé à installer une
fonction **au nom** du compte qui la fera tourner. *Administrateur Firebase*
couvre les règles et les index. *Secret Manager* est nécessaire parce que tes
fonctions lisent des secrets — `BREVO_API_KEY`, `ANTHROPIC_API_KEY`,
`KOFI_JETON`, `STRIPE_CLE` — et que Firebase doit les rattacher à chaque
fonction au moment du déploiement.

**Ce que ça veut dire, honnêtement.** Cette clé devient puissante sur ton
projet — c'est le prix d'un déploiement automatique. Elle ne vit qu'à deux
endroits : chez Google, et dans le secret GitHub que personne ne peut relire,
pas même toi. Si un jour tu as un doute, tu la révoques en une fois : sur la
même page IAM, la corbeille au bout de sa ligne. Le bouton cesse de marcher,
rien d'autre ne casse, et tu en regénères une neuve en trois minutes.

### À chaque fois : appuyer

**github.com/magonyos991-ux/magofeed** → onglet **Actions** → dans la colonne
de gauche, **Déployer le serveur (fonctions + règles)** → bouton
**Run workflow** → laisse « tout » → **Run workflow**.

Ça prend cinq à dix minutes. Un rond vert : c'est en ligne. Un rond rouge :
clique dessus, la raison est écrite en français dans l'étape qui a échoué, et
**rien n'a été déployé** — le banc d'essai garde la porte.

Le déclenchement est **manuel**, et c'est voulu : déployer le serveur à chaque
poussée reviendrait à mettre en ligne une fonction à moitié écrite. C'est toi
qui choisis le moment.

### Ce que le bouton fait, dans l'ordre

1. Lance le **banc d'essai** des règles sur un vrai émulateur Firestore.
   Une seule qui échoue, et le déploiement n'a pas lieu.
2. Assemble le dossier que Firebase attend, vérifie que chaque module branché
   dans `index.js` est bien présent, et contrôle la syntaxe de chaque fichier.
3. Installe les dépendances déclarées dans `functions-a-deployer/package.json`.
4. Déploie les **règles**, les **index**, puis les **fonctions**.

Le menu déroulant permet de ne déployer que les règles, ou que les fonctions,
si tu sais ce que tu fais. Dans le doute : « tout ».

---

## 0 bis. Les dossiers — FAIT, gardé pour la prochaine machine

Le message « Would you like to proceed with deletion? » n'était pas un bug :
tes fonctions avaient été déployées depuis **plusieurs dossiers différents**.
Chacun ignorait l'existence des autres, donc chaque déploiement proposait
d'effacer le travail du voisin.

C'est réglé. Un seul dossier, un seul `index.js` qui branche tout, les règles
et les index au même endroit. Preuve que ça a marché : le déploiement suivant
ne proposait plus de supprimer que trois fonctions au lieu de huit.

La commande est gardée ici pour le jour où tu changes de machine, ou si un
dossier se remet à diverger. Elle sauvegarde ton `firebase.json` et ton
`index.js` sous `.avant` avant de les remplacer.

```powershell
cd C:\Users\ilias\magofeed-functions; $b="https://raw.githubusercontent.com/magonyos991-ux/magofeed/main/functions-a-deployer/"; if (Test-Path firebase.json) { Copy-Item firebase.json firebase.json.avant -Force }; Invoke-WebRequest -UseBasicParsing -Uri ($b+"firebase.json.modele") -OutFile "firebase.json"; Invoke-WebRequest -UseBasicParsing -Uri ($b+"firestore.rules") -OutFile "firestore.rules"; Invoke-WebRequest -UseBasicParsing -Uri ($b+"firestore.indexes.json") -OutFile "firestore.indexes.json"; cd functions; if (Test-Path index.js) { Copy-Item index.js index.js.avant -Force }; if (Test-Path package.json) { Copy-Item package.json package.json.avant -Force }; foreach ($f in @("package.json","index.js","points-et-parrainage.js","anti-farm.js","notifications-push.js","emails-brevo.js","reconnaissance-ia.js","scan-frigo.js","commerces-monde.js","remplir-enseignes.js","importer-horaires.js","agreger-demande.js","comptes-securite.js","partage.js","sauvegarde.js","don-notification.js","outils-admin.js","notif-admin.js","catalogue-ia.js","messages-push.js","chasse-codes.js","dons.js","verification-commercant.js","recap-fondateur.js","migration-geohash.js")) { Invoke-WebRequest -UseBasicParsing -Uri ($b+$f) -OutFile $f; Write-Host "ok $f" }; npm install; cd ..; firebase deploy --only firestore:indexes; firebase deploy --only firestore:rules; firebase deploy --only functions
```

Le détail de ce que contient ce dossier, fichier par fichier, est dans
`functions-a-deployer/README.md`.

**Le code perdu a été retrouvé.** Les trois fonctions dont la source
n'existait nulle part — `aiCatalogDiscovery`, `notifyAdminNewUser`,
`notifyWatchers` — tenaient dans un seul fichier, lisible dans la console
Cloud Run, onglet Source. Les deux premières sont maintenant rangées dans le
dépôt et repartent avec les autres. La troisième était le doublon qui faisait
sonner la cloche deux fois : elle est à supprimer, une fois pour toutes.

Après ce déploiement, Firebase ne proposera plus aucune suppression. Si la
question revient malgré tout, la réponse reste **N** et tu me le dis.

Le détail de ce qui a été corrigé en rangeant ces fonctions est dans
`functions-a-deployer/README.md`.

### Une chose à faire dans l'app après

**Administration → Sécurité → « Nettoyer le catalogue »**

La fonction qui écrit une fiche à partir d'un code-barres inconnu demandait un
emoji à l'IA et l'inscrivait. Magofeed n'en affiche aucun, mais 39 des 65
fiches du catalogue partagé en portaient un, et l'app les affichait vraiment.
La fonction est corrigée ; ce bouton vide ce qu'elle a déjà écrit. Rejouable
sans risque.

## 0 ter. À déployer maintenant — les points et les demandes d'ami

Trois fonctions changent, et il faut relancer la commande du 0 bis pour
qu'elles montent. `messages-push.js` manquait dans la liste des fichiers
téléchargés : il vient d'y être ajouté, donc la messagerie et les demandes
d'ami partiront ensemble.

- **`crediterContribution`** — un « je l'ai vue » signalé sans position
  connue, ou à plus de 500 m, rapportait **zéro** pendant que l'app annonçait
  « +3 pts ». Il rapporte maintenant **1 point** ; le plein tarif reste
  réservé à ce qui est vérifiable. Une *rupture* garde le zéro.
- **`rattraperSignalements`** (nouvelle, admin) — rend les points refusés
  autrefois. Dans l'app : **Administration → « Rendre les points refusés pour
  "trop loin" »**. Elle compte d'abord, elle ne verse qu'au second appui, et
  la relancer ne paie jamais deux fois.
- **`notifierDemandeAmi`** (nouvelle) — prévient le téléphone quand
  quelqu'un demande à être ami, et prévient le demandeur quand c'est accepté.
  Un refus ne notifie personne.
- **`confirmAiDrink`** — la fiche créée par l'IA reçoit enfin le code-barre
  qui avait échoué au scan. Sans ce changement, une boisson ajoutée par photo
  reste introuvable au scanner, à vie. Ce code n'est plus adopté en silence :
  l'app demande confirmation avant de le graver dans le catalogue partagé.
- **`poserCodeChasse`** (chasse-codes.js) — **elle n'avait jamais été
  branchée**. L'app écrivait des documents `chasseCodes` que personne ne
  traitait : ils s'accumulaient en « attente », le code n'entrait jamais au
  catalogue, et les points promis aux confirmants ne tombaient jamais —
  pendant que l'écran annonçait le contraire. Le fichier le demandait pourtant
  noir sur blanc dans sa propre section Déploiement.

- **`offrirPoints`** (nouvelle, admin) — le serveur ne crédite que sur preuve,
  et c'est ce qui rend le classement honnête. Mais quand la preuve n'a jamais
  été écrite — par un défaut de l'app, pas par la personne — aucun rattrapage
  automatique n'est possible : il n'y a rien à relire. Ce don vit donc dans son
  propre champ (`pointsOfferts`), entre dans le score, et laisse une trace
  nominative et datée dans `pointsDons`. Dans l'app : **Administration →
  « Offrir des points »**, on cherche la personne par son pseudo.

- **`notifierChasse`** (notifications-push.js) — une chasse lancée là où
  personne n'habite à moins de quinze kilomètres ne réveillait **personne**, et
  son auteur ne l'apprenait jamais. Le rayon du destinataire reste la règle ;
  mais quand le premier tour n'a trouvé personne, un second s'adresse à ceux
  qui ont accepté ce secours (réglage coché, ou zone poussée au maximum), les
  plus proches d'abord, jamais au-delà de 150 km, dix au maximum, et le message
  dit la distance. Si vraiment personne : le chasseur est prévenu et la chasse
  est marquée `sansPortee`.

**Les règles Firestore changent cette fois** : `pointsOfferts` rejoint les
champs que le client ne peut pas écrire, `pointsDons` devient lisible par
l'admin seul, et la **vitrine d'un commerce** (`stores/{id}/photos/{p1..p12}`)
s'ouvre au gérant qui a le pass complet — lecture publique, douze photos au
plus, le plafond étant porté par le nom du document. Lance le banc d'essai du
§1 avant de déployer : il passe **tout le banc d'essai**, dont huit épreuves pour cette
vitrine et trois pour le signalement d'un message privé.

## 1. Les règles Firestore — dans la commande de la section 0 bis

Elles s'y déploient avec les index et les fonctions, depuis le dossier unique.
Rien à lancer séparément.

Avant tout changement de règles, le banc d'essai doit passer :

```
cd functions-a-deployer/tests-regles
npm install          # une seule fois
npm test             # doit se terminer SANS le moindre ECHEC
```

Il attaque une base jetable sur ta machine. Rien ne part en ligne. S'il
affiche le moindre `ECHEC`, **ne déploie pas** : dis-le-moi.
Le total grandit à chaque épreuve ajoutée — c'est l'absence d'échec qui
compte, et elle seule. Aucun chiffre n'est écrit ici, volontairement : une
consigne qui fige un total devient fausse à la première épreuve ajoutée, et
t'interdit alors de déployer une application pourtant tout en vert. C'est déjà
arrivé deux fois
depuis longtemps, donc elle interdisait de déployer alors que tout était vert.

## 2. Les Cloud Functions de base — DÉJÀ FAIT

Vérifié : `identifyDrink`, `confirmAiDrink`, `identifyFridge`, `remplirEnseignes`,
`antiFarmRupture`, `fiche`, `kofiWebhook`, `sendTestPush`, `sendTestEmail` et les
quatre notifications répondent toutes. Rien à faire ici.

`importerHoraires` a été **débranchée**. Elle était déployée, et son bouton
d'administration promettait d'écrire « sur tous les magasins qui n'en ont pas »
alors que le code écrivait dès que la valeur différait : un clic effaçait les
horaires saisis par les commerçants. Elle est encore vivante en production
**jusqu'à ton prochain `firebase deploy --only functions`**, qui la supprimera.
Le bouton, lui, a disparu de l'application : plus rien ne peut l'appeler. Le
pourquoi complet est en tête de `functions-a-deployer/importer-horaires.js`.

Depuis la réorganisation, elles sont branchées dans le `index.js` unique et
repartent avec toutes les autres à chaque déploiement. Tu n'as plus de liste de
noms à recopier.

## 3. La sauvegarde quotidienne — DÉPLOYÉE, comprendre la pastille

`sauvegardeQuotidienne` et `sauvegarderMaintenant` répondent : c'est fait. Ce
qui suit sert à lire la pastille sans se tromper.

Après « Sauvegarder maintenant », elle passe à l'**orange** : « Lancée —
résultat pas encore confirmé ». Ce n'est pas une panne. Un export Firestore
est une opération longue ; au moment où tu appuies, personne ne sait encore si
elle aboutira. La sauvegarde du lendemain relit cette opération auprès de
Google, et c'est seulement là qu'elle passe au **vert « Réussie »**.

| Couleur | Ce que ça dit |
|---|---|
| grise | fonction pas déployée — **tu n'as rien** |
| orange | partie, résultat pas encore connu |
| verte | opération confirmée terminée sans erreur |
| rouge | échec, ou dernière sauvegarde de plus de 36 h |

Le vert n'arrive donc qu'au second passage. C'est voulu : une pastille verte
au-dessus de zéro fichier serait pire que pas de pastille, parce qu'on cesse
de s'en méfier.

**Essaie la restauration une fois, pendant que tout va bien**, sur un projet
de test :

```
gcloud firestore import gs://magofeed-7f621.firebasestorage.app/sauvegardes/AAAA-MM-JJ
```

L'adresse exacte du seau se lit dans la console Firebase, onglet **Storage**.
Les vieux projets finissent en `.appspot.com`, les récents en
`.firebasestorage.app` : Magofeed est du second type, et c'est pour ça que
l'ancienne commande écrite ici n'aurait pas marché.

Une restauration qu'on découvre le jour de l'incident n'est pas une sauvegarde.

### Si ça coince — les deux seules erreurs probables

**« Cloud Scheduler API has not been used… »** La sauvegarde quotidienne est
une tâche programmée : Google veut que le service soit activé une fois. Le
message d'erreur contient un lien `console.developers.google.com/apis/…` —
clique-le, appuie sur **Activer**, attends une minute, relance
`firebase deploy --only functions`. Rien à réparer dans le code.

**« The bucket must be in the same location as the database »** L'export écrit
dans `gs://magofeed-7f621.firebasestorage.app`. Si ta base Firestore est dans
une région et le seau dans une autre, Google refuse. Vérifie les deux :
console Firebase → Firestore → l'emplacement est écrit en haut ; puis Storage
→ même chose. S'ils diffèrent, dis-le-moi avec les deux noms, je change la
destination — ce n'est qu'une ligne.

Dans les deux cas la pastille restera grise ou rouge, jamais verte : elle ne
te dira pas que tout va bien alors que rien n'est sauvegardé.


## 4. Deux réglages dans la console Firebase (5 min)

- **Restreindre la clé Web par référent HTTP.** Console Google Cloud →
  API et services → Identifiants → la clé Web → Restrictions d'application →
  Sites web → ajouter `magonyos991-ux.github.io/*` (et ton futur domaine).
  La clé restera publique dans la page — c'est normal, elle est faite pour ça —
  mais elle ne servira plus depuis ailleurs.

- **App Check.** C'est le mécanisme qui prouve qu'un appel vient bien de ton
  app et pas d'un script. Je ne l'ai volontairement pas activé : l'activer sans
  l'initialiser côté app couperait tout, pour tout le monde, d'un coup. C'est
  le prochain chantier de sécurité, et il se fait à deux — toi dans la console,
  moi dans le code.

## 4 bis. Les commerces du monde entier — DÉPLOYÉ, et amélioré depuis

Ton collègue a tapé Filiates : zéro magasin. OpenStreetMap, la source
d'origine, n'y connaît qu'un commerce — un salon funéraire — là où Google en
montre sept. Des régions entières sont vides dans OSM : Grèce rurale, Balkans,
Afrique, Amérique latine, Asie.

La fonction `chercherCommerces` interroge **Overture Maps** (74 millions de
lieux, données ouvertes, licence qui autorise à les stocker et à les afficher)
quand OSM connaît moins de cinq commerces dans une zone.

**Elle est déployée et elle marche.** Vérifié dans ta base aujourd'hui :
Filiates contient maintenant quatre magasins réels, dont « Super Market
Μποροδημος » et « Express Market » — ceux de ta capture Google.

### Ce qui change avec la version 2 (à redéployer)

Quatre, c'est mieux que zéro, mais c'est encore peu. J'ai cherché pourquoi en
interrogeant directement le fichier Overture depuis ici, sur quatre zones de
trois continents. Deux causes, toutes les deux corrigées :

1. **La liste des types de commerce venait de Belgique.** Elle ignorait la
   boulangerie, la confiserie, le glacier et le magasin d'alimentation
   générale. Dans un village grec, ce sont souvent les seuls commerces.
2. **Le rayon de 2,5 km convient à une ville, pas à un village.** Le bourg
   voisin est à 6 km et n'était jamais vu.

Maintenant, quand une zone rend moins de huit commerces, la fonction relit une
seconde fois à 12 km. Dans une ville le premier passage dépasse toujours ce
seuil, donc ce second passage ne s'y déclenche jamais et ne coûte rien.

**Mesuré sur Filiates, sur les vraies données :**

| | Commerces trouvés |
|---|---|
| version 1 (en ligne aujourd'hui) | 4 |
| version 2 | 49 |

Les 49 incluent Lidl, Σκλαβενίτης, Μασούτης, sept boulangeries et les
supérettes d'Igoumenitsa.

Chaque zone porte désormais le numéro de version qui l'a traitée. Une zone
déjà visitée par la version 1 est réinterrogée dès le premier passage de
quelqu'un, sans attendre la fin de son mois de cache — sinon Filiates serait
resté à quatre magasins pendant trente jours.

Le redéploiement est **déjà dans la commande unique de la section 0**.

Le premier appel après un déploiement est plus lent (quinze secondes environ :
la fonction télécharge son lecteur de fichiers distants). Les suivants prennent
deux à sept secondes, et jusqu'à une quinzaine quand le second passage large se
déclenche.

Ce que la fonction n'écrit **jamais** : un rayon, une confirmation, un
« vérifié ». Un commerce importé est un endroit où chercher, rien de plus. Et
elle refuse tout ce qui vend de l'alcool à titre principal — par catégorie et
par nom, dans les deux sens.

## 5. Le jour où tu auras ton numéro d'entreprise

Tant que tu n'es pas enregistré, **saute cette section** : l'app marche, la
procédure manuelle de certification aussi, et rien ne casse.

Encaisser un euro en Belgique demande un numéro d'entreprise (BCE) et un compte
Stripe à ce nom. C'est une démarche du monde réel — guichet d'entreprises,
quelques centaines d'euros, quelques jours — que personne ne peut faire à ta
place.

Une fois que tu l'as :

```
cd functions
npm install stripe
firebase functions:secrets:set STRIPE_CLE
firebase functions:secrets:set STRIPE_WEBHOOK
```

Colle tes clés Stripe **uniquement** dans ces invites. Jamais dans un fichier,
jamais dans une conversation, jamais dans un message.

Ajoute au bout de `functions/index.js` :

```js
Object.assign(exports, require("./verification-commercant"));
```

Puis :

```
firebase deploy --only functions:ouvrirVerificationCommercant,functions:stripeWebhook
```

Le déploiement affiche l'adresse de `stripeWebhook`. Va la coller dans Stripe →
Développeurs → Webhooks, en écoutant l'événement `checkout.session.completed`.
Stripe te donne alors une clé de signature `whsec_...` : refais
`firebase functions:secrets:set STRIPE_WEBHOOK` avec elle, et redéploie
`stripeWebhook`.

Enfin, **une seule ligne à changer dans l'app** — cherche `VERIF_PAIEMENT` dans
`index.html` et passe-le de `false` à `true`. Le bouton « Vérifier ma boutique
— 1 € » apparaît alors dans la fiche de revendication, avec le formulaire
manuel conservé juste en dessous.

Ce que le paiement pose, et ce qu'il ne pose pas : il prouve **qui** tient la
boutique, donc il pose le badge « tenu par son gérant » et la fiche privée. Il
ne pose jamais « rayon vu sur place » (un fait constaté) ni « mis en avant »
(de la publicité). C'est toute la raison pour laquelle ces trois signaux ont
été séparés avant d'ouvrir une caisse.

## Ce que je n'ai pas fait, et pourquoi

- **Une politique de contenu (CSP) complète.** L'app utilise des gestionnaires
  d'événements en ligne partout et parle à une dizaine de domaines
  (OpenStreetMap, Nominatim, Overpass, Open Food Facts, Firebase, cdnjs…). Une
  CSP trop serrée casse l'app en silence, et je ne peux pas tester tous ces
  domaines depuis ici. La partie qui compte le plus — la vérification
  d'intégrité des trois bibliothèques chargées depuis cdnjs — est faite et
  testée.

- **Le profil public reste lisible par tous.** C'est ce qui fait marcher le
  classement et la recherche de joueurs. Ce qui y figure est ce que tu as
  choisi d'y mettre : pseudo, avatar, points, dix favoris. Le fermer voudrait
  dire passer ces deux écrans par une Cloud Function.

- ~~Le champ `owner` d'un magasin certifié est public~~ — **corrigé.** Le lien
  boutique-gérant vit maintenant dans `merchants/{uid}`, lisible par son seul
  propriétaire. Les magasins certifiés avant ce changement continuent de
  fonctionner grâce à l'ancien champ, qui n'est plus jamais écrit.

## Trois décisions que je ne prends pas à ta place

### a) Ouvrir le scan de frigo à tout le monde — DÉCIDÉ, à redéployer

Décidé le 8 septembre. Le scan de frigo s'ouvre aux **contributeurs** : un
compte connecté (Google ou e-mail, pas la session anonyme) **et** au moins une
contribution créditée — `pointsPreuves ≥ 1`, un champ que seul le serveur
écrit. Le garde-fou est dans `scan-frigo.js`, côté serveur ; l'app ne fait
qu'afficher ou non le bouton « Scanner le frigo » sur la fiche d'un magasin.

Ce que ça coûte, au pire : les contributeurs ont leur **propre enveloppe
globale** — 60 frigos par jour, environ 3 € — séparée de celle de l'admin et
des gérants (120). Une poignée de comptes jetables ne peut donc plus vider le
plafond des autres. Les compteurs sont désormais lus et incrémentés dans une
transaction : deux appels simultanés ne comptent plus pour un.

Conséquence assumée : un gérant sans pass qui a déjà contribué peut scanner
son propre frigo par cette porte. Le pass garde la signature des boissons et
l'annonce ; il n'est plus l'unique clé du frigo.

**Tant que la commande de la section 0 bis n'a pas été relancée, le serveur
en production applique encore l'ancienne règle** (admin et gérants seuls) :
un contributeur qui touche le bouton lit alors la phrase de refus du serveur.

### b) La migration geohash — 43 % de lectures Firestore en moins

Le code est écrit et testé des deux côtés ; il attend derrière un interrupteur
(`MAGO_GEOHASH_READY`, aujourd'hui à `false`). Mesuré sur 900 requêtes : aucun
magasin manqué, 43 % de lectures en moins, soit 1,8 fois moins cher. L'écart
grandit avec le nombre de villes partageant ta latitude — donc avec chaque
pays que tu ajoutes.

Il manque une seule chose : lancer une fois `migration-geohash.js` pour
remplir le champ sur les 31 000 magasins existants, puis passer l'interrupteur
à `true`. Tant qu'il est à `false`, **rien ne change** : c'est la bande de
latitude qui répond, exactement comme aujourd'hui. L'interrupteur existe
justement pour qu'un magasin sans geohash ne devienne jamais invisible.

C'est une opération sur toute ta base. Je préfère te la proposer et la faire
avec toi plutôt que de la déclencher pendant que tu regardes ailleurs.

### c) Une ligne de test à effacer

`searchLog/zFwHru6OeWBLEKtjyKHO` est une ligne d'essai laissée pendant les
vérifications. Elle ne gêne rien, mais elle salit les statistiques de
recherche. Seul un administrateur peut l'effacer : console Firebase →
Firestore → `searchLog` → ce document → Supprimer.
