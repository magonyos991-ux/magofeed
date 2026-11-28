/* ============================================================================
   UN JETON PUSH PAR APPAREIL — l'ecriture reelle, contre les vraies regles
   ----------------------------------------------------------------------------
   POURQUOI CE FICHIER EXISTE. pushTokens/{uid} ne portait qu'un champ
   « token », et l'app le reecrivait a chaque ouverture ou la permission etait
   deja accordee. Le dernier appareil ouvert ecrasait donc le jeton de tous les
   autres, et rien nulle part ne disait a quel appareil ce jeton appartenait :
   ouvrir Magofeed sur son ordinateur suffisait a faire taire son telephone
   pour de bon. Google acceptait l'envoi, le journal ecrivait « notification
   envoyee », et l'ecran concluait que le blocage venait des reglages du
   telephone. Des semaines perdues sur une phrase fausse.

   CE QUE CE SCENARIO EPROUVE, ET QU'AUCUN ESSAI EN MEMOIRE NE PEUT EPROUVER :
   Firestore accepte-t-il vraiment ce que le client ecrit maintenant ? La
   charge porte un « serverTimestamp() » IMBRIQUE dans une carte, pose avec
   « merge: true ». Si Firestore le refusait, fbEnablePush leverait et
   l'activation des notifications casserait pour les 169 comptes — un essai en
   memoire ne l'aurait jamais vu. Tout ici passe par les VRAIES regles du
   depot, sur un emulateur jetable.

   CE FICHIER RECOPIAIT LE CODE DE L'APP, ET C'ETAIT UNE TAUTOLOGIE. Premiere
   version : _chargeAppareil et jetonsDuDoc etaient recopies ici a la main.
   Preuve faite par la relecture adverse du 28/11 : en cassant les DEUX
   originaux en meme temps — jetonsDuDoc qui ignore la carte, _chargeAppareil
   qui ne pose plus rien — ce scenario affichait toujours 17/17, « LE JETON DE
   L'IPHONE A SURVECU » compris. Les copies se parlaient entre elles.
   Maintenant : jetonsDuDoc est CHARGE depuis functions-a-deployer/outils-admin.js,
   et _chargeAppareil est EXTRAIT du index.html livre puis execute. Plus de
   copie, donc plus de divergence possible.

   node lancer-scenario.mjs scenarios/jeton-par-appareil.mjs
   ========================================================================== */
import { banc, doit, doitEchouer, note, bilan } from "../banc.mjs";
import {
  doc, setDoc, getDoc, updateDoc, deleteField, serverTimestamp,
} from "firebase/firestore";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const env = await banc("jeton-par-appareil");
const ALICE = "alice", BOB = "bob";
const alice = env.authenticatedContext(ALICE).firestore();
const bob = env.authenticatedContext(BOB).firestore();
const anon = env.unauthenticatedContext().firestore();

/* ══ LE VRAI CODE SERVEUR, CHARGE, PAS RECOPIE ════════════════════════════
   outils-admin.js require firebase-admin, absent de ce dossier d'essai : on
   fournit des doublures et on charge le module tel qu'il sera deploye. Si
   jetonsDuDoc change, c'est cette version-la qui est eprouvee. */
const require_ = createRequire(import.meta.url);
const Module = require_("node:module");
const fauxAdmin = {
  "firebase-admin/app": { getApps: () => [1], initializeApp: () => {} },
  "firebase-admin/firestore": { getFirestore: () => ({ collection: () => ({ doc: () => ({}) }) }), FieldValue: { delete: () => "__EFFACE__", serverTimestamp: () => "__TS__" } },
  "firebase-admin/messaging": { getMessaging: () => ({ send: async () => "ok" }) },
  "firebase-admin/auth": { getAuth: () => ({ getUser: async () => ({ email: "" }) }) }
};
const charge_ = Module._load;
Module._load = function (p, ...r) { return fauxAdmin[p] ? fauxAdmin[p] : charge_.apply(this, [p, ...r]); };
const { jetonsDuDoc } = require_("../../outils-admin.js");
Module._load = charge_;

/* ══ LA VRAIE CONSTRUCTION DE CHARGE, EXTRAITE DE index.html ══════════════
   On ne recopie pas _chargeAppareil : on prend son texte dans le fichier
   livre et on l'execute, avec l'identifiant et le nom d'appareil fournis de
   l'exterieur. Si quelqu'un la vide, ce scenario tombe en rouge — c'est
   exactement ce qu'il ne savait pas faire avant. */
/* Chemin deduit de l'emplacement de ce fichier : ecrit en dur, ce scenario ne
   pouvait tourner que sur une seule machine. */
const HTML = readFileSync(new URL("../../../index.html", import.meta.url), "utf8");
function sourceDe(depart, fin) {
  const d = HTML.indexOf(depart);
  if (d === -1) throw new Error("introuvable dans index.html : " + depart);
  const f = HTML.indexOf(fin, d);
  if (f === -1) throw new Error("fin introuvable apres : " + depart);
  return HTML.slice(d, f + fin.length);
}
const SRC_CHARGE = sourceDe("function _chargeAppareil(jeton) {", "\n}");
let _idCourant = "tel1", _nomCourant = "iPhone \u00b7 Safari";
const _chargeAppareil = new Function("serverTimestamp", "window", SRC_CHARGE + "; return _chargeAppareil;")(
  serverTimestamp,
  { magoIdAppareil: () => _idCourant, magoNomAppareil: () => _nomCourant }
);

/* ══ LE GARDE-FOU DE DIVERGENCE ═══════════════════════════════════════════
   fbEnablePush ne peut pas s'executer ici : elle demande un vrai jeton FCM, un
   service worker, Capacitor. On verifie donc, mot pour mot, que les charges
   ecrites par le fichier livre sont bien celles que ce scenario rejoue. Le
   jour ou l'une bouge sans l'autre, c'est ici que ca casse, pas en production. */
const CHARGES_ATTENDUES = [
  /* chemin web */
  'var _payload = { token: token, updatedAt: serverTimestamp(),\n                     appareil: window.magoNomAppareil(), jetons: _chargeAppareil(token) };',
  /* chemin natif (Capacitor) */
  'var chargeN = { token: jeton, updatedAt: serverTimestamp(), natif: true,\n                      appareil: window.magoNomAppareil(), jetons: _chargeAppareil(jeton) };',
  /* extinction d'un seul appareil : on RETIRE l'entree au lieu de la vider */
  "_vide[window.magoIdAppareil()] = deleteField();",
  "{ token: null, updatedAt: serverTimestamp(), jetons: _vide }, { merge: true });"
];
await doit("les charges rejouees ici sont encore celles du index.html livre", async () => {
  const manquantes = CHARGES_ATTENDUES.filter((c) => !HTML.includes(c));
  if (manquantes.length) {
    throw new Error("index.html n'ecrit plus ceci : " + manquantes.map((c) => c.slice(0, 60)).join(" | ")
      + " — mets ce scenario a jour AVANT de deployer");
  }
});

/* Les trois ecritures, telles que l'app les fait, avec la vraie construction
   de charge au milieu. */
async function fbEnablePush(db, uid, jeton, id, nom, lat, lng) {
  _idCourant = id; _nomCourant = nom;
  const charge = { token: jeton, updatedAt: serverTimestamp(), appareil: nom, jetons: _chargeAppareil(jeton) };
  if (lat != null && lng != null) { charge.lat = lat; charge.lng = lng; }
  return setDoc(doc(db, "pushTokens", uid), charge, { merge: true });
}
async function fbDisablePush(db, uid, id) {
  const vide = {};
  vide[id] = deleteField();
  return setDoc(doc(db, "pushTokens", uid),
    { token: null, updatedAt: serverTimestamp(), jetons: vide }, { merge: true });
}

/* LES JETONS DE CE SCENARIO ONT LA LONGUEUR DES VRAIS. jetonsDuDoc ecarte
   depuis le 28/11 ce qui ne peut pas etre un jeton FCM (moins de 20
   caracteres) : avec « jeton-pc », ce scenario mesurerait le filtre au lieu de
   mesurer la carte. */
const J = (nom) => nom + ":APA91b" + "x".repeat(140);

/* ── ACTE 1 : LA CHARGE PASSE, HORODATAGE IMBRIQUE COMPRIS ────────────────── */
await doit("l'iPhone enregistre son jeton (serverTimestamp imbrique dans une carte)", async () => {
  await fbEnablePush(alice, ALICE, J("iphone"), "tel1", "iPhone · Safari", 50.85, 4.35);
});
let vu = null;
await doit("le document est relisible et l'horodatage imbrique a bien ete resolu", async () => {
  const s = await getDoc(doc(alice, "pushTokens", ALICE));
  vu = s.data() || {};
  if (!vu.jetons || !vu.jetons.tel1) throw new Error("la carte « jetons » est absente : " + JSON.stringify(Object.keys(vu)));
  if (!vu.jetons.tel1.at) throw new Error("l'horodatage imbrique est vide — Firestore a refuse le sentinel dans une carte");
  if (typeof vu.jetons.tel1.at.toMillis !== "function") throw new Error("l'horodatage imbrique n'est pas un Timestamp : " + typeof vu.jetons.tel1.at);
});
await doit("l'appareil porte un nom lisible", async () => {
  if (vu.jetons.tel1.appareil !== "iPhone · Safari") throw new Error(String(vu.jetons.tel1.appareil));
});

/* ── ACTE 2 : LE PC N'ECRASE PLUS LE TELEPHONE ───────────────────────────── */
await doit("Alice ouvre ensuite Magofeed sur son PC", async () => {
  await fbEnablePush(alice, ALICE, J("pc"), "pc1", "Windows · Chrome", 50.85, 4.35);
});
await doit("LE JETON DE L'IPHONE A SURVECU — c'est toute la panne du 28 novembre", async () => {
  const d = (await getDoc(doc(alice, "pushTokens", ALICE))).data() || {};
  const liste = jetonsDuDoc(d);
  const jetons = liste.map((j) => j.token).sort();
  if (jetons.indexOf(J("iphone")) === -1) {
    throw new Error("l'iPhone a disparu de la liste : " + JSON.stringify(jetons) + " — le PC a vole le jeton");
  }
  if (jetons.length !== 2) throw new Error(liste.length + " jeton(s) : " + JSON.stringify(jetons));
  note("Les deux appareils d'Alice, vus par le serveur : " + liste.map((j) => j.appareil + " (" + j.cle + ")").join(", "));
});
await doit("le jeton du PC n'est compte qu'une fois alors qu'il est a deux endroits", async () => {
  /* L'appareil qui vient d'ecrire est a la fois dans « token » et dans sa
     propre entree. Sans la deduplication, il recevrait chaque alerte DEUX
     fois, et la notification doublee serait prise pour un bug d'affichage. */
  const d = (await getDoc(doc(alice, "pushTokens", ALICE))).data() || {};
  const n = jetonsDuDoc(d).filter((j) => j.token === J("pc")).length;
  if (n !== 1) throw new Error(n + " fois");
});
await doit("la position et le rayon de zone sont intacts", async () => {
  const d = (await getDoc(doc(alice, "pushTokens", ALICE))).data() || {};
  if (d.lat !== 50.85 || d.lng !== 4.35) throw new Error("lat=" + d.lat + " lng=" + d.lng);
});

/* ── ACTE 3 : ETEINDRE SUR LE PC NE DOIT PAS TAIRE LE TELEPHONE ──────────── */
await doit("Alice coupe les notifications depuis son PC", async () => {
  await fbDisablePush(alice, ALICE, "pc1", "Windows \u00b7 Chrome");
});
await doit("L'IPHONE RECOIT TOUJOURS, le PC non", async () => {
  const d = (await getDoc(doc(alice, "pushTokens", ALICE))).data() || {};
  const jetons = jetonsDuDoc(d).map((j) => j.token);
  if (jetons.indexOf(J("pc")) !== -1) throw new Error("le PC recoit encore : " + JSON.stringify(jetons));
  if (jetons.indexOf(J("iphone")) === -1) throw new Error("l'iPhone est devenu muet alors qu'on a coupe l'AUTRE appareil : " + JSON.stringify(jetons));
});

/* ── ACTE 4 : LE JETON MORT, ET LUI SEUL ────────────────────────────────────
   Le serveur (Admin SDK) fait update({ "jetons.pc1": FieldValue.delete() }).
   Les regles ne s'appliquent pas a l'Admin SDK, mais la SEMANTIQUE du chemin
   pointe est la meme : c'est elle qu'on eprouve ici. Avant, le serveur
   supprimait le DOCUMENT ENTIER — et avec lui la position, le rayon de zone et
   le choix du secours de la personne. Un telephone remplace rendait ses
   alertes « pres de toi » muettes pour une raison sans aucun rapport. */
await doit("Alice reactive son PC, puis Google declare ce jeton mort", async () => {
  await fbEnablePush(alice, ALICE, J("pc2"), "pc1", "Windows · Chrome", 50.85, 4.35);
  await updateDoc(doc(alice, "pushTokens", ALICE), { "jetons.pc1": deleteField() });
});
await doit("seule l'entree de l'appareil mort a disparu, le document est intact", async () => {
  const s = await getDoc(doc(alice, "pushTokens", ALICE));
  if (!s.exists()) throw new Error("le document entier a disparu");
  const d = s.data() || {};
  if (d.jetons && d.jetons.pc1) throw new Error("l'entree morte est encore la");
  if (d.lat !== 50.85) throw new Error("la position a ete perdue : lat=" + d.lat);
  if (!d.jetons || !d.jetons.tel1 || d.jetons.tel1.token !== J("iphone")) {
    throw new Error("l'iPhone a ete emporte avec le PC : " + JSON.stringify(d.jetons && Object.keys(d.jetons)));
  }
});

/* ── ACTE 5 : LES APPAREILS DE QUELQU'UN NE SONT PAS PUBLICS ─────────────── */
await doitEchouer("Bob lit la liste des appareils d'Alice", async () => {
  await getDoc(doc(bob, "pushTokens", ALICE));
});
await doitEchouer("un visiteur non connecte lit les appareils d'Alice", async () => {
  await getDoc(doc(anon, "pushTokens", ALICE));
});
await doitEchouer("Bob ajoute SON appareil au compte d'Alice pour recevoir ses alertes", async () => {
  await setDoc(doc(bob, "pushTokens", ALICE), { jetons: { bob1: { token: J("bob"), appareil: "chez Bob", at: serverTimestamp() } } }, { merge: true });
});
await doitEchouer("Bob efface l'appareil d'Alice pour la rendre muette", async () => {
  await updateDoc(doc(bob, "pushTokens", ALICE), { "jetons.tel1": deleteField() });
});

/* ── ACTE 6 : LA CARTE EST PLAFONNEE A DOUZE APPAREILS ────────────────────
   CET ACTE DISAIT L'INVERSE JUSQU'AU 28/11 : « trente appareils successifs
   tiennent dans le document », avec une note expliquant que le mur etait la
   limite de 1 Mio de Firestore. C'etait vrai, et c'etait le probleme : l'app
   cree un compte anonyme pour CHAQUE visiteur, donc n'importe qui pouvait
   poser des milliers d'entrees dans son propre document — 4648 mesurees — et
   faire faire au serveur un appel FCM par entree. Les regles plafonnent
   maintenant a douze, et le serveur plafonne aussi a la lecture.
   Le detail du plafond vit dans scenarios/plafond-appareils.mjs. */
await doit("douze appareils tiennent, le treizieme est refuse", async () => {
  const DOU = "douzeappareils";
  const db = env.authenticatedContext(DOU).firestore();
  for (let i = 0; i < 12; i++) {
    await fbEnablePush(db, DOU, J("n" + i), "app" + String(i).padStart(2, "0"), "Appareil \u00b7 Navigateur", 50.85, 4.35);
  }
  const d = (await getDoc(doc(db, "pushTokens", DOU))).data() || {};
  const n = jetonsDuDoc(d).length;
  note("Douze ouvertures sur douze navigateurs : " + n + " appareil(s) lu(s) par le serveur, "
     + "soit environ " + Math.round(JSON.stringify(d).length / 1024) + " ko. Une personne reelle en a deux ou trois.");
  if (n !== 12) throw new Error("le serveur en lit " + n + " au lieu de douze");
  let refuse = false;
  try { await fbEnablePush(db, DOU, J("n99"), "app99", "Un de trop", 50.85, 4.35); }
  catch (e) { refuse = true; }
  if (!refuse) throw new Error("le treizieme appareil est passe : le plafond ne tient pas");
});
/* CE QU'AUCUN ELAGAGE NE FAIT, ET IL FAUT LE DIRE ICI. La note de cet acte
   affirmait jusqu'au 28/11 que « le serveur retire l'entree morte au premier
   refus de Google ». C'est vrai pour envoyerPush — les alertes personnelles,
   les messages, les dons. Ce n'est PAS vrai pour les alertes de chasse, qui
   partaient par sendEach sans jamais lire la reponse de Google : aucune entree
   morte n'y etait elaguee. Voir envoyerLot dans outils-admin.js. */

/* ── ACTE 7 : LA PANNE, REPRODUITE SUR L'ANCIENNE ECRITURE ──────────────────
   Un correctif qu'on ne peut pas voir echouer n'est pas demontre. On rejoue
   donc ici l'ecriture d'AVANT — un seul champ « token », rien d'autre — et on
   verifie qu'elle perd bel et bien l'appareil precedent. Cet acte doit rester
   « ok » : il affirme que la panne existait, pas qu'elle existe encore. */
async function fbEnablePushAVANT(db, uid, jeton, lat, lng) {
  const charge = { token: jeton, updatedAt: serverTimestamp() };
  if (lat != null && lng != null) { charge.lat = lat; charge.lng = lng; }
  return setDoc(doc(db, "pushTokens", uid), charge, { merge: true });
}
await doit("l'ancienne ecriture perdait bien le jeton de l'appareil precedent", async () => {
  const CAR = "carla";
  const carla = env.authenticatedContext(CAR).firestore();
  await fbEnablePushAVANT(carla, CAR, J("ancien-iphone"), 50.85, 4.35);
  await fbEnablePushAVANT(carla, CAR, J("ancien-pc"), 50.85, 4.35);
  const d = (await getDoc(doc(carla, "pushTokens", CAR))).data() || {};
  const jetons = jetonsDuDoc(d).map((j) => j.token);
  if (jetons.indexOf(J("ancien-iphone")) !== -1) {
    throw new Error("l'ancienne ecriture gardait le jeton : la panne decrite n'existait pas, ce scenario raconte n'importe quoi");
  }
  if (jetons.length !== 1 || jetons[0] !== J("ancien-pc")) throw new Error(JSON.stringify(jetons.map((t) => t.slice(0, 16))));
  note("Ancienne ecriture : apres l'ouverture sur le PC, le serveur ne connait plus que le jeton du PC. "
     + "Le telephone de Carla ne recevra plus jamais rien, et aucun ecran n'aurait pu le lui dire.");
});

/* ── ACTE 8 : LA FENETRE DE MIGRATION, MESUREE ET NOMMEE ───────────────────
   Un compte des 169 ne porte aujourd'hui qu'un champ « token », ecrit par
   l'ancien code. Le PREMIER appareil qui tourne le code neuf ecrase ce champ
   et pose SA propre entree : le jeton herite disparait donc, exactement comme
   avant le correctif. Ce n'est pas une regression — l'ancien code faisait
   strictement la meme chose, et a CHAQUE ouverture au lieu d'une seule fois —
   mais c'est une fenetre reelle, et elle se referme a la prochaine ouverture
   de l'app sur l'appareil victime. Cet acte existe pour qu'elle soit chiffree
   quelque part plutot que decouverte par quelqu'un qui n'entend plus rien. */
await doit("la fenetre de migration : une fois par appareil, puis plus jamais", async () => {
  const MIG = "migration";
  const db = env.authenticatedContext(MIG).firestore();
  /* etat reel d'un compte aujourd'hui : un seul champ « token » */
  await setDoc(doc(db, "pushTokens", MIG), { token: J("ancien-tel"), updatedAt: serverTimestamp(), lat: 50.85, lng: 4.35 }, { merge: true });
  /* le PC ouvre le journal : premiere ecriture du code neuf */
  await fbEnablePush(db, MIG, J("pc"), "pc1", "Windows \u00b7 Chrome", 50.85, 4.35);
  let lu = jetonsDuDoc((await getDoc(doc(db, "pushTokens", MIG))).data() || {}).map((j) => j.appareil || j.cle);
  if (lu.length !== 1) throw new Error("attendu 1 appareil pendant la fenetre, lu " + lu.length);
  note("Pendant la fenetre : le serveur connait " + JSON.stringify(lu) + " — le jeton herite du telephone est perdu, "
     + "comme il l'etait a CHAQUE ouverture avant le correctif.");
  /* le telephone rouvre l'app : il pose sa propre entree */
  await fbEnablePush(db, MIG, J("tel"), "tel1", "iPhone \u00b7 Safari", 50.85, 4.35);
  lu = jetonsDuDoc((await getDoc(doc(db, "pushTokens", MIG))).data() || {}).map((j) => j.appareil || j.cle);
  if (lu.length !== 2) throw new Error("apres reouverture du telephone, attendu 2 appareils, lu " + lu.length + " : " + JSON.stringify(lu));
  /* et le PC peut rouvrir autant qu'il veut : plus rien ne se perd */
  await fbEnablePush(db, MIG, J("pc"), "pc1", "Windows \u00b7 Chrome", 50.85, 4.35);
  lu = jetonsDuDoc((await getDoc(doc(db, "pushTokens", MIG))).data() || {}).map((j) => j.appareil || j.cle);
  if (lu.length !== 2) throw new Error("le PC a de nouveau vole le jeton : " + JSON.stringify(lu));
  note("La fenetre est refermee : " + JSON.stringify(lu) + ". C'est pour cela qu'il faut rouvrir Magofeed "
     + "sur CHAQUE appareil une fois apres le deploiement.");
});

await bilan(env);
