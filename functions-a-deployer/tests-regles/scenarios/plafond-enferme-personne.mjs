/* ============================================================================
   LE PLAFOND NE DOIT ENFERMER PERSONNE — contre les vraies regles
   ----------------------------------------------------------------------------
   POURQUOI CE FICHIER EXISTE. Le plafond de douze appareils a ete pose sur un
   document qui n'en avait jamais eu. Le client en ligne ecrivait la carte
   « jetons » depuis plusieurs jours sans aucune limite, et l'ancien
   identifiant d'appareil etait tire au hasard a chaque chargement quand le
   navigateur refusait le stockage — quatre ouvertures posaient quatre entrees.

   CE QUE LA PREMIERE VERSION DE LA REGLE FAISAIT. Comme request.resource.data
   est le document RESULTANT, une personne arrivee a treize entrees voyait
   TOUTES ses ecritures refusees du jour au lendemain : allumer ses
   notifications, les ETEINDRE, corriger sa position, changer son rayon de
   zone, accepter le secours par courriel. L'interrupteur repondait « Reessaie
   dans un instant », pour toujours. Le rejeu d'extinction repartait a chaque
   demarrage et echouait a chaque fois, en promettant un rattrapage. Et rien —
   aucun ecran, aucun journal, aucune trace alertesAdmin — n'aurait dit a qui
   que ce soit que cette personne existait.

   CE QUE CE SCENARIO EPROUVE :
   - acte 1 : un document DEJA au-dela du plafond peut toujours eteindre,
     retrecir, et se remettre sous le plafond ;
   - acte 2 : les verifications de forme s'appliquent AUSSI pendant un
     retrecissement — retrecir ne donne pas le droit d'ecrire n'importe quoi ;
   - acte 3 : le plafond refuse toujours une treizieme entree a un document
     qui est, lui, en regle (c'est la raison d'etre du plafond) ;
   - acte 4 : la manoeuvre exacte du client (_libererDesPlaces puis la charge
     de fbEnablePush) debloque bien un document de vingt entrees.

   node lancer-scenario.mjs scenarios/plafond-enferme-personne.mjs
   ========================================================================== */
import { banc, doit, doitEchouer, note, bilan } from "../banc.mjs";
import { doc, setDoc, getDoc, deleteField, serverTimestamp } from "firebase/firestore";

/* withSecurityRulesDisabled ne rend PAS la valeur de son callback : on la
   recupere par une variable. Simuler l'Admin SDK sert ici a poser des
   documents que la regle n'a jamais vus — exactement ceux qui existent deja
   en production, ecrits avant le plafond. */
async function lire(uid) {
  let d = null;
  await env.withSecurityRulesDisabled(async (ctx) => {
    const snap = await getDoc(doc(ctx.firestore(), "pushTokens", uid));
    d = snap.exists() ? snap.data() : null;
  });
  return d || {};
}

const env = await banc("plafond-enferme-personne");
const qui = (uid) => env.authenticatedContext(uid).firestore();
const J = (n) => "f" + String(n).padStart(5, "0") + ":APA91b" + "x".repeat(140);
const MOI = "telaaa111";

/* Un document DEJA empoisonne, pose comme l'Admin SDK le ferait : la regle
   n'a jamais vu cette ecriture, exactement comme pour les documents ecrits
   avant le deploiement du plafond. */
async function semer(uid, nbEntrees, avecMoi) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const carte = {};
    if (avecMoi) carte[MOI] = { token: J(0), appareil: "iPhone", at: new Date(2026, 10, 28) };
    for (let i = 0; i < nbEntrees - (avecMoi ? 1 : 0); i++) {
      carte["vieux" + String(i).padStart(3, "0")] =
        { token: J(i + 1), appareil: "navigateur " + i, at: new Date(2026, 9, 1 + i) };
    }
    await setDoc(doc(ctx.firestore(), "pushTokens", uid), {
      token: J(0), appareil: "iPhone", jetons: carte, lat: 50.85, lng: 4.35, rayon: 15
    });
  });
}

/* ══ ACTE 1 — UNE PERSONNE DEJA AU-DELA DU PLAFOND N'EST PAS ENFERMEE ══════ */
await semer("treize", 13, true);
await doit("A1 ETEINDRE cet appareil passe (la charge exacte de fbDisablePush)", async () => {
  const v = {}; v[MOI] = deleteField();
  await setDoc(doc(qui("treize"), "pushTokens", "treize"),
    { token: null, updatedAt: serverTimestamp(), jetons: v }, { merge: true });
});
await semer("treizebis", 13, false);
await doit("A1bis ETEINDRE quand cet appareil n'est PAS dans la carte passe aussi", async () => {
  /* Le client libere d'abord une place (retrecissement), puis ecrit. */
  const v = { vieux000: deleteField(), vieux001: deleteField() };
  await setDoc(doc(qui("treizebis"), "pushTokens", "treizebis"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
  const w = {}; w[MOI] = deleteField();
  await setDoc(doc(qui("treizebis"), "pushTokens", "treizebis"),
    { token: null, updatedAt: serverTimestamp(), jetons: w }, { merge: true });
});
await semer("zone", 20, true);
await doit("A2 « Ta zone » passe sur un document a vingt entrees (retrecissement)", async () => {
  /* Le reglage du rayon seul ne retrecit rien : c'est au client de liberer la
     place avant. On eprouve donc la sequence reelle. */
  const v = {};
  for (let i = 0; i < 8; i++) v["vieux" + String(i).padStart(3, "0")] = deleteField();
  await setDoc(doc(qui("zone"), "pushTokens", "zone"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
  await setDoc(doc(qui("zone"), "pushTokens", "zone"),
    { rayon: 25, updatedAt: serverTimestamp() }, { merge: true });
});
await doit("A3 et la position repasse ensuite (fbUpdatePushPosition)", async () => {
  await setDoc(doc(qui("zone"), "pushTokens", "zone"),
    { lat: 50.9, lng: 4.4, rayon: 25, updatedAt: serverTimestamp() }, { merge: true });
});
await doit("A4 et le secours par courriel repasse ensuite", async () => {
  await setDoc(doc(qui("zone"), "pushTokens", "zone"),
    { secours: true, updatedAt: serverTimestamp() }, { merge: true });
});
await semer("retrecit", 30, false);
await doit("A5 un document a TRENTE entrees peut retrecir d'un seul coup", async () => {
  const v = {};
  for (let i = 0; i < 19; i++) v["vieux" + String(i).padStart(3, "0")] = deleteField();
  await setDoc(doc(qui("retrecit"), "pushTokens", "retrecit"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
});
await doit("A6 … et il reste bien onze entrees, pas zero", async () => {
  const n = Object.keys((await lire("retrecit")).jetons || {}).length;
  note("entrees restantes apres retrecissement : " + n);
  if (n !== 11) throw new Error("il reste " + n + " entrees");
});

/* ══ ACTE 2 — RETRECIR NE DONNE AUCUN AUTRE DROIT ══════════════════════════
   Si retrecir suffisait a tout, le plafond ne protegerait plus rien : il
   suffirait d'enlever une entree pour ecrire un jeton d'un mega-octet. */
await semer("abus", 20, false);
await doitEchouer("A7 retrecir avec un jeton de 5000 caracteres est REFUSE", async () => {
  const v = { vieux000: deleteField() };
  await setDoc(doc(qui("abus"), "pushTokens", "abus"),
    { jetons: v, token: "x".repeat(5000), updatedAt: serverTimestamp() }, { merge: true });
});
await doitEchouer("A8 retrecir avec un rayon de 9000 km est REFUSE", async () => {
  const v = { vieux001: deleteField() };
  await setDoc(doc(qui("abus"), "pushTokens", "abus"),
    { jetons: v, rayon: 9000, updatedAt: serverTimestamp() }, { merge: true });
});
await doitEchouer("A9 retrecir le document de QUELQU'UN D'AUTRE est REFUSE", async () => {
  const v = { vieux002: deleteField() };
  await setDoc(doc(qui("intruse"), "pushTokens", "abus"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
});
await doitEchouer("A10 une carte qui ne retrecit PAS reste refusee au-dela de douze", async () => {
  await setDoc(doc(qui("abus"), "pushTokens", "abus"),
    { rayon: 20, updatedAt: serverTimestamp() }, { merge: true });
});
await doitEchouer("A11 et GROSSIR au-dela de douze est toujours refuse", async () => {
  const v = { neuf999: { token: J(99), appareil: "nouveau", at: serverTimestamp() } };
  await setDoc(doc(qui("abus"), "pushTokens", "abus"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
});

/* ══ ACTE 3 — LE PLAFOND FAIT TOUJOURS SON TRAVAIL ═════════════════════════ */
await doit("A12 un compte en regle ecrit ses douze appareils", async () => {
  const carte = {};
  for (let i = 0; i < 12; i++) carte["app" + i] = { token: J(100 + i), appareil: "a" + i, at: serverTimestamp() };
  await setDoc(doc(qui("douze"), "pushTokens", "douze"),
    { token: J(100), appareil: "a0", jetons: carte }, { merge: true });
});
await doitEchouer("A13 le treizieme appareil d'un compte en regle est refuse", async () => {
  await setDoc(doc(qui("douze"), "pushTokens", "douze"),
    { jetons: { app99: { token: J(199), appareil: "trop", at: serverTimestamp() } } }, { merge: true });
});
await doit("A14 remplacer un appareil existant reste possible", async () => {
  await setDoc(doc(qui("douze"), "pushTokens", "douze"),
    { jetons: { app3: { token: J(203), appareil: "a3 neuf", at: serverTimestamp() } } }, { merge: true });
});

/* ══ ACTE 4 — LA MANOEUVRE EXACTE DU CLIENT, DE BOUT EN BOUT ═══════════════
   _libererDesPlaces trie par « at » croissant et retire ce qu'il faut, puis
   fbEnablePush ecrit sa charge. On rejoue les deux ecritures telles quelles. */
await semer("debloque", 20, false);
await doit("A15 le client libere les places et ENREGISTRE enfin ce telephone", async () => {
  const carte = (await lire("debloque")).jetons || {};
  const cles = Object.keys(carte).filter((k) => k !== MOI);
  const age = (k) => { const a = carte[k] && carte[k].at; return a && a.toMillis ? a.toMillis() : 0; };
  cles.sort((a, b) => (age(a) - age(b)) || (a < b ? -1 : 1));
  const aRetirer = cles.slice(0, cles.length + 1 - 12);
  note("places liberees par le client : " + aRetirer.length + " (les plus anciennes)");
  const vide = {};
  for (const k of aRetirer) vide[k] = deleteField();
  await setDoc(doc(qui("debloque"), "pushTokens", "debloque"),
    { jetons: vide, updatedAt: serverTimestamp() }, { merge: true });
  const moi = {}; moi[MOI] = { token: J(500), appareil: "iPhone", at: serverTimestamp() };
  await setDoc(doc(qui("debloque"), "pushTokens", "debloque"),
    { token: J(500), updatedAt: serverTimestamp(), appareil: "iPhone", jetons: moi,
      lat: 50.85, lng: 4.35 }, { merge: true });
});
await doit("A16 … et le document compte alors douze entrees exactement", async () => {
  const carte = (await lire("debloque")).jetons || {};
  const n = Object.keys(carte).length;
  note("entrees apres la manoeuvre : " + n + " ; cet appareil est servi : " + !!carte[MOI]);
  if (n !== 12 || !carte[MOI]) throw new Error(n + " entrees, moi=" + !!carte[MOI]);
});
await doit("A17 … et les appareils GARDES sont bien les plus recents", async () => {
  const cles = Object.keys((await lire("debloque")).jetons || {}).filter((k) => k !== MOI).sort();
  /* Vingt entrees semees avec at = 1er octobre + i : les onze gardees doivent
     etre vieux009..vieux019, pas vieux000..vieux010. */
  if (cles[0] !== "vieux009") throw new Error("la plus ancienne gardee est " + cles[0]);
  note("gardees : " + cles[0] + " .. " + cles[cles.length - 1]);
});

/* ══ ACTE 5 — CE QUE LA REGLE NEUVE ACHETE, ET RIEN D'AUTRE ════════════════
   TOUS LES ACTES CI-DESSUS PASSENT AUSSI AVEC L'ANCIENNE REGLE, et il faut le
   dire : c'est mesure. La raison est que chacun d'eux termine a douze entrees
   ou moins, ce que l'ancienne regle autorisait deja. Ils eprouvent donc la
   manoeuvre du client, pas la regle.

   LA REGLE NEUVE NE SERT QUE DANS UN CAS : une ecriture qui RETRECIT en
   restant AU-DESSUS de douze. Et ce cas arrive vraiment — le client retire les
   entrees par tranches de 400, parce qu'une personne a pu en accumuler des
   milliers avant le plafond et qu'une seule ecriture portant quatre mille
   suppressions de champs risque d'etre refusee pour sa taille. Les tranches
   intermediaires laissent le document au-dessus de douze. Sans la regle
   neuve, la premiere tranche est refusee et la personne reste enfermee pour
   toujours. Ce sont ces actes-la, et eux seuls, qui distinguent les deux
   versions de la regle. */
await semer("partiel", 20, false);
await doit("A18 retrecir de 20 a 15 passe, meme en restant AU-DESSUS de douze", async () => {
  const v = {};
  for (let i = 0; i < 5; i++) v["vieux" + String(i).padStart(3, "0")] = deleteField();
  await setDoc(doc(qui("partiel"), "pushTokens", "partiel"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
});
await doit("A19 … et il reste bien quinze entrees", async () => {
  const n = Object.keys((await lire("partiel")).jetons || {}).length;
  note("entrees apres le retrecissement partiel : " + n);
  if (n !== 15) throw new Error("il reste " + n + " entrees");
});
await doitEchouer("A20 mais retrecir d'UNE entree en ajoutant une AUTRE est refuse", async () => {
  /* Retrecir n'est pas un passe-droit : la carte doit vraiment devenir plus
     petite, pas se renouveler a taille egale. */
  const v = { vieux005: deleteField(), neuf111: { token: J(77), appareil: "x", at: serverTimestamp() } };
  await setDoc(doc(qui("partiel"), "pushTokens", "partiel"),
    { jetons: v, updatedAt: serverTimestamp() }, { merge: true });
});

/* ══ ACTE 6 — NEUF CENTS ENTREES : LA MANOEUVRE COMPLETE DU CLIENT ═════════ */
await semer("monstre", 900, false);
await doit("A21 le client vide un document de NEUF CENTS entrees, par tranches de 400", async () => {
  const carte = (await lire("monstre")).jetons || {};
  const cles = Object.keys(carte).filter((k) => k !== MOI);
  const age = (k) => { const a = carte[k] && carte[k].at; return a && a.toMillis ? a.toMillis() : 0; };
  cles.sort((a, b) => (age(a) - age(b)) || (a < b ? -1 : 1));
  const aRetirer = cles.slice(0, cles.length + 1 - 12);
  note("a retirer : " + aRetirer.length + " en " + Math.ceil(aRetirer.length / 400) + " tranches");
  for (let d0 = 0; d0 < aRetirer.length; d0 += 400) {
    const vide = {};
    for (const k of aRetirer.slice(d0, d0 + 400)) vide[k] = deleteField();
    await setDoc(doc(qui("monstre"), "pushTokens", "monstre"),
      { jetons: vide, updatedAt: serverTimestamp() }, { merge: true });
  }
});
await doit("A22 … puis ENREGISTRE enfin ce telephone, et il reste douze entrees", async () => {
  const moi = {}; moi[MOI] = { token: J(600), appareil: "iPhone", at: serverTimestamp() };
  await setDoc(doc(qui("monstre"), "pushTokens", "monstre"),
    { token: J(600), updatedAt: serverTimestamp(), appareil: "iPhone", jetons: moi }, { merge: true });
  const carte = (await lire("monstre")).jetons || {};
  const n = Object.keys(carte).length;
  note("entrees apres la manoeuvre complete : " + n + " ; cet appareil est servi : " + !!carte[MOI]);
  if (n !== 12 || !carte[MOI]) throw new Error(n + " entrees, moi=" + !!carte[MOI]);
});

await bilan(env);
