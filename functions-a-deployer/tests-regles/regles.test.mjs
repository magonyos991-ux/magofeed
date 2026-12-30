/* Magofeed — banc d'essai des regles Firestore.
 *
 * A QUOI CA SERT : une regle Firestore ne previent jamais quand elle laisse
 * passer quelque chose. Ce fichier pose la question a l'envers — il ESSAIE
 * d'attaquer la base, et echoue si l'attaque reussit. Il verifie aussi que les
 * usages normaux passent toujours : une regle trop serree casse l'app aussi
 * surement qu'une regle trop lache la met en danger.
 *
 * C'est ce banc d'essai qui a trouve que « match /{doc=**} » sous users/{uid}
 * couvrait le document lui-meme et annulait en silence toutes les protections
 * du profil, sanction anti-triche comprise.
 *
 * COMMENT LE LANCER (une seule fois : npm install) :
 *     cd functions-a-deployer/tests-regles
 *     npm install
 *     npm test
 * Il faut Java installe (l'emulateur Firestore tourne dessus). Rien n'est
 * envoye en ligne : tout se passe sur ta machine, sur une base jetable.
 *
 * A FAIRE A CHAQUE FOIS QUE TU MODIFIES firestore.rules : relance « npm test »
 * AVANT « firebase deploy --only firestore:rules ». Si une ligne passe de
 * « ok » a « ECHEC », ne deploie pas.
 */
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, getDoc, getDocs, deleteDoc, collection, addDoc,
         writeBatch, increment, arrayUnion, arrayRemove, serverTimestamp, Timestamp, query, where, orderBy, limit,
         deleteField } from 'firebase/firestore';
import fs from 'fs';

const env = await initializeTestEnvironment({
  projectId: 'magofeed-test',
  firestore: { rules: fs.readFileSync('firestore.rules','utf8'), host:'127.0.0.1', port:8391 },
});
const R=[]; let ko=0;
async function doit(nom, fn){ try{ await fn(); R.push(['ok  ',nom]); }
                              catch(e){ ko++; R.push(['ECHEC',nom+' — '+String(e.message).slice(0,110)]); } }

const ALICE='alice', MALLORY='mallory', ADMIN='admin1', NOUVEAU='nouveau1';
const a = env.authenticatedContext(ALICE).firestore();
const m = env.authenticatedContext(MALLORY).firestore();
const ad = env.authenticatedContext(ADMIN).firestore();
const anon = env.unauthenticatedContext().firestore();
// Identite SANS document : sert a tester la CREATION de profil, pas sa mise a jour.
const nv = env.authenticatedContext(NOUVEAU).firestore();

await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'admins',ADMIN),{ok:true});
  await setDoc(doc(db,'users',ALICE),{pseudo:'Alice',points:10,streak:2,avatar:null,favs:[]});
  await setDoc(doc(db,'stores','s1'),{name:'Night Ixelles',brand:'',lat:50.82,lng:4.37,
      addedBy:ALICE,drinks:[1,2],drinksVerified:[1],confirmations:{1:3},seenAt:{1:1}});
  await setDoc(doc(db,'discoveries','d1'),{by:ALICE,name:'Ramune',votes:1,foundIn:[]});
  await setDoc(doc(db,'stats','drinkRatings'),{'1':{n:5,s:20}});
  await setDoc(doc(db,'hunts','7'),{drinkId:7,seekers:{[ALICE]:{lat:50.8,lng:4.3,at:1}}});
});

/* ── ce qui doit rester POSSIBLE (usages legitimes) ────────────────────── */
/* 'points' n'est plus ecrit par le client : le score officiel est calcule par
   les Cloud Functions a partir des contributions reellement verifiables. Le
   profil ne porte plus que ce que son proprietaire a le droit de decider. */
await doit('legitime : Alice met a jour son profil',
  ()=>assertSucceeds(setDoc(doc(a,'users',ALICE),{pseudo:'Alice',streak:3},{merge:true})));
/* « Mes gouts » (26/12/2026) : range SOUS le profil, qui, lui, est public. */
await doit("Alice ecrit et relit ses gouts",
  async ()=>{ await assertSucceeds(setDoc(doc(a,'users',ALICE,'prive','gouts'),{saveurs:['citron'],at:1}));
              await assertSucceeds(getDoc(doc(a,'users',ALICE,'prive','gouts'))); });
await doit("Mallory ne lit ni n'ecrit les gouts d'Alice",
  async ()=>{ await assertFails(getDoc(doc(m,'users',ALICE,'prive','gouts')));
              await assertFails(setDoc(doc(m,'users',ALICE,'prive','gouts'),{saveurs:[],at:2})); });
await doit('bloque : s ecrire 999999 points',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{points:999999},{merge:true})));
await doit('bloque : se donner des points de parrainage',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{refPoints:5000,refCount:99},{merge:true})));
/* POINTS OFFERTS PAR L'ADMINISTRATION. Ils entrent dans le score officiel
   (recalculerScore), donc ils doivent etre aussi inecrivables que les autres :
   sans cette ligne, il suffirait d'ouvrir la console de son navigateur pour
   s'offrir mille points, et tout le reste de la protection ne servirait plus a
   rien. Le don passe par la Cloud Function offrirPoints (Admin SDK), qui laisse
   une trace nominative dans pointsDons. */
await doit('bloque : s offrir des points a soi-meme',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{pointsOfferts:1000},{merge:true})));
await doit('bloque : CREER son profil avec des points offerts',
  ()=>assertFails(setDoc(doc(m,'users',MALLORY),{pseudo:'M',pointsOfferts:1000})));
/* LA FAILLE QUE CES TROIS TESTS FERMENT. La protection ci-dessus ne portait
   que sur la MODIFICATION. La CREATION, elle, n'interdisait que les compteurs
   d'e-mails et la sanction : « points » n'y figurait pas. Or chacun a le droit
   d'effacer son propre profil. Il suffisait donc de le supprimer, puis de le
   recreer avec points: 999999 — et toute la protection du classement tombait.
   Les deux regles partagent desormais une seule liste, champsServeur(). */
await doit('bloque : CREER son profil avec 999999 points',
  ()=>assertFails(setDoc(doc(m,'users',MALLORY),{pseudo:'M',points:999999})));
await doit('bloque : effacer son profil puis le recreer avec des points',
  async ()=>{ await assertSucceeds(deleteDoc(doc(a,'users',ALICE)));
              await assertFails(setDoc(doc(a,'users',ALICE),{pseudo:'Alice',points:999999}));
              await assertSucceeds(setDoc(doc(a,'users',ALICE),{pseudo:'Alice',streak:0})); });
await doit('legitime : creer un profil normal a l inscription',
  ()=>assertSucceeds(setDoc(doc(m,'users',MALLORY),
      {pseudo:'Mallory',avatar:null,favs:[],streak:0,bestStreak:0,confirms:0,signals:0,discAccepted:0})));
/* Le document que l'app ecrit VRAIMENT a la premiere connexion (index.html,
   onAuthStateChanged). Il portait « points: 0 » : inoffensif en apparence, mais
   la regle refuse le champ, donc le document ENTIER etait rejete — pas de
   pseudo, et surtout pas de createdAt, dont depend le garde-fou anti-sybil du
   parrainage. Ce test fige la forme reelle du document d'inscription. */
await doit('legitime : le document exact ecrit a la premiere connexion',
  ()=>assertSucceeds(setDoc(doc(m,'users',MALLORY),
      {pseudo:'Explorateur',signals:0,confirms:0,createdAt:serverTimestamp()},{merge:true})));
await doit('bloque : le meme document avec points:0 (le champ appartient au serveur)',
  ()=>assertFails(setDoc(doc(nv,'users',NOUVEAU),
      {pseudo:'Explorateur',points:0,signals:0,confirms:0,createdAt:serverTimestamp()})));
await doit('legitime : et sans points, la creation passe',
  ()=>assertSucceeds(setDoc(doc(nv,'users',NOUVEAU),
      {pseudo:'Explorateur',signals:0,confirms:0,createdAt:serverTimestamp()})));
/* L'ADRESSE E-MAIL SUR LE PROFIL PUBLIC. users/ est en lecture libre : une
   adresse posee la-dessus transforme la collection en annuaire aspirable par
   n'importe qui, sans compte. Le code n'en ecrit plus, mais un vieux cache de
   service worker ou une console de navigateur le peut encore tant que la regle
   se tait. Les trois essais ci-dessous verifient les trois chemins : la poser a
   la creation, la poser apres coup, et — celui qui compte pour ne rien casser —
   EFFACER celle qui traine, geste que le menage de l'appli fait a la connexion
   et qui doit continuer de passer. */
await doit('fuite : on ne peut pas poser son e-mail a la creation du profil',
  ()=>assertFails(setDoc(doc(nv,'users',NOUVEAU),
      {pseudo:'Explorateur',email:'victime@exemple.be'})));
await doit('fuite : on ne peut pas ajouter son e-mail au profil public',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{email:'alice@exemple.be'},{merge:true})));
await doit('legitime : le menage efface une adresse heritee',
  ()=>assertSucceeds(setDoc(doc(a,'users',ALICE),{email:deleteField()},{merge:true})));
await doit('legitime : avatar photo normal',
  ()=>assertSucceeds(setDoc(doc(a,'users',ALICE),{avatar:{type:'photo',v:'data:image/png;base64,AAAA'}},{merge:true})));
await doit('legitime : quelqu un confirme une boisson en rayon',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s1'),
      {drinks:arrayUnion(9),'confirmations.9':increment(1),'seenAt.9':Date.now()})));
await doit('legitime : le createur renomme SON magasin',
  ()=>assertSucceeds(updateDoc(doc(a,'stores','s1'),{name:'Night Ixelles bis'})));
await doit('legitime : import OSM cree un magasin (rayon probable, sans « verifie »)',
  ()=>assertSucceeds(setDoc(doc(m,'stores','sNouveau'),
      {name:'Carrefour Flagey',lat:50.8,lng:4.3,drinks:[1,2],osmImport:true})));
await doit('bloque : creer un magasin deja marque verifie',
  ()=>assertFails(setDoc(doc(m,'stores','sTriche'),
      {name:'Faux',lat:50.8,lng:4.3,drinks:[1],drinksVerified:[1]})));
await doit('legitime : un vote de decouverte (lot atomique comme dans l app)',
  ()=>{ const b=writeBatch(m);
        b.update(doc(m,'discoveries','d1'),{votes:increment(1)});
        b.set(doc(m,'discoveries','d1','votedBy',MALLORY),{votedAt:serverTimestamp()});
        return assertSucceeds(b.commit()); });
await doit('legitime : increment d une note communautaire',
  ()=>assertSucceeds(setDoc(doc(m,'stats','drinkRatings'),{'2':{n:1,s:4}},{merge:true})));
await doit('legitime : l admin efface une statistique',
  ()=>assertSucceeds(deleteDoc(doc(ad,'stats','drinkRatings'))));

/* ── ce qui doit etre BLOQUE (attaques) ────────────────────────────────── */
await doit('bloque : Mallory pose la pastille verte sur un magasin',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{drinksVerified:arrayUnion(42)})));
await doit('bloque : Mallory se certifie elle-meme',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{certified:true})));
await doit('bloque : Mallory s attribue un magasin',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{owner:MALLORY})));
await doit('bloque : Mallory deplace le magasin d Alice',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{lat:25.2,lng:55.3})));
await doit('bloque : un pseudo de 4000 caracteres',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{pseudo:'x'.repeat(4000)},{merge:true})));
await doit('bloque : des points en texte piege (XSS stocke)',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{points:'<img src=x onerror=alert(1)>'},{merge:true})));
await doit('bloque : un avatar avec un champ inconnu',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{avatar:{type:'photo',v:'x',onload:'alert(1)'}},{merge:true})));
await doit('bloque : 400 favoris publies',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{favs:Array(400).fill(1)},{merge:true})));
await doit('bloque : Mallory ecrit dans le profil d Alice',
  ()=>assertFails(setDoc(doc(m,'users',ALICE),{points:9999},{merge:true})));
await doit('bloque : Mallory efface ses penalites anti-triche',
  ()=>assertFails(setDoc(doc(m,'users',MALLORY),{penalty:0},{merge:true})));
await doit('bloque : votes:999 en une seule ecriture',
  ()=>assertFails(updateDoc(doc(m,'discoveries','d1'),{votes:999})));
await doit('bloque : deuxieme vote de la meme personne',
  ()=>{ const b=writeBatch(m);
        b.update(doc(m,'discoveries','d1'),{votes:increment(1)});
        b.set(doc(m,'discoveries','d1','votedBy',MALLORY),{votedAt:serverTimestamp()});
        return assertFails(b.commit()); });
await doit('bloque : vote sans passer par votedBy',
  ()=>assertFails(updateDoc(doc(m,'discoveries','d1'),{votes:increment(1)})));
await doit('bloque : foundIn de 500 magasins',
  ()=>assertFails(updateDoc(doc(m,'discoveries','d1'),{foundIn:Array(500).fill('s1')})));
await doit('bloque : un compte anonyme efface toutes les notes',
  ()=>assertFails(deleteDoc(doc(m,'stats','scanCounts'))));
await doit('bloque : lecture des signalements par un tiers',
  ()=>assertFails(getDoc(doc(m,'reports','r1'))));
await doit('bloque : signalement signe du nom d un autre',
  ()=>assertFails(addDoc(collection(m,'reports'),{by:ALICE,type:'rupture',storeId:'s1',drinkId:1})));
await doit('bloque : lecture de la presence par un tiers',
  ()=>assertFails(getDoc(doc(m,'presence',ALICE))));
await doit('bloque : ecriture dans le journal admin par un tiers',
  ()=>assertFails(addDoc(collection(m,'adminLog'),{par:MALLORY,action:'test'})));
await doit('bloque : lecture du journal admin',
  ()=>assertFails(getDoc(doc(m,'adminLog','x'))));
await doit('bloque : un anonyme sans compte ecrit un magasin',
  ()=>assertFails(updateDoc(doc(anon,'stores','s1'),{drinks:arrayUnion(5)})));
await doit('bloque : lecture des sauvegardes (_meta)',
  ()=>assertFails(getDoc(doc(m,'_meta','sauvegardes'))));
await doit('legitime : sous-collection privee d Alice',
  ()=>assertSucceeds(setDoc(doc(a,'users',ALICE,'prive','notes'),{x:1})));
await doit('bloque : Mallory lit la sous-collection privee d Alice',
  ()=>assertFails(getDoc(doc(m,'users',ALICE,'prive','notes'))));
await doit('bloque : profil recree sans penalite apres effacement',
  ()=>assertFails(setDoc(doc(m,'users',MALLORY),{pseudo:'M',penalty:0})));
/* ── chasses de zone et veilles (audit des Cloud Functions) ───────────── */
/* Reproduit fbJoinHunt / fbLeaveHunt A L'IDENTIQUE : updateDoc, pas setDoc.
   Avec setDoc, « seekers.uid » serait un nom de champ litteral et n'entrerait
   jamais dans la carte seekers — c'est le bug que ce banc d'essai a trouve. */
await doit('legitime : rejoindre une chasse',
  ()=>assertSucceeds(updateDoc(doc(m,'hunts','7'),
      {drinkName:'Ramune',emoji:'',['seekers.'+MALLORY]:{lat:50.8,lng:4.3,at:2}})));
await doit('verifie : le chercheur entre bien dans la carte seekers',
  async()=>{ const d=await getDoc(doc(a,'hunts','7'));
             const s=(d.data()||{}).seekers||{};
             if(!s[MALLORY]) throw new Error('seekers ne contient pas le chercheur');
             if(Object.prototype.hasOwnProperty.call(d.data(),'seekers.'+MALLORY))
               throw new Error('champ litteral pointe cree'); });
await doit('legitime : quitter une chasse',
  ()=>assertSucceeds(updateDoc(doc(m,'hunts','7'),{['seekers.'+MALLORY]:null})));
await doit('legitime : creer une chasse neuve sur une autre boisson',
  ()=>assertSucceeds(setDoc(doc(m,'hunts','99'),
      {drinkId:99,drinkName:'Milkis',seekers:{[MALLORY]:{lat:50.8,lng:4.3,at:1}}})));
await doit('bloque : inscrire un chercheur factice',
  ()=>assertFails(setDoc(doc(m,'hunts','123'),
      {drinkId:123,drinkName:'x',seekers:{faux:{lat:null,lng:null,at:1}}})));
await doit('bloque : document de chasse a identifiant libre',
  ()=>assertFails(setDoc(doc(m,'hunts','simtest_9'),
      {drinkId:5,drinkName:'x',seekers:{[MALLORY]:{lat:50.8,lng:4.3,at:1}}})));
await doit('bloque : eteindre les alertes d une boisson (_lastPush)',
  ()=>assertFails(updateDoc(doc(m,'hunts','7'),{_lastPush:Date.now()+1e12})));
await doit('bloque : retirer le chercheur d un autre',
  ()=>assertFails(updateDoc(doc(m,'hunts','7'),{['seekers.'+ALICE]:null})));
/* La date d'inscription (at) est figee : elle prouve qu'on chassait AVANT
   qu'un aidant reponde. Se repositionner ne touche que lat/lng. */
await doit('legitime : se repositionner sans toucher a sa date d inscription',
  ()=>assertSucceeds(updateDoc(doc(a,'hunts','7'),
      {['seekers.'+ALICE+'.lat']:50.9,['seekers.'+ALICE+'.lng']:4.4})));
await doit('bloque : reecrire sa date d inscription (antidatage / rajeunissement)',
  ()=>assertFails(updateDoc(doc(a,'hunts','7'),{['seekers.'+ALICE]:{lat:50.8,lng:4.3,at:999}})));
await doit('bloque : apparaitre comme chercheur sans date d inscription',
  ()=>assertFails(updateDoc(doc(m,'hunts','99'),{['seekers.'+ALICE+'.lat']:50.8})));
await doit('bloque : creer une chasse en s inscrivant sans date',
  ()=>assertFails(setDoc(doc(m,'hunts','101'),
      {drinkId:101,drinkName:'x',seekers:{[MALLORY]:{lat:50.8,lng:4.3}}})));
/* La provenance d'un rapport voyage dans note ("source|distance") : le
   serveur ne credite rien a un rapport fait de loin. */
await doit('legitime : rapport stock avec provenance dans note',
  ()=>assertSucceeds(addDoc(collection(a,'reports'),
      {by:ALICE,byPseudo:'Alice',type:'stock',storeId:'s1',drinkId:1,note:'chasse-vue|42',createdAt:serverTimestamp()})));

await doit('legitime : Alice cree sa veille',
  ()=>assertSucceeds(setDoc(doc(a,'watches',ALICE+'_424'),
      {uid:ALICE,drinkId:424,drinkName:'Ramune',lat:50.8,lng:4.3,radius:10})));
await doit('legitime : Alice regle le rayon de sa veille',
  ()=>assertSucceeds(setDoc(doc(a,'watches',ALICE+'_424'),{uid:ALICE,radius:20},{merge:true})));
await doit('bloque : veille a identifiant fantaisiste',
  ()=>assertFails(setDoc(doc(m,'watches','piege1'),{uid:MALLORY,drinkId:424242})));
await doit('bloque : repointer sa veille sur une victime',
  ()=>{ return setDoc(doc(m,'watches',MALLORY+'_777'),{uid:MALLORY,drinkId:777,drinkName:'x',lat:null,radius:20})
          .then(()=>assertFails(setDoc(doc(m,'watches',MALLORY+'_777'),{uid:ALICE},{merge:true}))); });
await doit('bloque : lire la veille d un autre',
  ()=>assertFails(getDoc(doc(m,'watches',ALICE+'_424'))));
await doit('bloque : lire le compteur global d IA',
  ()=>assertFails(getDoc(doc(m,'_meta','aiQuotaGlobal'))));

/* ── audit adverse complet : decouvertes, identite des magasins ───────── */
await doit('legitime : creer une decouverte par code-barre',
  ()=>assertSucceeds(setDoc(doc(m,'discoveries','4901234567894'),
      {name:'Ramune Original',brand:'Sangaria',votes:1,barcode:'4901234567894',
       by:MALLORY,byPseudo:'Pirate',cat:'soda'})));
await doit('legitime : proposition par photo (identifiant m+horodatage)',
  ()=>assertSucceeds(setDoc(doc(m,'discoveries','m1787946607178'),
      {name:'Milkis',brand:'',votes:1,barcode:'m1787946607178',by:MALLORY,
       hasPhoto:true,manualProposal:true})));
await doit('bloque : decouverte a identifiant piege (guillemet)',
  ()=>assertFails(setDoc(doc(m,'discoveries','x" onmouseover=alert(1) y="'),
      {name:'x',votes:1,barcode:'x',by:MALLORY})));
await doit('bloque : decouverte creee avec 999 votes',
  ()=>assertFails(setDoc(doc(m,'discoveries','4901234567895'),
      {name:'x',votes:999,barcode:'4901234567895',by:MALLORY})));
await doit('bloque : decouverte signee du nom d un autre',
  ()=>assertFails(setDoc(doc(m,'discoveries','4901234567896'),
      {name:'x',votes:1,barcode:'4901234567896',by:ALICE})));
await doit('bloque : decouverte avec un champ invente',
  ()=>assertFails(setDoc(doc(m,'discoveries','4901234567897'),
      {name:'x',votes:1,barcode:'4901234567897',by:MALLORY,adminNote:'coucou'})));
await doit('bloque : nom de decouverte de 500 caracteres',
  ()=>assertFails(setDoc(doc(m,'discoveries','4901234567898'),
      {name:'x'.repeat(500),votes:1,barcode:'4901234567898',by:MALLORY})));

await doit('bloque : s attribuer le magasin d un autre (addedBy)',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{addedBy:MALLORY})));
await doit('bloque : deplacer un magasin par son geohash',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{geohash:'u0000000000'})));
await doit('bloque : se placer dans la file de certification',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{verifiedSource:'photos rayon (08/2026)'})));
await doit('legitime : import OSM ecrit sa source d origine',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s1'),{verifiedSource:'catalogue enseigne (auto)'})));

await doit('bloque : injecter des magasins dans foundIn (non-auteur)',
  ()=>assertFails(updateDoc(doc(m,'discoveries','d1'),{foundIn:['s1','s2']})));
await doit('legitime : l auteur dit ou il a vu sa decouverte',
  ()=>assertSucceeds(updateDoc(doc(a,'discoveries','d1'),{foundIn:['s1']})));
await doit('bloque : aspirer toutes les photos de decouvertes',
  ()=>assertFails(getDocs(collection(m,'discoveryPhotos'))));
await doit('legitime : lire UNE photo de decouverte',
  ()=>assertSucceeds(getDoc(doc(m,'discoveryPhotos','d1'))));
await doit('bloque : photo de decouverte signee d un autre',
  ()=>assertFails(setDoc(doc(m,'discoveryPhotos','d9'),{data:'x',by:ALICE})));
await doit('bloque : magasin invente au nom de 10000 caracteres',
  ()=>assertFails(setDoc(doc(m,'stores','sLong'),
      {name:'x'.repeat(10000),lat:50.8,lng:4.3})));
await doit('bloque : magasin sans coordonnees valides',
  ()=>assertFails(setDoc(doc(m,'stores','sHorsMonde'),
      {name:'Nulle part',lat:'50.8',lng:4.3})));
await doit('legitime : la communaute cree un night shop',
  ()=>assertSucceeds(setDoc(doc(m,'stores','sNight'),
      {name:'ARARAT Night Shop',lat:50.83,lng:4.36,drinks:[],
       confirmations:{},community:true,addedBy:MALLORY})));

await doit('bloque : s offrir une mise en avant payante',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{partner:true})));
await doit('bloque : creer un magasin deja mis en avant',
  ()=>assertFails(setDoc(doc(m,'stores','sPub'),
      {name:'Pub',lat:50.8,lng:4.3,partner:true})));

/* ── fiche commercant privee ─────────────────────────────────────────── */
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'merchants',ALICE),{stores:['s1'],updatedAt:1});
  await setDoc(doc(db,'stores','s1','stats','2026-08-28'),{vues:12,itineraires:3});
});
await doit('legitime : Alice lit sa fiche commercant',
  ()=>assertSucceeds(getDoc(doc(a,'merchants',ALICE))));
await doit('bloque : Mallory lit la fiche commercant d Alice',
  ()=>assertFails(getDoc(doc(m,'merchants',ALICE))));
await doit('bloque : s ajouter une boutique dans sa fiche',
  ()=>assertFails(setDoc(doc(m,'merchants',MALLORY),{stores:['s1']})));
await doit('legitime : la gerante lit l audience de SA boutique',
  ()=>assertSucceeds(getDoc(doc(a,'stores','s1','stats','2026-08-28'))));
await doit('bloque : lire l audience de la boutique d en face',
  ()=>assertFails(getDoc(doc(m,'stores','s1','stats','2026-08-28'))));
await doit('bloque : un anonyme lit une audience',
  ()=>assertFails(getDoc(doc(anon,'stores','s1','stats','2026-08-28'))));

await doit('bloque : se declarer paye (traces de verification)',
  ()=>assertFails(setDoc(doc(m,'verifications','cs_test_1'),
      {uid:MALLORY,storeId:'s1',etat:'payee'})));
await doit('bloque : lire les traces de paiement',
  ()=>assertFails(getDoc(doc(m,'verifications','cs_test_1'))));

await doit('bloque : marquer une zone Overture comme faite (client)',
  ()=>assertFails(setDoc(doc(m,'zonesOverture','z_792_406'),{etat:'faite',quand:1})));
await doit('bloque : lire les zones Overture (client)',
  ()=>assertFails(getDoc(doc(m,'zonesOverture','z_792_406'))));
/* LE DON. Personne ne doit pouvoir se declarer donateur ni lire les traces :
   ce serait le moyen le plus simple de faire taire la demande de soutien, et
   surtout de se fabriquer une qualite qu'on n'a pas payee. Seule la Cloud
   Function ecrit ici (Admin SDK, qui contourne ces regles). */
await doit('bloque : se declarer donateur (traces de dons)',
  ()=>assertFails(setDoc(doc(m,'dons','cs_don_1'),
      {uid:MALLORY,etat:'payee',montant:50})));
await doit('bloque : lire les traces de dons',
  ()=>assertFails(getDoc(doc(m,'dons','cs_don_1'))));
await doit('bloque : s inscrire soi-meme comme soutien',
  ()=>assertFails(setDoc(doc(m,'soutiens',MALLORY),{total:50,fois:1})));
await doit('bloque : lire le soutien de quelqu un d autre',
  ()=>assertFails(getDoc(doc(m,'soutiens',ALICE))));
await doit('legitime : Alice lit son propre soutien',
  ()=>assertSucceeds(getDoc(doc(a,'soutiens',ALICE))));

/* LA CHASSE AUX CODES-BARRES. Ces regles laissent la communaute ECRIRE : ce
   sont donc celles qu'il faut le plus attaquer. Ce qu'on verifie ici, c'est
   qu'on ne peut ni se compter deux fois, ni ajouter quelqu'un d'autre, ni
   detourner un lien vers une autre boisson une fois les confirmations reunies. */
await doit('legitime : Alice propose un code pour une boisson orpheline',
  ()=>assertSucceeds(setDoc(doc(a,'chasseCodes','5000112637939'),
      {drinkId:1783615414484,drinkName:'Golden Power',barcode:'5000112637939',
       par:[ALICE],etat:'attente',createdAt:serverTimestamp()})));
await doit('bloque : proposer en se declarant deja confirme par un autre',
  ()=>assertFails(setDoc(doc(m,'chasseCodes','5449000000996'),
      {drinkId:1,drinkName:'X',barcode:'5449000000996',
       par:[ALICE,MALLORY],etat:'attente',createdAt:serverTimestamp()})));
await doit('bloque : proposer un lien deja marque comme pose',
  ()=>assertFails(setDoc(doc(m,'chasseCodes','5449000011527'),
      {drinkId:1,drinkName:'X',barcode:'5449000011527',
       par:[MALLORY],etat:'pose',createdAt:serverTimestamp()})));
await doit('legitime : Mallory confirme la proposition d Alice',
  ()=>assertSucceeds(updateDoc(doc(m,'chasseCodes','5000112637939'),
      {par:[ALICE,MALLORY]})));
await doit('bloque : se compter une deuxieme fois',
  ()=>assertFails(updateDoc(doc(m,'chasseCodes','5000112637939'),
      {par:[ALICE,MALLORY,MALLORY]})));
await doit('bloque : detourner le lien vers une autre boisson en confirmant',
  ()=>assertFails(updateDoc(doc(a,'chasseCodes','5000112637939'),
      {par:[ALICE,MALLORY,ALICE],drinkId:99999})));
await doit('bloque : se declarer soi-meme valide (etat pose)',
  ()=>assertFails(updateDoc(doc(a,'chasseCodes','5000112637939'),{etat:'pose'})));
await doit('bloque : un anonyme confirme un code',
  ()=>assertFails(updateDoc(doc(anon,'chasseCodes','5000112637939'),
      {par:[ALICE,MALLORY,'anon']})));
await doit('legitime : tout le monde peut LIRE la chasse (sans compte)',
  ()=>assertSucceeds(getDoc(doc(anon,'chasseCodes','5000112637939'))));

await doit('bloque : se declarer administrateur',
  ()=>assertFails(setDoc(doc(m,'admins',MALLORY),{ok:true})));

/* Les deux coups de main d'Alice sont poses par le serveur (Admin SDK), donc
   regles desactivees — exactement comme en production. */
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'coupsDeMain',ALICE,'recus','r1'),
    {aidantUid:'aide1',aidantPseudo:'Lina',drinkId:1,storeId:'s1',at:1756000000000,merci:false});
  await setDoc(doc(db,'coupsDeMain',ALICE,'recus','r2'),
    {aidantUid:'aide2',aidantPseudo:'Sam',drinkId:2,storeId:'s2',at:1756000000000,merci:true});
});

/* ── LES COUPS DE MAIN ───────────────────────────────────────────────────
   Ce n'est pas un canal, et ces epreuves sont ce qui l'en empeche. Le
   chercheur lit une projection choisie par le serveur ; il ne peut ecrire
   qu'un booleen, et dans un seul sens. Sans le dernier test, une bascule en
   boucle ferait sonner le telephone de l'aidant a volonte. ── */
await doit('legitime : Alice lit ses coups de main',
  ()=>assertSucceeds(getDoc(doc(a,'coupsDeMain',ALICE,'recus','r1'))));
await doit('bloque : lire les coups de main de quelqu un d autre',
  ()=>assertFails(getDoc(doc(m,'coupsDeMain',ALICE,'recus','r1'))));
await doit('bloque : s ecrire un coup de main',
  ()=>assertFails(setDoc(doc(m,'coupsDeMain',MALLORY,'recus','r9'),
      {aidantUid:MALLORY,aidantPseudo:'Moi',drinkId:1,storeId:'s1',at:1,merci:false})));
await doit('legitime : dire merci une fois',
  ()=>assertSucceeds(updateDoc(doc(a,'coupsDeMain',ALICE,'recus','r1'),{merci:true})));
await doit('bloque : retirer son merci (relance de notification)',
  ()=>assertFails(updateDoc(doc(a,'coupsDeMain',ALICE,'recus','r2'),{merci:false})));
await doit('bloque : changer autre chose que le merci',
  ()=>assertFails(updateDoc(doc(a,'coupsDeMain',ALICE,'recus','r1'),
      {merci:true,aidantPseudo:'AutreNom'})));
await doit('legitime : cocher aider en discret sur son profil',
  ()=>assertSucceeds(setDoc(doc(a,'users',ALICE),{aideDiscrete:true},{merge:true})));
await doit('bloque : aideDiscrete qui n est pas un booleen',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{aideDiscrete:'oui'},{merge:true})));

/* ── LES SIGNALEMENTS ────────────────────────────────────────────────────
   Le motif vient d'une liste FERMEE : c'est ce qui empeche un formulaire de
   signalement de devenir un canal pour insulter la personne visee. Et
   personne ne relit ses propres signalements, meme leur auteur : les ouvrir
   en lecture ferait de la collection un canal (« je vois que tu m'as
   signale »). ── */
await doit('legitime : signaler une decouverte avec un motif de la liste',
  ()=>assertSucceeds(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'decouverte',cibleId:'d1',motif:'sexuel',
       apercu:'Nom du produit',at:new Date(),etat:'nouveau'})));
await doit('bloque : signaler au nom de quelqu un d autre',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:ALICE,cibleType:'decouverte',cibleId:'d1',motif:'spam',at:new Date(),etat:'nouveau'})));
/* SIGNALER UN MESSAGE PRIVE. L'application heberge une messagerie entre
   inconnus, avec envoi de photos : le signalement y est obligatoire, et il
   doit FONCTIONNER. 'conversation' manquait a la liste fermee : le bouton
   s'affichait, l'ecriture partait, la regle la refusait — et l'app traduisait
   ce refus par « Connecte-toi pour signaler », a quelqu'un de connecte. */
await doit('legitime : signaler un message prive',
  ()=>assertSucceeds(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'conversation',cibleId:'c1',motif:'harcelement',at:new Date(),etat:'nouveau'})));
await doit('legitime : signaler la photo d une vitrine',
  ()=>assertSucceeds(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'vitrine',cibleId:'s1_p1',motif:'sexuel',at:new Date(),etat:'nouveau'})));
await doit('bloque : un type de cible invente',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'nimportequoi',cibleId:'x',motif:'spam',at:new Date(),etat:'nouveau'})));

await doit('bloque : un motif invente (texte libre deguise)',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'profil',cibleId:'u1',motif:'tu es un imbecile',at:new Date(),etat:'nouveau'})));
await doit('bloque : un champ en plus pour glisser du texte',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'profil',cibleId:'u1',motif:'spam',
       message:'insulte',at:new Date(),etat:'nouveau'})));
await doit('bloque : se declarer deja traite',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'profil',cibleId:'u1',motif:'spam',at:new Date(),etat:'traite'})));
await doit('bloque : un apercu de plus de 400 caracteres',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'profil',cibleId:'u1',motif:'spam',
       apercu:'x'.repeat(401),at:new Date(),etat:'nouveau'})));
await doit('bloque : lire les signalements, meme les siens',
  ()=>assertFails(getDocs(collection(m,'abus'))));
await doit('bloque : un type de cible invente',
  ()=>assertFails(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'magasin',cibleId:'s1',motif:'spam',at:new Date(),etat:'nouveau'})));

/* LE CODE DE PARRAINAGE. Il vivait dans users/{uid}, qui est en lecture
   publique pour faire marcher le classement : lister les profils suffisait a
   reconstituer les codes de tout le monde. La table refCodes (code vers uid)
   etait bien protegee, la table INVERSE ne l'etait pas. */
await doit('legitime : Alice lit son propre code de parrainage',
  ()=>assertSucceeds(getDoc(doc(a,'refMine',ALICE))));
await doit('bloque : lire le code de parrainage de quelqu un d autre',
  ()=>assertFails(getDoc(doc(m,'refMine',ALICE))));
await doit('bloque : s ecrire un code de parrainage',
  ()=>assertFails(setDoc(doc(m,'refMine',MALLORY),{code:'ABCDE'})));

/* « Stores » AVEC UNE MAJUSCULE. Vestige d'une ancienne version : un seul
   document y dormait et aucun code ne la lisait, mais elle avait un jeu de
   regles complet qui laissait tout compte connecte y ecrire. Un entrepot
   invisible et inscriptible. Le bloc a ete retire ; ces deux epreuves
   verifient qu'elle est bien tombee dans le refus par defaut, et qu'elle n'y
   revient pas si quelqu'un recopie un jour l'ancien bloc par megarde. */
await doit('bloque : ecrire dans Stores (majuscule, collection morte)',
  ()=>assertFails(setDoc(doc(m,'Stores','faux1'),
      {name:'Faux magasin',lat:50.8,lng:4.3})));
await doit('bloque : lire Stores (majuscule, collection morte)',
  ()=>assertFails(getDoc(doc(m,'Stores','ss7GMAGpBfvLmkgwMw9B'))));

/* LE PASS COMMERCANT. Trois niveaux, ecrits par l'administrateur seul. Si le
   client pouvait ecrire dans merchants/{uid}, il lui suffirait de se declarer
   « pass complet » pour s'offrir les fonctions payantes — et de s'attribuer la
   boutique du voisin, ce qui lui ouvrirait le scan de frigo de ce magasin.
   La pastille bleue, elle, ne depend pas du pass : elle vit dans
   stores/{id}.certified et atteste d'une identite, pas d'un paiement. */
await doit('legitime : l admin accorde le pass frigo',
  ()=>assertSucceeds(setDoc(doc(ad,'merchants',ALICE),
      {stores:['s1'],pass:'frigo',passOrigine:'lancement'})));
await doit('legitime : Alice lit son propre compte commercant',
  ()=>assertSucceeds(getDoc(doc(a,'merchants',ALICE))));
await doit('bloque : lire le compte commercant de quelqu un d autre',
  ()=>assertFails(getDoc(doc(m,'merchants',ALICE))));
await doit('bloque : s accorder le pass complet soi-meme',
  ()=>assertFails(setDoc(doc(m,'merchants',MALLORY),
      {stores:[],pass:'complet',passOrigine:'paiement'})));
await doit('bloque : s ajouter la boutique d un autre',
  ()=>assertFails(setDoc(doc(m,'merchants',MALLORY),{stores:['s1']},{merge:true})));
await doit('bloque : hausser son propre pass par une mise a jour',
  ()=>assertFails(updateDoc(doc(a,'merchants',ALICE),{pass:'complet'})));
await doit('bloque : un pass invente, meme par l admin',
  ()=>assertFails(setDoc(doc(ad,'merchants',ALICE),
      {stores:['s1'],pass:'illimite'},{merge:true})));
await doit('bloque : une origine de pass inventee, meme par l admin',
  ()=>assertFails(setDoc(doc(ad,'merchants',ALICE),
      {stores:['s1'],pass:'frigo',passOrigine:'cadeau'},{merge:true})));
await doit('legitime : l admin retire le pass',
  ()=>assertSucceeds(setDoc(doc(ad,'merchants',ALICE),{pass:'aucun'},{merge:true})));

/* L'ANNONCE DU COMMERCANT — le contenu du pass complet. Elle doit etre
   ecrivable par le gerant au pass complet de CE magasin, et par personne
   d'autre : ni un visiteur, ni un gerant au pass frigo, ni le gerant d'un
   AUTRE magasin. Elle est publique en lecture, comme le magasin qu'elle
   accompagne, et l'administrateur doit pouvoir l'effacer sans son auteur. */
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'merchants',ALICE),{stores:['s1'],pass:'complet',passOrigine:'paiement'});
  await setDoc(doc(db,'merchants',MALLORY),{stores:['s2'],pass:'frigo',passOrigine:'lancement'});
  await setDoc(doc(db,'stores','s2'),{name:'Autre',brand:'',lat:50.8,lng:4.3,addedBy:MALLORY,
      drinks:[],drinksVerified:[],confirmations:{},seenAt:{}});
});
const ANN={texte:'Livraison offerte des 20 euros',par:ALICE,actif:true};
await doit('legitime : Alice au pass complet publie son annonce',
  ()=>assertSucceeds(setDoc(doc(a,'annonces','s1'),ANN)));
await doit('legitime : n importe qui lit une annonce',
  ()=>assertSucceeds(getDoc(doc(anon,'annonces','s1'))));
await doit('bloque : un visiteur publie une annonce',
  ()=>assertFails(setDoc(doc(m,'annonces','s1'),{texte:'Faux',par:MALLORY,actif:true})));
await doit('bloque : Mallory au pass frigo publie une annonce',
  ()=>assertFails(setDoc(doc(m,'annonces','s2'),{texte:'Promo',par:MALLORY,actif:true})));
await doit('bloque : signer une annonce du nom d un autre',
  ()=>assertFails(setDoc(doc(a,'annonces','s1'),{texte:'Coucou',par:MALLORY,actif:true})));
await doit('bloque : une annonce de plus de 90 caracteres',
  ()=>assertFails(setDoc(doc(a,'annonces','s1'),{texte:'x'.repeat(91),par:ALICE,actif:true})));
await doit('bloque : une annonce vide',
  ()=>assertFails(setDoc(doc(a,'annonces','s1'),{texte:'',par:ALICE,actif:true})));
await doit('bloque : glisser un champ en plus dans l annonce',
  ()=>assertFails(setDoc(doc(a,'annonces','s1'),{texte:'Promo',par:ALICE,actif:true,certified:true})));
await doit('bloque : Alice publie sur un magasin qui n est pas le sien',
  ()=>assertFails(setDoc(doc(a,'annonces','s2'),{texte:'Promo',par:ALICE,actif:true})));
await doit('legitime : l admin efface une annonce',
  ()=>assertSucceeds(deleteDoc(doc(ad,'annonces','s1'))));

await doit('legitime : signaler une annonce de commercant',
  ()=>assertSucceeds(addDoc(collection(m,'abus'),
      {par:MALLORY,cibleType:'annonce',cibleId:'s1',motif:'alcool',
       apercu:'texte de l annonce',at:new Date(),etat:'nouveau'})));

/* ══ LA MESSAGERIE ═══════════════════════════════════════════════════════
   Aucune Cloud Function derriere (plan Spark) : ces regles sont TOUT ce qui
   separe un fil prive d'un canal de harcelement. On attaque donc dans
   l'ordre ou un malveillant le ferait : lire un fil qui n'est pas le sien,
   ecrire a qui l'a bloque, insister aupres de qui n'a pas repondu, s'accepter
   soi-meme, gonfler la pastille de l'autre, deposer un message d'un mega-octet,
   reecrire un message deja lu.

   LE LOT ATOMIQUE. L'app envoie un message et la mise a jour de la
   conversation dans UN SEUL lot (fbEnvoyerMessage). Les regles du message
   lisent la conversation d'AVANT le lot par get() — c'est la qu'est le
   dernier lastAt et le reqCount a verifier — et celle d'APRES par getAfter(),
   pour exiger que la conversation soit bien mise a jour. L'epreuve « lot
   atomique » qui passe ci-dessous PROUVE que get() renvoie l'etat d'avant :
   si get() lisait l'etat d'apres, lastAt vaudrait l'heure de l'envoi et le
   rythme de 700 ms refuserait tout message, toujours. ── */
const CONV='alice_mallory', CONV2='mallory_nouveau1';
/* Remet lastAt dans le passe, regles desactivees : chaque epreuve d'envoi
   repart d'un fil « calme », sans attendre 700 ms d'horloge reelle. */
async function filCalme(cid, quand){
  await env.withSecurityRulesDisabled(c=>updateDoc(doc(c.firestore(),'conversations',cid),
    {lastAt:Timestamp.fromMillis(quand ?? Date.now()-10000)}));
}
/* Reproduit fbEnvoyerMessage A L'IDENTIQUE : message + conversation, un lot. */
function envoi(db, cid, moi, autre, msg={}, conv={}, mid){
  const b=writeBatch(db);
  const ref=mid ? doc(db,'conversations',cid,'messages',mid)
                : doc(collection(db,'conversations',cid,'messages'));
  b.set(ref,{by:moi,at:serverTimestamp(),type:'text',text:'Salut',...msg});
  b.update(doc(db,'conversations',cid),{lastAt:serverTimestamp(),
    lastMsg:{by:moi,type:msg.type||'text',text:String(msg.text??'Salut').slice(0,80),at:serverTimestamp()},
    ['unread.'+autre]:increment(1),...conv});
  return b.commit();
}
/* Le document exact que fbOuvrirConversation ecrit. */
const nouvelle=(moi,autre,extra={})=>({members:[moi,autre].sort(),createdBy:moi,
  createdAt:serverTimestamp(),state:'request',requestBy:moi,reqCount:0,
  lastAt:serverTimestamp(),unread:{[moi]:0,[autre]:0},...extra});

/* La liste de blocage : a soi, et a personne d'autre. */
await doit('legitime : Alice bloque Mallory',
  ()=>assertSucceeds(setDoc(doc(a,'blocks',ALICE),{list:[MALLORY],at:serverTimestamp()})));
await doit('bloque : Mallory lit la liste de bloques d Alice',
  ()=>assertFails(getDoc(doc(m,'blocks',ALICE))));
await doit('bloque : Mallory se retire de la liste de bloques d Alice',
  ()=>assertFails(setDoc(doc(m,'blocks',ALICE),{list:[],at:serverTimestamp()})));
await doit('bloque : une liste de 201 bloques',
  ()=>assertFails(setDoc(doc(m,'blocks',MALLORY),{list:Array(201).fill('x'),at:serverTimestamp()})));
await doit('bloque : un champ en plus dans la liste de bloques',
  ()=>assertFails(setDoc(doc(m,'blocks',MALLORY),{list:[],at:serverTimestamp(),note:'x'})));
await doit('legitime : Mallory pose une liste de bloques vide',
  ()=>assertSucceeds(setDoc(doc(m,'blocks',MALLORY),{list:[],at:serverTimestamp()})));

/* La conversation : un fil par paire, membres tries et figes, nee en demande. */
await doit('legitime : Mallory ouvre une conversation avec Alice (demande)',
  ()=>assertSucceeds(setDoc(doc(m,'conversations',CONV),nouvelle(MALLORY,ALICE))));
await doit('bloque : un tiers ouvre une conversation entre deux autres',
  ()=>assertFails(setDoc(doc(nv,'conversations','admin1_alice'),nouvelle(ALICE,ADMIN))));
await doit('bloque : membres non tries',
  ()=>assertFails(setDoc(doc(nv,'conversations',CONV2),
      nouvelle(NOUVEAU,MALLORY,{members:[NOUVEAU,MALLORY]}))));
await doit('bloque : identifiant qui ne correspond pas aux membres',
  ()=>assertFails(setDoc(doc(nv,'conversations','nouveau1_zoe'),nouvelle(NOUVEAU,MALLORY))));
await doit('bloque : conversation nee deja ouverte (sans demande)',
  ()=>assertFails(setDoc(doc(nv,'conversations',CONV2),nouvelle(NOUVEAU,MALLORY,{state:'open'}))));
await doit('bloque : demande signee du nom de l autre',
  ()=>assertFails(setDoc(doc(nv,'conversations',CONV2),nouvelle(NOUVEAU,MALLORY,{requestBy:MALLORY}))));
await doit('bloque : non-lus deja gonfles chez l autre a la creation',
  ()=>assertFails(setDoc(doc(nv,'conversations',CONV2),
      nouvelle(NOUVEAU,MALLORY,{unread:{[NOUVEAU]:0,[MALLORY]:5}}))));
await doit('bloque : conversation avec un champ en plus',
  ()=>assertFails(setDoc(doc(nv,'conversations',CONV2),nouvelle(NOUVEAU,MALLORY,{admin:true}))));
await doit('legitime : Alice lit la conversation dont elle est membre',
  ()=>assertSucceeds(getDoc(doc(a,'conversations',CONV))));
await doit('bloque : un tiers lit la conversation d Alice et Mallory',
  ()=>assertFails(getDoc(doc(nv,'conversations',CONV))));

/* La demande : un seul message pour qui ecrit le premier, rien pour l'autre
   tant qu'elle n'a pas accepte, et seule elle peut accepter. */
await filCalme(CONV);
await doit('bloque : Mallory, bloquee par Alice, envoie sa demande',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{},{reqCount:1})));
await doit('legitime : Alice debloque Mallory',
  ()=>assertSucceeds(setDoc(doc(a,'blocks',ALICE),{list:[],at:serverTimestamp()})));
await doit('bloque : message hors lot, sans mise a jour de la conversation',
  ()=>assertFails(addDoc(collection(m,'conversations',CONV,'messages'),
      {by:MALLORY,at:serverTimestamp(),type:'text',text:'Salut'})));
await doit('bloque : Alice (destinataire) repond avant d avoir accepte',
  ()=>assertFails(envoi(a,CONV,ALICE,MALLORY)));
await doit('bloque : Mallory envoie sa demande sans compter reqCount',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE)));
await doit('legitime : Mallory envoie son unique message de demande (lot atomique)',
  ()=>assertSucceeds(envoi(m,CONV,MALLORY,ALICE,{},{reqCount:1},'demande1')));
await doit('verifie : le lot a bien compte la demande et le non-lu d Alice',
  async()=>{ const d=(await getDoc(doc(a,'conversations',CONV))).data();
             if(d.reqCount!==1) throw new Error('reqCount = '+d.reqCount);
             if(d.unread[ALICE]!==1) throw new Error('unread[alice] = '+d.unread[ALICE]); });
await filCalme(CONV);
await doit('bloque : deuxieme message de demande (reqCount 1 vers 2)',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{},{reqCount:increment(1)})));
await doit('bloque : deuxieme message de demande en laissant reqCount a 1',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE)));
await doit('bloque : Mallory (demandeuse) accepte elle-meme sa demande',
  ()=>assertFails(updateDoc(doc(m,'conversations',CONV),{state:'open'})));
await doit('bloque : Mallory remet reqCount a zero pour reecrire',
  ()=>assertFails(updateDoc(doc(m,'conversations',CONV),{reqCount:0})));
await doit('bloque : changer les membres d une conversation',
  ()=>assertFails(updateDoc(doc(m,'conversations',CONV),{members:[MALLORY,NOUVEAU]})));
await doit('bloque : changer l auteur de la demande',
  ()=>assertFails(updateDoc(doc(m,'conversations',CONV),{requestBy:ALICE})));
await doit('bloque : un etat de conversation invente',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{state:'archived'})));
await doit('legitime : Alice accepte la demande (request vers open)',
  ()=>assertSucceeds(updateDoc(doc(a,'conversations',CONV),{state:'open'})));
await doit('bloque : revenir a l etat request une fois ouverte',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{state:'request'})));
await filCalme(CONV);
await doit('legitime : Alice repond dans le fil ouvert (lot atomique)',
  ()=>assertSucceeds(envoi(a,CONV,ALICE,MALLORY,{text:'Bonjour !'},{},'reponse1')));

/* Le rythme. lastAt est pose UN PEU DANS LE FUTUR (regles desactivees) : ainsi
   l'ecart avec l'heure de l'emulateur est surement inferieur a 700 ms, quelle
   que soit la lenteur de la machine qui fait tourner ce banc. */
await filCalme(CONV, Date.now()+5000);
await doit('bloque : deux messages a moins de 700 ms d intervalle',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE)));
await filCalme(CONV);

/* Les non-lus : les miens ne descendent qu'a zero, ceux de l'autre ne montent
   que de un, et seulement avec un message. */
await doit('legitime : Alice marque ses non-lus comme lus (unread[moi] a 0)',
  ()=>assertSucceeds(updateDoc(doc(a,'conversations',CONV),{['unread.'+ALICE]:0})));
await doit('bloque : Alice remet a zero les non-lus de Mallory',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{['unread.'+MALLORY]:0})));
await doit('bloque : gonfler les non-lus de l autre sans envoyer de message',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{['unread.'+MALLORY]:increment(1)})));
await doit('bloque : se gonfler ses propres non-lus',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{['unread.'+ALICE]:9})));
await doit('bloque : gonfler de 5 les non-lus de l autre en envoyant',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{},{['unread.'+ALICE]:increment(5)})));

/* Les bornes et la forme d'un message. */
await doit('bloque : un texte de 2001 caracteres',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{text:'x'.repeat(2001)})));
await doit('bloque : une image de 220 001 caracteres',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{type:'image',img:'x'.repeat(220001)})));
await doit('legitime : une image compressee par l app',
  ()=>assertSucceeds(envoi(m,CONV,MALLORY,ALICE,
      {type:'image',img:'data:image/jpeg;base64,'+'A'.repeat(1000)},{},'photo1')));
await filCalme(CONV);
await doit('bloque : un type de message invente',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{type:'html'})));
await doit('bloque : message signe du nom de l autre',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{by:ALICE})));
await doit('bloque : message antidate',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{at:Timestamp.fromMillis(Date.now()-86400000)})));
await doit('bloque : un champ en plus dans un message',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{html:'<b>x</b>'})));
await doit('bloque : une position en texte',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{type:'pos',lat:'50.8',lng:4.3})));
await doit('legitime : partager sa position',
  ()=>assertSucceeds(envoi(m,CONV,MALLORY,ALICE,{type:'pos',lat:50.823,lng:4.371},{},'pos1')));
await filCalme(CONV);
await doit('legitime : partager l emplacement d une boisson',
  ()=>assertSucceeds(envoi(m,CONV,MALLORY,ALICE,
      {type:'spot',storeId:'s1',storeName:'Night Ixelles',drinkId:1,drinkName:'Ramune'},{},'spot1')));
await filCalme(CONV);
await doit('bloque : un nom de magasin de 61 caracteres dans un emplacement',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE,{type:'spot',storeId:'s1',storeName:'x'.repeat(61)})));

/* Immuable, effacable par son auteur, lisible par les membres seuls. */
await doit('bloque : modifier un message envoye',
  ()=>assertFails(updateDoc(doc(m,'conversations',CONV,'messages','demande1'),{text:'modifie'})));
await doit('bloque : effacer le message d un autre',
  ()=>assertFails(deleteDoc(doc(a,'conversations',CONV,'messages','demande1'))));
await doit('legitime : Mallory efface son propre message',
  ()=>assertSucceeds(deleteDoc(doc(m,'conversations',CONV,'messages','demande1'))));
await doit('legitime : l admin efface un message',
  ()=>assertSucceeds(deleteDoc(doc(ad,'conversations',CONV,'messages','pos1'))));
await doit('legitime : Alice lit le fil',
  ()=>assertSucceeds(getDocs(collection(a,'conversations',CONV,'messages'))));
/* La requete EXACTE de la boite de reception (array-contains + orderBy + limit) :
   une regle qui passe en lecture directe peut refuser la requete si le moteur
   ne sait pas la prouver. C'est ce que l'app fait au demarrage. */
await doit('legitime : la requete de la boite de reception d un membre',
  ()=>assertSucceeds(getDocs(query(collection(a,'conversations'),where('members','array-contains',ALICE),orderBy('lastAt','desc'),limit(50)))));
await doit('bloque : la boite de reception de quelqu un d autre',
  ()=>assertFails(getDocs(query(collection(m,'conversations'),where('members','array-contains',ALICE),orderBy('lastAt','desc'),limit(50)))));
await doit('bloque : un tiers lit le fil',
  ()=>assertFails(getDocs(collection(nv,'conversations',CONV,'messages'))));
await doit('bloque : un tiers lit un message par son identifiant',
  ()=>assertFails(getDoc(doc(nv,'conversations',CONV,'messages','reponse1'))));
await doit('bloque : effacer une conversation',
  ()=>assertFails(deleteDoc(doc(a,'conversations',CONV))));

/* Le blocage prend effet au milieu d'un fil ouvert, immediatement. */
await doit('legitime : Alice bloque Mallory en pleine conversation',
  ()=>assertSucceeds(setDoc(doc(a,'blocks',ALICE),{list:[MALLORY],at:serverTimestamp()})));
await filCalme(CONV);
await doit('bloque : Mallory ecrit a Alice qui vient de la bloquer',
  ()=>assertFails(envoi(m,CONV,MALLORY,ALICE)));
await doit('legitime : Alice debloque Mallory a nouveau',
  ()=>assertSucceeds(setDoc(doc(a,'blocks',ALICE),{list:[],at:serverTimestamp()})));

/* Le refus : plus personne n'ecrit, et on ne rouvre pas. */
await doit('legitime : Nouveau fait une demande a Mallory',
  ()=>assertSucceeds(setDoc(doc(nv,'conversations',CONV2),nouvelle(NOUVEAU,MALLORY))));
await doit('legitime : Mallory refuse la demande',
  ()=>assertSucceeds(updateDoc(doc(m,'conversations',CONV2),{state:'declined'})));
await filCalme(CONV2);
await doit('bloque : ecrire dans une conversation refusee',
  ()=>assertFails(envoi(nv,CONV2,NOUVEAU,MALLORY,{},{reqCount:1})));
/* ── MASQUER UN FIL ─────────────────────────────────────────────────────────
   Le rapport demandait de pouvoir SUPPRIMER une conversation. Les regles s'y
   refusent, et l'epreuve « bloque : effacer un fil » plus bas le verifie :
   effacer emporterait la moitie de l'autre, et laisserait un harceleur nettoyer
   ses traces avant d'etre signale. « masque » range le fil de son cote — chacun
   n'ecrit que SA cle. C'est cette derniere ligne qui compte : sans elle, on
   ferait disparaitre la boite de reception de quelqu'un d'autre. ── */
await doit('legitime : Alice masque son fil avec Mallory',
  ()=>assertSucceeds(updateDoc(doc(a,'conversations',CONV),{['masque.'+ALICE]:serverTimestamp()})));
await doit('bloque : Alice masque le fil DU COTE DE MALLORY',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{['masque.'+MALLORY]:serverTimestamp()})));
await doit('bloque : Alice antidate son masquage',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),
      {['masque.'+ALICE]:Timestamp.fromMillis(Date.now()-86400000)})));
await doit('bloque : masquer un fil dont on n est pas membre',
  ()=>assertFails(updateDoc(doc(nv,'conversations',CONV),{['masque.'+NOUVEAU]:serverTimestamp()})));
await doit('legitime : Mallory masque le sien, sans toucher a celui d Alice',
  ()=>assertSucceeds(updateDoc(doc(m,'conversations',CONV),{['masque.'+MALLORY]:serverTimestamp()})));
await doit('bloque : une cle de masque qui n est pas un membre',
  ()=>assertFails(updateDoc(doc(a,'conversations',CONV),{['masque.zoe']:serverTimestamp()})));


await doit('bloque : rouvrir une conversation refusee',
  ()=>assertFails(updateDoc(doc(m,'conversations',CONV2),{state:'open'})));

/* ── LES AMIS ───────────────────────────────────────────────────────────────
   L'amitie ouvre la porte de la messagerie : un ami ecrit sans passer par les
   demandes. C'est donc exactement le chemin qu'un importun essaiera d'emprunter
   pour contourner les demandes — d'ou ces epreuves. La plus importante est
   « s'accepter soi-meme » : si elle passait, il suffirait de se declarer ami de
   n'importe qui pour lui ecrire sans son accord. ── */
const AMI='alice_nouveau1';
const demande=(moi,autre,extra={})=>({members:[moi,autre].sort(),requestBy:moi,
  state:'request',createdAt:serverTimestamp(),at:serverTimestamp(),...extra});

await doit('legitime : Alice demande Nouveau en ami',
  ()=>assertSucceeds(setDoc(doc(a,'amis',AMI),demande(ALICE,NOUVEAU))));
await doit('bloque : un tiers lit le lien d amitie',
  ()=>assertFails(getDoc(doc(m,'amis',AMI))));
await doit('bloque : Alice accepte sa PROPRE demande d amitie',
  ()=>assertFails(updateDoc(doc(a,'amis',AMI),{state:'ok',at:serverTimestamp()})));
await doit('bloque : Alice remplace les membres du lien',
  ()=>assertFails(updateDoc(doc(a,'amis',AMI),{members:[ALICE,MALLORY].sort(),at:serverTimestamp()})));
await doit('bloque : Alice se designe destinataire de sa propre demande',
  ()=>assertFails(updateDoc(doc(a,'amis',AMI),{requestBy:NOUVEAU,at:serverTimestamp()})));
await doit('legitime : Nouveau accepte l amitie',
  ()=>assertSucceeds(updateDoc(doc(nv,'amis',AMI),{state:'ok',at:serverTimestamp()})));

/* Ce que l'amitie donne, et rien de plus : un fil qui naît deja ouvert. */
await doit('legitime : entre amis, la conversation naît ouverte',
  ()=>assertSucceeds(setDoc(doc(a,'conversations','alice_nouveau1'),
      nouvelle(ALICE,NOUVEAU,{state:'open'}))));
await doit('bloque : sans amitie, ouvrir une conversation d emblee',
  ()=>assertFails(setDoc(doc(m,'conversations','admin1_mallory'),
      nouvelle(MALLORY,ADMIN,{state:'open'}))));

await doit('legitime : Nouveau retire Alice de ses amis',
  ()=>assertSucceeds(deleteDoc(doc(nv,'amis',AMI))));

/* Le refus, et l'impossibilite de le contourner en redemandant. */
await doit('legitime : Nouveau demande Alice en ami',
  ()=>assertSucceeds(setDoc(doc(nv,'amis',AMI),demande(NOUVEAU,ALICE))));
await doit('legitime : Nouveau annule sa demande avant reponse',
  ()=>assertSucceeds(deleteDoc(doc(nv,'amis',AMI))));
await doit('legitime : Nouveau redemande',
  ()=>assertSucceeds(setDoc(doc(nv,'amis',AMI),demande(NOUVEAU,ALICE))));
await doit('legitime : Alice refuse',
  ()=>assertSucceeds(updateDoc(doc(a,'amis',AMI),{state:'declined',at:serverTimestamp()})));
await doit('bloque : le demandeur transforme le refus en amitie',
  ()=>assertFails(updateDoc(doc(nv,'amis',AMI),{state:'ok',at:serverTimestamp()})));
await doit('bloque : remettre un lien refuse en demande',
  ()=>assertFails(updateDoc(doc(nv,'amis',AMI),{state:'request',at:serverTimestamp()})));
await doit('legitime : Alice revient seule sur son refus',
  ()=>assertSucceeds(updateDoc(doc(a,'amis',AMI),{state:'ok',at:serverTimestamp()})));
await doit('legitime : Alice retire Nouveau a son tour',
  ()=>assertSucceeds(deleteDoc(doc(a,'amis',AMI))));

/* Les garde-fous de forme : un identifiant qui ment, une date antidatee, un
   lien avec soi-meme, et le blocage. */
await doit('bloque : un identifiant qui ne correspond pas aux membres',
  ()=>assertFails(setDoc(doc(a,'amis','zoe_zorro'),demande(ALICE,NOUVEAU))));
await doit('bloque : antidater la demande d amitie',
  ()=>assertFails(setDoc(doc(a,'amis',AMI),
      demande(ALICE,NOUVEAU,{createdAt:Timestamp.fromMillis(Date.now()-86400000)}))));
await doit('bloque : se demander soi-meme en ami',
  ()=>assertFails(setDoc(doc(a,'amis',ALICE+'_'+ALICE),demande(ALICE,ALICE))));
await doit('bloque : un lien d amitie entre deux autres personnes',
  ()=>assertFails(setDoc(doc(a,'amis',ADMIN+'_'+MALLORY),
      {members:[ADMIN,MALLORY],requestBy:ADMIN,state:'request',
       createdAt:serverTimestamp(),at:serverTimestamp()})));
await doit('legitime : Alice bloque Mallory',
  ()=>assertSucceeds(setDoc(doc(a,'blocks',ALICE),{list:[MALLORY],at:serverTimestamp()})));
await doit('bloque : Mallory demande en ami quelqu un qui l a bloquee',
  ()=>assertFails(setDoc(doc(m,'amis',ALICE+'_'+MALLORY),demande(MALLORY,ALICE))));
await doit('legitime : Alice debloque Mallory',
  ()=>assertSucceeds(setDoc(doc(a,'blocks',ALICE),{list:[],at:serverTimestamp()})));

/* « Ses derniers gestes » sur le profil public : cinq au plus, type ferme,
   libelles courts, et jamais de coordonnees. */
const geste=(i)=>({t:'confirm',d:'Ramune '+i,s:'Night Ixelles',j:'2026-09-0'+(i%9+1)});
await doit('legitime : cinq derniers gestes sur le profil',
  ()=>assertSucceeds(setDoc(doc(a,'users',ALICE),{recent:[0,1,2,3,4].map(geste)},{merge:true})));
await doit('bloque : six derniers gestes',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{recent:[0,1,2,3,4,5].map(geste)},{merge:true})));
await doit('bloque : un geste d un type invente',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),
      {recent:[{t:'insulte',d:'x',s:'y',j:'2026-09-01'}]},{merge:true})));
await doit('bloque : un geste avec des coordonnees',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),
      {recent:[{t:'scan',d:'x',s:'y',j:'2026-09-01',lat:50.8}]},{merge:true})));
await doit('bloque : un nom de boisson de 41 caracteres dans un geste',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),
      {recent:[{t:'scan',d:'x'.repeat(41),s:'y',j:'2026-09-01'}]},{merge:true})));
await doit('bloque : un geste piege cache en cinquieme position',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),
      {recent:[geste(0),geste(1),geste(2),geste(3),{t:'scan',d:'x',s:'y',j:'2026-09-01',lat:1}]},{merge:true})));
await doit('bloque : recent qui n est pas une liste',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{recent:'x'},{merge:true})));
/* LE JOURNAL DES ALERTES. Il ne vaut que s'il est incontestable : personne
   d'autre que les Cloud Functions ne doit pouvoir y ecrire, et personne
   d'autre que l'administrateur ne doit pouvoir le lire. */
await env.withSecurityRulesDisabled(async (c)=>{
  await setDoc(doc(c.firestore(),'alertesAdmin','a1'),
    {titre:'Nouvel utilisateur',corps:'Explorateur',at:new Date(),
     pousseesEnvoyees:0,jetonsTrouves:0,courrielEnvoye:true});
});
await doit('legitime : l admin lit le journal des alertes',
  ()=>assertSucceeds(getDoc(doc(ad,'alertesAdmin','a1'))));
await doit('bloque : lire le journal des alertes sans etre admin',
  ()=>assertFails(getDoc(doc(m,'alertesAdmin','a1'))));
await doit('bloque : ecrire une fausse alerte',
  ()=>assertFails(setDoc(doc(m,'alertesAdmin','faux'),{titre:'Don de 500 euros',corps:'x'})));
await doit('bloque : l admin lui-meme ne peut pas ecrire dans le journal',
  ()=>assertFails(setDoc(doc(ad,'alertesAdmin','a2'),{titre:'x',corps:'y'})));

/* JOURNAL DES POINTS OFFERTS. Meme regime que les sanctions : l'administrateur
   le lit — un don doit toujours pouvoir repondre a « pourquoi cette personne
   a-t-elle ces points ? » — et personne ne l'ecrit depuis un navigateur, pas
   meme lui. Un journal qu'on peut reecrire ne prouve rien. */
await env.withSecurityRulesDisabled(async (c)=>{
  await setDoc(doc(c.firestore(),'pointsDons','d1'),
    {par:'admin',pour:ALICE,pseudo:'Alice',montant:6,motif:'signalement perdu',at:new Date()});
});
/* LA VITRINE D'UN COMMERCE. Le gerant montre son rayon en photo ; personne
   d'autre ne doit pouvoir accrocher une image sur la fiche d'un magasin. Le
   plafond de douze vit dans le NOM du document (p1..p12) : le langage des
   regles ne sait pas compter les documents d'une collection, mais il sait
   lire un identifiant — treize photos sont donc impossibles, pas seulement
   decouragees. */
const IMG = 'data:image/jpeg;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
/* A ce stade du banc, Alice tient bien s1 avec le pass complet (ligne 527) :
   c'est donc elle, la gerante, et sa photo doit passer. Le visiteur, ici,
   c'est Mallory. */
await doit('legitime : la gerante accroche une photo sur SON magasin',
  ()=>assertSucceeds(setDoc(doc(a,'stores','s1','photos','p1'),{data:IMG,par:ALICE})));
await doit('legitime : elle corrige le prix sans supprimer la photo',
  ()=>assertSucceeds(setDoc(doc(a,'stores','s1','photos','p1'),{data:IMG,par:ALICE,prix:'2,49 EUR'})));
await doit('bloque : un visiteur accroche une photo sur le magasin d un autre',
  ()=>assertFails(setDoc(doc(m,'stores','s1','photos','p2'),{data:IMG,par:MALLORY})));
await doit('bloque : la gerante d un magasin en decore un autre',
  ()=>assertFails(setDoc(doc(a,'stores','s2','photos','p1'),{data:IMG,par:ALICE})));
await doit('bloque : un anonyme accroche une photo',
  ()=>assertFails(setDoc(doc(anon,'stores','s1','photos','p1'),{data:IMG,par:'anon'})));
await doit('bloque : une photo signee du nom de quelqu un d autre',
  ()=>assertFails(setDoc(doc(a,'stores','s1','photos','p3'),{data:IMG,par:MALLORY})));
await doit('bloque : une treizieme photo (le plafond vit dans le nom)',
  ()=>assertFails(setDoc(doc(a,'stores','s1','photos','p13'),{data:IMG,par:ALICE})));
await doit('bloque : un nom de document invente',
  ()=>assertFails(setDoc(doc(a,'stores','s1','photos','banniere'),{data:IMG,par:ALICE})));
await doit('bloque : autre chose qu une image en base64',
  ()=>assertFails(setDoc(doc(a,'stores','s1','photos','p1'),{data:'https://exemple.test/x.jpg',par:ALICE})));
await doit('bloque : un champ non prevu se glisse dans la photo',
  ()=>assertFails(setDoc(doc(a,'stores','s1','photos','p1'),{data:IMG,par:ALICE,certified:true})));
await doit('legitime : tout le monde peut REGARDER la vitrine',
  ()=>assertSucceeds(getDoc(doc(a,'stores','s1','photos','p1'))));

await doit('legitime : l admin lit le journal des points offerts',
  ()=>assertSucceeds(getDoc(doc(ad,'pointsDons','d1'))));
await doit('bloque : lire le journal des points offerts sans etre admin',
  ()=>assertFails(getDoc(doc(m,'pointsDons','d1'))));
await doit('bloque : fabriquer un don de points',
  ()=>assertFails(setDoc(doc(a,'pointsDons','d2'),{pour:ALICE,montant:9999})));
await doit('bloque : l admin lui-meme ne peut pas ecrire un don',
  ()=>assertFails(setDoc(doc(ad,'pointsDons','d3'),{pour:ALICE,montant:9999})));
await doit('bloque : effacer une alerte pour cacher un echec',
  ()=>assertFails(deleteDoc(doc(ad,'alertesAdmin','a1'))));

/* ── La couleur du verre : une recompense de niveau, pas un champ libre ────
   Sans regle, `verre` serait accepte avec n'importe quelle valeur (users/ n'a
   pas de liste blanche) : chacun s'offrirait l'Or de Legende. Les seuils sont
   ceux de LEVELS dans index.html. Identites dediees, semees avec leurs points. */
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'users','v0'),{pseudo:'Vzero',points:0});
  await setDoc(doc(db,'users','v150'),{pseudo:'Vcent',points:150});
  await setDoc(doc(db,'users','v2500'),{pseudo:'Vleg',points:2500});
  await setDoc(doc(db,'users','vsans'),{pseudo:'Vsans'});           // profil neuf : pas de champ points
});
const v0=env.authenticatedContext('v0').firestore();
const v150=env.authenticatedContext('v150').firestore();
const v2500=env.authenticatedContext('v2500').firestore();
const vsans=env.authenticatedContext('vsans').firestore();
await doit('verre : l or est ouvert a tout le monde',
  ()=>assertSucceeds(setDoc(doc(v0,'users','v0'),{verre:'or'},{merge:true})));
await doit('verre : le citron (niveau 1) aussi',
  ()=>assertSucceeds(setDoc(doc(v0,'users','v0'),{verre:'citron'},{merge:true})));
await doit('bloque : l orange avant 50 points',
  ()=>assertFails(setDoc(doc(v0,'users','v0'),{verre:'orange'},{merge:true})));
await doit('verre : la peche a 150 points',
  ()=>assertSucceeds(setDoc(doc(v150,'users','v150'),{verre:'peche'},{merge:true})));
await doit('bloque : la menthe a 150 points',
  ()=>assertFails(setDoc(doc(v150,'users','v150'),{verre:'menthe'},{merge:true})));
await doit('verre : l Or de Legende a 2500 points',
  ()=>assertSucceeds(setDoc(doc(v2500,'users','v2500'),{verre:'legende'},{merge:true})));
await doit('bloque : une teinte inconnue, meme pour une Legende',
  ()=>assertFails(setDoc(doc(v2500,'users','v2500'),{verre:'arc-en-ciel'},{merge:true})));
await doit('bloque : une teinte qui n est pas un texte',
  ()=>assertFails(setDoc(doc(v2500,'users','v2500'),{verre:7},{merge:true})));
await doit('verre : un profil sans champ points n a que l or et le citron',
  async ()=>{ await assertSucceeds(setDoc(doc(vsans,'users','vsans'),{verre:'citron'},{merge:true}));
              await assertFails(setDoc(doc(vsans,'users','vsans'),{verre:'orange'},{merge:true})); });
await doit('verre : le reste du profil s ecrit sans toucher la teinte',
  ()=>assertSucceeds(setDoc(doc(v0,'users','v0'),{streak:4},{merge:true})));
await doit('bloque : naitre directement en Or de Legende',
  ()=>assertFails(setDoc(doc(nv,'users','verre-neuf'),{pseudo:'Neo',verre:'legende'})));

/* ── La revendication d'un magasin porte ses preuves ─────────────────────────
   Un paiement ne prouve pas qui tient la boutique ; le numero d'entreprise, le
   telephone du magasin et la photo du code du jour, si. La regle verifie la
   FORME de chaque preuve (dont la cle mod 97 du numero d'entreprise) et refuse
   tout champ inconnu. 0477472701 a une cle juste ; 0123456789 non. */
const PREUVE='data:image/jpeg;base64,'+'A'.repeat(400);
const PREUVE_TROP='data:image/jpeg;base64,'+'A'.repeat(220001);
const demandeRev=(extra)=>Object.assign({storeId:'s1',storeName:'Night Ixelles',by:ALICE,byPseudo:'Alice',
  contact:'Alice 0470 00 00 00',role:'gerante',note:'',status:'pending',createdAt:serverTimestamp(),
  bce:'0477472701',telephone:'02 123 45 67',preuve:PREUVE,code:'123456',codeJour:'2026-11-01'},extra||{});
await doit('bloque : un numero d entreprise a la cle fausse',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),demandeRev({bce:'0123456789'}))));
await doit('bloque : un numero d entreprise qui n a pas dix chiffres',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),demandeRev({bce:'477472701'}))));
await doit('bloque : une photo de preuve trop lourde',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),demandeRev({preuve:PREUVE_TROP}))));
await doit('bloque : une « photo » qui n est pas une image',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),demandeRev({preuve:'data:text/html;base64,PHNjcmlwdD4='}))));
await doit('bloque : un code qui n a pas six chiffres',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),demandeRev({code:'12345'}))));
/* Sur d autres magasins que s1 : une demande deposee ici deviendrait une mise
   a jour pour l epreuve suivante, qui doit rester une creation. */
await doit('bloque : une « langue » qui n en est pas une',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s2'),demandeRev({storeId:'s2',langue:'<script>'}))));
await doit('revendication : la langue du demandeur voyage avec la demande',
  ()=>assertSucceeds(setDoc(doc(a,'shopClaims','s2'),demandeRev({storeId:'s2',langue:'tr'}))));
await doit('bloque : un champ inconnu glisse dans la demande',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),demandeRev({certified:true}))));
await doit('revendication : Alice depose avec ses trois preuves',
  ()=>assertSucceeds(setDoc(doc(a,'shopClaims','s1'),demandeRev())));
await doit('bloque : Mallory ne lit pas la demande d Alice (ni sa photo)',
  ()=>assertFails(getDoc(doc(m,'shopClaims','s1'))));
await doit('revendication : l admin lit la demande et ses preuves',
  ()=>assertSucceeds(getDoc(doc(ad,'shopClaims','s1'))));
await doit('bloque : le demandeur ne se certifie pas lui-meme',
  ()=>assertFails(setDoc(doc(a,'shopClaims','s1'),{status:'approved'},{merge:true})));

/* LA FICHE DU GERANT CERTIFIE. Le gerant d'un magasin qu'il n'a PAS cree
   (import OpenStreetMap, ajout d'un client) doit pouvoir corriger son nom et
   renseigner telephone, site et description — et personne d'autre que lui ou
   l'administrateur ne touche a ces trois champs-la. Le pin, lui, ne bouge pas
   par ce chemin. Mallory tient s3, cree par quelqu'un d'autre. */
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'stores','s3'),{name:'Nigth Shop (faute)',brand:'',lat:50.83,lng:4.37,addedBy:'quelquun',
      drinks:[1],drinksVerified:[],confirmations:{},seenAt:{}});
  await setDoc(doc(db,'merchants',MALLORY),{stores:['s2','s3'],pass:'complet',passOrigine:'lancement'});
});
await doit('gerant : il renomme un magasin qu il n a pas cree',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s3'),{name:'Night Shop Flagey'})));
await doit('gerant : il renseigne telephone, site et description',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s3'),
      {phone:'02 640 12 34',website:'https://nightshopflagey.be',description:'Ouvert tous les soirs jusqu a 3 h.'})));
await doit('gerant : il corrige l adresse',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s3'),{address:'Place Flagey 12, 1050 Ixelles'})));
await doit('gerant : l admin renseigne un telephone sur n importe quel magasin',
  ()=>assertSucceeds(updateDoc(doc(ad,'stores','s1'),{phone:'02 000 00 00'})));
await doit('bloque : un visiteur ecrit le telephone d un magasin',
  ()=>assertFails(updateDoc(doc(a,'stores','s3'),{phone:'0470 00 00 00'})));
await doit('bloque : un visiteur ecrit une description sur la fiche d un autre',
  ()=>assertFails(updateDoc(doc(a,'stores','s3'),{description:'Arnaque, n y allez pas'})));
await doit('bloque : le gerant renomme un magasin qui n est pas a lui',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{name:'Mon magasin'})));
await doit('bloque : le gerant deplace le pin de son magasin',
  ()=>assertFails(updateDoc(doc(m,'stores','s3'),{lat:50.9,lng:4.4})));
await doit('bloque : une description de 300 caracteres, meme par le gerant',
  ()=>assertFails(updateDoc(doc(m,'stores','s3'),{description:'x'.repeat(300)})));
await doit('bloque : un nom vide, meme par le gerant',
  ()=>assertFails(updateDoc(doc(m,'stores','s3'),{name:''})));
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'stores','s3'),{certified:true},{merge:true});
});
await doit('gerant : il ecrit les horaires de son magasin certifie',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s3'),{hours:'Mo-Su 17:00-03:00'})));
await doit('bloque : un passant reecrit les horaires d un magasin certifie',
  ()=>assertFails(updateDoc(doc(a,'stores','s3'),{hours:'Mo-Fr 09:00-18:00'})));
await doit('legitime : les horaires d un magasin NON certifie restent collaboratifs',
  ()=>assertSucceeds(updateDoc(doc(a,'stores','s1'),{hours:'Mo-Sa 08:00-20:00'})));
await doit('gerant : une confirmation de boisson passe toujours sur une fiche aux coordonnees longues',
  ()=>assertSucceeds(updateDoc(doc(a,'stores','s3'),{drinks:arrayUnion(9),'confirmations.9':increment(1)})));

/* ── Journal des plantages (erreursClient) ──────────────────────────────────
   L'app y depose une ligne par erreur : type, message et pile tronques,
   version, ecran, navigateur. Tout le monde peut en AJOUTER une (c'est ce qui
   fait que le fondateur sait enfin quel plantage, sur quel ecran, avec quelle
   version), personne ne la relit sauf l'administrateur, personne ne la
   modifie. Le client borne deja les tailles ; une ligne plus longue vient
   d'une main, pas de l'app. */
const ERR_OK={k:'error',m:'TypeError: x is undefined',p:'index.html:36129\nindex.html:35760',
  v:'1.6.0 build abc1234',e:'s-search',n:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
  natif:false,t:serverTimestamp()};
await doit('legitime : l app depose une ligne de plantage',
  ()=>assertSucceeds(addDoc(collection(a,'erreursClient'),ERR_OK)));
await doit('legitime : une promesse rejetee sans pile passe aussi',
  ()=>assertSucceeds(addDoc(collection(a,'erreursClient'),{...ERR_OK,k:'rejection',p:''})));
await doit('bloque : sans compte, pas de ligne de plantage',
  ()=>assertFails(addDoc(collection(anon,'erreursClient'),ERR_OK)));
await doit('bloque : une ligne de plantage qui porte un uid',
  ()=>assertFails(addDoc(collection(a,'erreursClient'),{...ERR_OK,uid:ALICE})));
await doit('bloque : un type de plantage inconnu',
  ()=>assertFails(addDoc(collection(a,'erreursClient'),{...ERR_OK,k:'spam'})));
await doit('bloque : un message de plantage de 301 caracteres',
  ()=>assertFails(addDoc(collection(a,'erreursClient'),{...ERR_OK,m:'x'.repeat(301)})));
await doit('bloque : une pile de 801 caracteres',
  ()=>assertFails(addDoc(collection(a,'erreursClient'),{...ERR_OK,p:'x'.repeat(801)})));
await doit('bloque : une date de plantage posee par le client',
  ()=>assertFails(addDoc(collection(a,'erreursClient'),{...ERR_OK,t:Timestamp.fromMillis(0)})));
await doit('bloque : le drapeau natif qui n est pas un booleen',
  ()=>assertFails(addDoc(collection(a,'erreursClient'),{...ERR_OK,natif:'oui'})));
await env.withSecurityRulesDisabled(async (c)=>{
  const db=c.firestore();
  await setDoc(doc(db,'erreursClient','e1'),{...ERR_OK,t:Timestamp.fromMillis(1)});
});
await doit('bloque : Alice relit le journal des plantages',
  ()=>assertFails(getDocs(collection(a,'erreursClient'))));
await doit('admin : l administrateur relit le journal des plantages',
  ()=>assertSucceeds(getDocs(collection(ad,'erreursClient'))));
await doit('bloque : Alice retouche une ligne de plantage',
  ()=>assertFails(updateDoc(doc(a,'erreursClient','e1'),{m:'rien a voir'})));
await doit('bloque : l administrateur non plus ne retouche pas une ligne de plantage',
  ()=>assertFails(updateDoc(doc(ad,'erreursClient','e1'),{m:'rien a voir'})));
await doit('bloque : Alice efface une ligne de plantage',
  ()=>assertFails(deleteDoc(doc(a,'erreursClient','e1'))));
await doit('admin : l administrateur efface une ligne de plantage',
  ()=>assertSucceeds(deleteDoc(doc(ad,'erreursClient','e1'))));

/* ══ meta/declarations : LES ANNONCES DE MARQUE ══════════════════════════
   Une annonce de marque fait dire a l'application « Annonce par Pales » sur
   des centaines de magasins. Tout tient donc a UNE ligne de regle, et ces
   trois epreuves disent laquelle :

   1. la table se lit sans compte. Si cette ligne bougeait, le fourre-tout de
      fin de fichier renverrait permission-denied — et le chargeur avale son
      erreur dans un console.warn. Personne ne verrait plus aucune annonce, et
      RIEN ne le dirait. Cette epreuve rend ce silence impossible.
   2. Mallory ne peut pas ecrire. C'est l'epreuve centrale de toute la
      fonctionnalite : sans elle, n'importe qui pourrait faire dire a
      l'application qu'une marque distribue sa boisson dans un quartier.
   3. l'administrateur peut ecrire. L'inverse du precedent : une regle durcie
      par erreur ferait echouer l'ecriture en silence (elle est dans un
      try/catch), et le fondateur croirait avoir publie une collab qui n'existe
      pas. ───────────────────────────────────────────────────────────────── */
await doit('legitime : meta/declarations se lit sans compte',
  ()=>assertSucceeds(getDoc(doc(anon,'meta','declarations'))));
await doit('bloque : Mallory ne peut pas ecrire une annonce de marque',
  ()=>assertFails(setDoc(doc(m,'meta','declarations'),
    {'faux-1':{marque:'Faux',boissons:[1],lat:50.8,lng:4.3,rayonKm:8,actif:true}},{merge:true})));
await doit('admin : l administrateur publie une annonce de marque',
  ()=>assertSucceeds(setDoc(doc(ad,"meta","declarations"),
    {'pales-1':{marque:'Pales',boissons:[1],lat:50.8466,lng:4.3528,rayonKm:8,
      sansEnseignes:true,du:1,au:2,contrat:'essai',actif:true}},{merge:true})));
await doit('admin : arreter une annonce ne la supprime pas',
  ()=>assertSucceeds(setDoc(doc(ad,"meta","declarations"),
    {'pales-1':{actif:false,arreteLe:3}},{merge:true})));
await doit('bloque : un passant ne peut pas arreter une annonce',
  ()=>assertFails(setDoc(doc(m,'meta','declarations'),
    {'pales-1':{actif:false}},{merge:true})));

/* ══ pointsChasse : UNE COLONNE DE SCORE EST UNE COLONNE A PROTEGER ══════
   Les cinq points d'une confirmation de code-barres tombaient dans un champ
   « pts » que personne ne lit. La colonne s'appelle desormais pointsChasse et
   elle entre dans la somme de recalculerScore — donc dans le score affiche,
   donc dans le classement. Si le client pouvait l'ecrire, il suffirait
   d'ouvrir la console du navigateur pour s'offrir le premier rang. */
await doit('bloque : Alice ne peut pas s offrir des pointsChasse',
  ()=>assertFails(updateDoc(doc(a,'users',ALICE),{pointsChasse:9999})));
await doit('bloque : Mallory ne peut pas offrir des pointsChasse a Alice',
  ()=>assertFails(updateDoc(doc(m,'users',ALICE),{pointsChasse:9999})));
await doit('bloque : Alice ne peut pas recreer son profil avec des pointsChasse',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{pseudo:'Alice',pointsChasse:9999})));
/* L'ancienne colonne morte entre dans le score pour rendre les points gagnes :
   elle doit donc etre fermee, sinon on vient d'ouvrir une porte sur le
   classement en voulant reparer une injustice. */
await doit('bloque : Alice ne peut pas s offrir des pts (l ancienne colonne)',
  ()=>assertFails(updateDoc(doc(a,'users',ALICE),{pts:9999})));
await doit('bloque : Alice ne peut pas recreer son profil avec des pts',
  ()=>assertFails(setDoc(doc(a,'users',ALICE),{pseudo:'Alice',pts:9999})));

/* ══ LE RAYON NE SE VIDE PAS DEPUIS UN TELEPHONE ═════════════════════════
   La purge « Lidl / Aldi / Match » n'etait gardee que par l'interface : la
   fonction, appelable depuis la console, reecrivait drinks sans les boissons
   non confirmees. Un compte ordinaire peut ajouter, jamais retirer. */
await doit('legitime : ajouter une boisson au rayon (arrayUnion)',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','s1'),{drinks:arrayUnion(77)})));
await doit('bloque : Mallory retire une boisson du rayon (arrayRemove)',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{drinks:arrayRemove(2)})));
await doit('bloque : Mallory vide le rayon (drinks:[])',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{drinks:[]})));
await doit('bloque : Mallory reecrit le rayon en le reduisant (comme la purge)',
  ()=>assertFails(updateDoc(doc(m,'stores','s1'),{drinks:[1]})));
await doit('legitime : l administrateur peut purger',
  ()=>assertSucceeds(updateDoc(doc(env.authenticatedContext(ADMIN).firestore(),'stores','s1'),{drinks:[1,2]})));
/* Un magasin cree par l'import d'exploration n'a PAS de champ drinks
   (fbImportStores n'ecrit pas une liste vide). Lire un champ absent est une
   erreur en regles Firestore, donc un refus : le premier signalement sur
   chacun de ces magasins etait rejete. */
await env.withSecurityRulesDisabled(async (c)=>{
  await setDoc(doc(c.firestore(),'stores','o111'),{name:'Epicerie importee',brand:'',lat:50.83,lng:4.36,
      geohash:'u151',osmImport:true});
});
await doit('legitime : premier signalement sur un magasin sans champ drinks',
  ()=>assertSucceeds(updateDoc(doc(m,'stores','o111'),{drinks:arrayUnion(42)})));
await doit('legitime : la boisson y est bien',
  async()=>{ const d=await getDoc(doc(ad,'stores','o111')); if(!(d.data().drinks||[]).includes(42))throw new Error('absente'); });
await doit('bloque : sur ce magasin aussi, on ne retire pas',
  ()=>assertFails(updateDoc(doc(m,'stores','o111'),{drinks:arrayRemove(42)})));

/* ── IDENTITE : nom libre, @identifiant unique, comptes durables (30/12/2026) ── */
{
  const fan=env.authenticatedContext('fan',{firebase:{sign_in_provider:'anonymous',identities:{}}}).firestore();
  const lie=env.authenticatedContext('lie',{email:'lie@essai.test',firebase:{sign_in_provider:'anonymous',identities:{email:['lie@essai.test']}}}).firestore();
  const u1=env.authenticatedContext('u1').firestore(), u2=env.authenticatedContext('u2').firestore();
  const prendre=(db,uid,h,plus={})=>{ const b=writeBatch(db); b.set(doc(db,'identifiants',h),{uid,at:serverTimestamp()});
    b.set(doc(db,'users',uid),{pseudo:'Nom '+uid,identifiant:h,identifiantLe:serverTimestamp(),...plus},{merge:true}); return b.commit(); };
  await doit('legitime : prendre un identifiant libre', ()=>assertSucceeds(prendre(u1,'u1','papa_test')));
  await doit('bloque : prendre celui d un autre', ()=>assertFails(prendre(u2,'u2','papa_test')));
  await doit('bloque : l afficher sans le posseder', ()=>assertFails(setDoc(doc(u2,'users','u2'),{pseudo:'X',identifiant:'papa_test',identifiantLe:serverTimestamp()})));
  await doit('bloque : en reserver un sans le porter', ()=>assertFails(setDoc(doc(u2,'identifiants','reserve1'),{uid:'u2',at:serverTimestamp()})));
  await doit('bloque : en creer un au nom d un autre', ()=>assertFails(setDoc(doc(u2,'identifiants','autre1'),{uid:'u1',at:serverTimestamp()})));
  for(const h of ['Papa','ab','1papa','a-b','a'.repeat(21)]) await doit('bloque : forme invalide '+h.slice(0,8), ()=>assertFails(prendre(u2,'u2',h)));
  for(const h of ['magofeed','magofeed_admin','mag0f33d','admin','support_fr','magonyos']) await doit('bloque : identifiant officiel '+h, ()=>assertFails(prendre(u2,'u2',h)));
  await doit('legitime : l administrateur prend magofeed', ()=>assertSucceeds(prendre(ad,ADMIN,'magofeed',{pseudo:'Magofeed Admin'})));
  await doit('bloque : en changer avant trente jours', ()=>assertFails(prendre(u1,'u1','papa_deux')));
  await env.withSecurityRulesDisabled(c=>updateDoc(doc(c.firestore(),'users','u1'),{identifiantLe:Timestamp.fromMillis(Date.now()-31*864e5)}));
  await doit('legitime : en changer apres trente jours', ()=>assertSucceeds(prendre(u1,'u1','papa_deux')));
  await doit('bloque : reprendre l ancien identifiant de quelqu un', ()=>assertFails(prendre(u2,'u2','papa_test')));
  await doit('bloque : effacer son identifiant en gardant son profil', ()=>assertFails(deleteDoc(doc(u1,'identifiants','papa_deux'))));
  await doit('legitime : lire a qui est un identifiant', ()=>assertSucceeds(getDoc(doc(anon,'identifiants','papa_deux'))));
  await doit('bloque : aspirer l annuaire', ()=>assertFails(getDocs(collection(u2,'identifiants'))));
  for(const n of ['Magofeed Admin','magofeed','M@go feed','Admin','Support Magofeed','Magonyos']) await doit('bloque : nom officiel '+n, ()=>assertFails(setDoc(doc(u2,'users','u2'),{pseudo:n})));
  for(const n of ['Papa','Administre','Supporter du Nord','Zoé 🍹']) await doit('legitime : nom libre '+n, ()=>assertSucceeds(setDoc(doc(u2,'users','u2'),{pseudo:n},{merge:true})));
  await env.withSecurityRulesDisabled(c=>setDoc(doc(c.firestore(),'users','vieux'),{pseudo:'Magofeed Admin',confirms:1}));
  const v=env.authenticatedContext('vieux').firestore();
  await doit('legitime : un ancien profil au nom devenu reserve ecrit toujours', ()=>assertSucceeds(setDoc(doc(v,'users','vieux'),{pseudo:'Magofeed Admin',confirms:2},{merge:true})));
  await doit('bloque : se declarer compte officiel', ()=>assertFails(setDoc(doc(u2,'users','u2'),{officiel:true},{merge:true})));
  await doit('legitime : un anonyme garde un profil', ()=>assertSucceeds(setDoc(doc(fan,'users','fan'),{pseudo:'Invite'})));
  await doit('bloque : un anonyme prend un identifiant', ()=>assertFails(prendre(fan,'fan','fantome')));
  const dem=(x,y)=>({members:[x,y].sort(),requestBy:x,state:'request',createdAt:serverTimestamp(),at:serverTimestamp()}), pid=(x,y)=>[x,y].sort().join('_');
  await doit('bloque : un anonyme demande un ami', ()=>assertFails(setDoc(doc(fan,'amis',pid('fan','u1')),dem('fan','u1'))));
  await doit('legitime : un compte lie apres coup demande un ami', ()=>assertSucceeds(setDoc(doc(lie,'amis',pid('lie','u1')),dem('lie','u1'))));
  await doit('legitime : et prend un identifiant', ()=>assertSucceeds(prendre(lie,'lie','lie_ok')));
  const conv=(x,y)=>({members:[x,y].sort(),createdBy:x,createdAt:serverTimestamp(),state:'request',requestBy:x,reqCount:0,lastAt:serverTimestamp(),unread:{[x]:0,[y]:0}});
  await doit('bloque : un anonyme ouvre une conversation', ()=>assertFails(setDoc(doc(fan,'conversations',pid('fan','u1')),conv('fan','u1'))));
  await doit('legitime : supprimer son compte libere l identifiant', async()=>{ await assertSucceeds(deleteDoc(doc(lie,'users','lie'))); await assertSucceeds(deleteDoc(doc(lie,'identifiants','lie_ok'))); });
}

R.forEach(r=>console.log(r[0],'|',r[1]));
console.log('\n'+(R.length-ko)+'/'+R.length+' conformes');
await env.cleanup();
process.exit(ko?1:0);
