/* ============================================================================
   LE PLAFOND DES APPAREILS — contre les vraies regles, sur l'emulateur
   ----------------------------------------------------------------------------
   POURQUOI CE FICHIER EXISTE. Le correctif « un jeton par appareil » a remplace
   un champ unique par une CARTE. La regle, elle, n'a pas bouge : elle disait
   seulement « c'est bien ton document ». Aucun schema, aucun type, aucun
   plafond. Et comme l'app cree un compte anonyme pour CHAQUE visiteur, sans
   inscription, n'importe qui pouvait ouvrir la console de son navigateur et
   poser 4648 entrees inventees dans son propre document — chiffre mesure, le
   seul plafond etant la limite physique de 1 Mio d'un document Firestore.

   Ce que ca coutait : envoyerPush fait un appel FCM par entree, l'un apres
   l'autre. Et la diffusion de zone lit jusqu'a 3000 documents. Le correctif
   avait donc ouvert, en reparant la panne, une facon de faire grimper la
   facture de Magofeed sans rien depenser.

   CE SCENARIO EPROUVE LES DEUX MOITIES DU REMEDE :
   - la regle, qui refuse la treizieme entree a l'ecriture ;
   - jetonsDuDoc, le VRAI code serveur, charge depuis outils-admin.js, qui
     plafonne a la LECTURE — parce qu'une regle ne protege que les ecritures
     futures, jamais un document deja empoisonne.

   ET IL VERIFIE D'ABORD QUE LES 169 COMPTES PASSENT TOUJOURS. Une regle qui
   plafonne est une regle qui peut refuser une personne reelle : c'est l'acte 1,
   et c'est le plus important du fichier.

   node lancer-scenario.mjs scenarios/plafond-appareils.mjs
   ========================================================================== */
import { banc, doit, doitEchouer, note, bilan } from "../banc.mjs";
import { doc, setDoc, getDoc, updateDoc, deleteDoc, deleteField, serverTimestamp } from "firebase/firestore";
import { createRequire } from "node:module";

const env = await banc("plafond-appareils");
const alice = env.authenticatedContext("alice").firestore();
const anon = env.unauthenticatedContext().firestore();

/* LE VRAI CODE SERVEUR, pas une copie. On charge outils-admin.js avec des
   doublures firebase-admin : c'est jetonsDuDoc du depot qui est eprouve ici,
   et le plafond du serveur ne peut donc pas diverger de celui qu'on affirme. */
const require_ = createRequire(import.meta.url);
const faux = {
  "firebase-admin/app": { getApps: () => [1], initializeApp: () => {} },
  "firebase-admin/firestore": { getFirestore: () => ({ collection: () => ({ doc: () => ({}) }) }), FieldValue: { delete: () => "__EFFACE__", serverTimestamp: () => "__TS__" } },
  "firebase-admin/messaging": { getMessaging: () => ({ send: async () => "ok" }) },
  "firebase-admin/auth": { getAuth: () => ({ getUser: async () => ({ email: "" }) }) },
};
const Module = require_("node:module");
const charge_ = Module._load;
Module._load = function (p, ...r) { return faux[p] ? faux[p] : charge_.apply(this, [p, ...r]); };
const outils = require_("../../outils-admin.js");
Module._load = charge_;
const { jetonsDuDoc } = outils;

/* Un jeton de la longueur d'un vrai jeton FCM. */
const jeton = (n) => "f" + String(n).padStart(5, "0") + ":APA91b" + "x".repeat(140);
const nomCourt = "iPhone · Safari";

/* ACTE 1 — LA CHARGE REELLE DES 169 COMPTES PASSE TOUJOURS ───────────────── */
await doit("l'ecriture reelle de fbEnablePush passe la nouvelle regle", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), {
    token: jeton(1), updatedAt: serverTimestamp(), appareil: nomCourt,
    jetons: { tel1: { token: jeton(1), appareil: nomCourt, at: serverTimestamp() } },
    lat: 50.85, lng: 4.35
  }, { merge: true });
});
await doit("le reglage « Ta zone » passe toujours", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { rayon: 25, updatedAt: serverTimestamp() }, { merge: true });
});
await doit("le choix du secours passe toujours", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { secours: true, updatedAt: serverTimestamp() }, { merge: true });
});
await doit("l'ecriture du chemin natif (Capacitor) passe toujours", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), {
    token: jeton(2), updatedAt: serverTimestamp(), natif: true, appareil: "app installee",
    jetons: { tel2: { token: jeton(2), appareil: "app installee", at: serverTimestamp() } }
  }, { merge: true });
});
await doit("eteindre les notifications d'un seul appareil passe toujours", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), {
    token: null, updatedAt: serverTimestamp(),
    jetons: { tel2: { token: null, appareil: "app installee", at: serverTimestamp() } }
  }, { merge: true });
});
await doit("retirer un appareil mort passe toujours (c'est ce que fait le serveur)", async () => {
  await updateDoc(doc(alice, "pushTokens", "alice"), { "jetons.tel2": deleteField() });
});

/* ACTE 2 — DOUZE OUI, TREIZE NON ─────────────────────────────────────────── */
/* CHAQUE CAS ECRIT DANS SON PROPRE DOCUMENT, SOUS SA PROPRE IDENTITE.
   Premiere version de ce fichier : tous les cas ecrivaient depuis « alice »
   dans pushTokens/douze, pushTokens/treize... Donc isSelf refusait tout, et
   « TREIZE appareils : refuse » s'affichait VERT sans que le plafond soit
   jamais eprouve. Un refus pour la mauvaise raison est un controle qui ne
   mesure rien : c'est exactement le defaut que la relecture adverse a trouve
   ailleurs dans ces essais. L'identite et le nom du document sont donc liees. */
function qui(uid) { return env.authenticatedContext(uid).firestore(); }
function carte(n) {
  const m = {};
  for (let i = 0; i < n; i++) m["app" + String(i).padStart(3, "0")] = { token: jeton(100 + i), appareil: "a", at: serverTimestamp() };
  return m;
}
await doit("douze appareils : accepte (bien au-dela de ce qu'une personne possede)", async () => {
  await setDoc(doc(qui("douze"), "pushTokens", "douze"), { jetons: carte(12) }, { merge: false });
});
await doitEchouer("TREIZE appareils : refuse par la regle", async () => {
  await setDoc(doc(qui("treize"), "pushTokens", "treize"), { jetons: carte(13) }, { merge: false });
});
await doitEchouer("la treizieme entree ajoutee par fusion est refusee aussi", async () => {
  await setDoc(doc(qui("douze"), "pushTokens", "douze"), { jetons: { encore: { token: jeton(999) } } }, { merge: true });
});
await doit("mais REMPLACER un des douze appareils passe : on ne bloque pas une personne reelle", async () => {
  await setDoc(doc(qui("douze"), "pushTokens", "douze"), { jetons: { app000: { token: jeton(555), appareil: "neuf", at: serverTimestamp() } } }, { merge: true });
});
await doitEchouer("les 4648 entrees mesurees le 28/11 : refusees (ici 200, le principe est le meme)", async () => {
  await setDoc(doc(qui("gonfle"), "pushTokens", "gonfle"), { jetons: carte(200) }, { merge: false });
});
await doitEchouer("un compte ANONYME — celui que l'app cree a l'ouverture — est plafonne aussi", async () => {
  /* L'app appelle signInAnonymously : le visiteur a donc un vrai uid, et
     isSelf le laisse ecrire SON document. C'est bien le plafond qui doit le
     refuser ici, pas l'identite. */
  await setDoc(doc(qui("anonyme"), "pushTokens", "anonyme"), { jetons: carte(50) }, { merge: false });
});

/* ACTE 3 — LES CHAMPS SONT TYPES ET BORNES ──────────────────────────────── */
await doitEchouer("un jeton de 5000 caracteres : refuse", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { token: "z".repeat(5000) }, { merge: true });
});
await doitEchouer("un nom d'appareil de 400 caracteres : refuse", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { appareil: "n".repeat(400) }, { merge: true });
});
await doitEchouer("un rayon de 5000 km : refuse (le serveur le bornait, la regle le refuse)", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { rayon: 5000 }, { merge: true });
});
await doitEchouer("une latitude impossible : refusee", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { lat: 999, lng: 4.35 }, { merge: true });
});
await doitEchouer("« jetons » qui n'est pas une carte : refuse", async () => {
  await setDoc(doc(alice, "pushTokens", "alice"), { jetons: "tout" }, { merge: true });
});
await doitEchouer("le document de quelqu'un d'autre : toujours refuse", async () => {
  await setDoc(doc(alice, "pushTokens", "bob"), { token: jeton(7) }, { merge: true });
});
await doitEchouer("un visiteur non connecte n'ecrit rien chez autrui", async () => {
  await setDoc(doc(anon, "pushTokens", "alice"), { token: jeton(8) }, { merge: true });
});
await doit("chacun peut toujours supprimer SON document", async () => {
  const db = qui("jetable");
  await setDoc(doc(db, "pushTokens", "jetable"), { token: jeton(9) }, { merge: false });
  await deleteDoc(doc(db, "pushTokens", "jetable"));
});

/* ACTE 4 — LE PLAFOND SERVEUR, SUR UN DOCUMENT DEJA EMPOISONNE ──────────── */
/* UNE REGLE NE PROTEGE QUE LES ECRITURES FUTURES. Un document gonfle avant le
   deploiement garderait ses milliers d'entrees, et c'est le serveur qui les
   lirait. On fabrique donc ce document SANS passer par les regles (le contexte
   privilegie de l'emulateur, exactement comme l'Admin SDK en production) et on
   le donne au VRAI jetonsDuDoc. */
await env.withSecurityRulesDisabled(async (ctx) => {
  const sdb = ctx.firestore();
  const m = {};
  for (let i = 0; i < 300; i++) m["faux" + String(i).padStart(4, "0")] = { token: jeton(1000 + i), appareil: "x", at: null };
  await setDoc(doc(sdb, "pushTokens", "empoisonne"), { token: jeton(1), jetons: m });
  const snap = await getDoc(doc(sdb, "pushTokens", "empoisonne"));
  const liste = jetonsDuDoc(snap.data());
  note("document deja empoisonne : 301 jetons presents, le serveur en lit " + liste.length);
  await doit("le VRAI jetonsDuDoc plafonne un document deja empoisonne a 12 appareils",
    async () => { if (liste.length !== 12) throw new Error("il en a lu " + liste.length); });
  /* ══ L'ORDRE EST STABLE, ET ON LE COMPARE A UNE ATTENTE ECRITE ═══════════
     CETTE ASSERTION ETAIT UNE TAUTOLOGIE. Elle appelait jetonsDuDoc DEUX FOIS
     sur le meme objet en memoire et comparait les deux resultats. Object.keys
     rend toujours le meme ordre pour un meme objet : elle passait donc que le
     tri soit la ou non. Mesure faite en retirant le .sort() de jetonsDuDoc :
     aucun des huit controles du depot ne bougeait, alors que ce sont douze
     AUTRES appareils qui sont servis — ici « faux0299 » a « faux0288 » au lieu
     de « faux0000 » a « faux0011 ». Autrement dit, le silence changerait
     d'appareil selon l'ordre de serialisation, exactement ce que le
     commentaire de outils-admin.js dit vouloir empecher.

     On compare donc a une attente ECRITE : les douze premieres cles dans
     l'ordre alphabetique, et le champ « token » historique en tete. */
  const attendu = ["token"].concat(
    Array.from({ length: 11 }, (_, i) => "jetons.faux" + String(i).padStart(4, "0"))).join(",");
  await doit("le serveur sert les douze PREMIERES cles, dans l'ordre alphabetique",
    async () => {
      const vu = liste.map((x) => x.cle).join(",");
      if (vu !== attendu) throw new Error("lu : " + vu + "\n  attendu : " + attendu);
    });
  note("les douze servis : " + liste.map((x) => x.cle).slice(0, 3).join(", ") + " … "
     + liste[liste.length - 1].cle + " (sur 301 entrees)");
});

/* ══ ET LE TRI, EPROUVE LA OU IL SERT VRAIMENT ═════════════════════════════
   L'ACTE CI-DESSUS NE SUFFIT PAS, ET IL FAUT LE DIRE : mesure faite en
   retirant le .sort() de jetonsDuDoc, il reste vert. La raison est que
   Firestore rend les cles d'une carte DEJA triees, et que ce banc les insere
   de toute facon dans l'ordre. Le tri n'y change donc rien — ce qui veut aussi
   dire qu'en production il est probablement redondant.

   Mais le serveur lit aussi des documents que l'Admin SDK a ecrits, et rien ne
   garantit cet ordre pour toujours. Le tri est donc eprouve ici sur un objet
   JavaScript ordinaire dont les cles sont posees A L'ENVERS : c'est le seul
   endroit ou son retrait se voit, et sans lui ce sont douze AUTRES appareils
   qui seraient servis. */
await doit("sur une carte posee a l'envers, le serveur sert quand meme les douze premieres",
  async () => {
    const carte = {};
    for (let i = 19; i >= 0; i--) carte["app" + String(i).padStart(2, "0")] = { token: jeton(i), appareil: "a" + i };
    const lu = jetonsDuDoc({ jetons: carte }).map((x) => x.cle).join(",");
    const veut = Array.from({ length: 12 }, (_, i) => "jetons.app" + String(i).padStart(2, "0")).join(",");
    if (lu !== veut) throw new Error("lu : " + lu + "\n  attendu : " + veut);
  });

/* ACTE 5 — LE FILTRE DE VRAISEMBLANCE ───────────────────────────────────── */
await doit("le serveur ignore ce qui ne peut pas etre un jeton", async () => {
  const liste = jetonsDuDoc({
    token: "x",                                     // trop court
    jetons: {
      a: { token: 42 },                             // pas une chaine
      b: { token: "" },                             // vide
      c: { token: null },                           // eteint par l'app
      d: { token: "avec un espace dedans aaaaaaaaaaaaaaaaaaaaaaaaaaa" },
      e: { token: jeton(5) }                        // le seul vrai
    }
  });
  if (liste.length !== 1) throw new Error(liste.length + " jeton(s) retenu(s) : " + JSON.stringify(liste.map((x) => x.cle)));
  if (liste[0].cle !== "jetons.e") throw new Error("mauvais jeton retenu : " + liste[0].cle);
});
await doit("un vrai jeton FCM n'est JAMAIS ecarte par le filtre", async () => {
  /* Le danger du filtre est l'inverse de l'abus : un format mal devine ferait
     taire le telephone d'une personne reelle. On eprouve donc des formes
     reelles de jetons FCM web et natifs. */
  const vrais = [
    "cR2mT9xKqLs:APA91bH" + "a".repeat(130),
    "fcmTokenSansDeuxPoints" + "b".repeat(140),
    "e-_.9" + "c".repeat(160),
    "dQw4w9WgXcQ:APA91bFz-9_x.a" + "d".repeat(300)
  ];
  for (const t of vrais) {
    const l = jetonsDuDoc({ jetons: { un: { token: t } } });
    if (l.length !== 1) throw new Error("jeton reel ecarte : " + t.slice(0, 24) + "...");
  }
});

await bilan(env);
