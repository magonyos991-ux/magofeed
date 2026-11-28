/* ══ ENVOYERLOT EXECUTEE, PAS RELUE ════════════════════════════════════════
   POURQUOI CE FICHIER EXISTE. envoyerLot est la seule fonction du depot qui
   parle a Google : toute notification de Magofeed passe par elle. Une
   relecture adverse a remplace UNE SEULE de ses lignes —

       const reponses = (rep && rep.responses) || [];
       const reponses = tranche.map(function () { return { success: true }; });

   — ce qui remet exactement la panne d'avant le correctif : le journal du
   fondateur ecrit « 2 acceptes » quand Google en a refuse un, et aucun jeton
   mort n'est jamais retire. SIX garde-fous sont restes verts : ESLint,
   essai-poussee-forme (47/47), plafond-appareils (24/24), jeton-par-appareil
   (19/19), le banc des regles (350/350) et essai-alerte-admin (80/80). Tous
   lisaient le TEXTE du fichier ; aucun ne l'executait.

   ET LE DEFAUT LE PLUS GRAVE DU LOT ETAIT DU MEME ORDRE.
   « messaging/mismatched-credential » etait range parmi les codes qui valent
   elagage CERTAIN, avec en commentaire « jeton d'un AUTRE projet Firebase ».
   C'est une des deux causes. Le SDK firebase-admin traduit le statut
   PERMISSION_DENIED en ce meme code — et PERMISSION_DENIED est ce que Google
   repond quand c'est NOTRE cote qui n'a pas le droit d'envoyer. Un seul
   deploiement mal configure effacait donc les appareils des 169 comptes en une
   diffusion, sans retour possible et sans que personne ne le sache.

   Ce fichier execute la VRAIE fonction, avec des doublures firebase-admin, et
   mesure ce qu'elle rend ET ce qu'elle ecrit. Aucune cle, aucun reseau, aucun
   emulateur : il tourne partout, donc il peut etre dans les deux workflows.

   node outils/essai-envoyer-lot.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const R = fileURLToPath(new URL("..", import.meta.url));
const require_ = createRequire(import.meta.url);
const v = [];
const ok = (n, c, d) => v.push([n, !!c, d || ""]);

/* ── LE BANC ────────────────────────────────────────────────────────────────
   Un seul montage, recharge a neuf pour chaque acte : outils-admin.js garde
   un etat (le handle Firestore), et deux actes qui le partagent se polluent.
   « reponses » est la fonction qui decide ce que Google repond a chaque
   message du lot ; « journal » enregistre tout ce qui est ecrit ou envoye. */
function monter(reponses, base) {
  const enBase = base || {};
  const journal = { envois: [], majs: [], suppressionsDeDoc: [], sendUnitaire: 0, tranches: [] };
  const docDe = (id) => ({
    update: async (maj) => { journal.majs.push({ uid: id, cles: Object.keys(maj), valeurs: Object.values(maj) }); },
    set: async () => {},
    get: async () => ({ exists: !!enBase[id], data: () => enBase[id] || {} }),
    delete: async () => { journal.suppressionsDeDoc.push(id); }
  });
  const faux = {
    "firebase-admin/app": { getApps: () => [1], initializeApp: () => {} },
    "firebase-admin/firestore": {
      getFirestore: () => ({ collection: (c) => ({ doc: (id) => docDe(c + "/" + id), get: async () => ({ docs: [], size: 0 }) }) }),
      FieldValue: { delete: () => "__EFFACE__", serverTimestamp: () => "__TS__" }
    },
    "firebase-admin/messaging": {
      getMessaging: () => ({
        sendEach: async (msgs) => {
          journal.tranches.push(msgs.length);
          msgs.forEach((m) => journal.envois.push(m));
          return reponses(msgs, journal.tranches.length - 1);
        },
        send: async () => { journal.sendUnitaire++; return "ok"; }
      })
    },
    "firebase-admin/auth": { getAuth: () => ({ getUser: async () => ({ email: "" }) }) }
  };
  const Module = require_("node:module");
  const charge = Module._load;
  Module._load = function (p, ...r) { return faux[p] ? faux[p] : charge.apply(this, [p, ...r]); };
  const chemin = require_.resolve(join(R, "functions-a-deployer", "outils-admin.js"));
  delete require_.cache[chemin];
  const outils = require_(chemin);
  Module._load = charge;
  return { outils, journal };
}

const J = (n) => "f" + String(n).padStart(5, "0") + ":APA91b" + "x".repeat(140);
const msgDe = (uid, cle, n) => ({ uid, cle, msg: { notification: { title: "t", body: "b" }, token: J(n) } });
const refus = (code) => ({ success: false, error: { code } });
const succes = { success: true };
const lot = (liste) => ({ responses: liste, successCount: liste.filter((r) => r.success).length,
  failureCount: liste.filter((r) => !r.success).length });

/* ══ ACTE 1 — ELLE LIT VRAIMENT LA REPONSE DE GOOGLE ═══════════════════════
   C'est l'acte qui tue la regression d'une ligne : un succes, un refus. */
{
  const { outils, journal } = monter(() => lot([succes, refus("messaging/registration-token-not-registered")]));
  const r = await outils.envoyerLot([msgDe("alice", "jetons.tel", 1), msgDe("alice", "jetons.pc", 2)]);
  ok("un succes et un refus : elle compte 1 accepte, pas 2",
     r.acceptes === 1 && r.refuses === 1, JSON.stringify(r));
  ok("le jeton refuse est retire, et lui seul",
     journal.majs.length === 1 && journal.majs[0].cles.join(",") === "jetons.pc"
     && journal.majs[0].valeurs[0] === "__EFFACE__",
     JSON.stringify(journal.majs));
  ok("le code du refus est remonte au journal du fondateur",
     r.codes.join("|").includes("registration-token-not-registered"), r.codes.join("|"));
  ok("le DOCUMENT n'est jamais supprime : il porte aussi la position et la zone",
     journal.suppressionsDeDoc.length === 0, journal.suppressionsDeDoc.join(","));
  ok("elle n'envoie que par lot : aucun appel unitaire a Google",
     journal.sendUnitaire === 0, String(journal.sendUnitaire));
}

/* ══ ACTE 2 — TOUTE LA TRANCHE REFUSEE : ON N'ELAGUE RIEN ══════════════════
   Le garde-fou qui empeche l'effacement de masse. Avec l'ancienne regle,
   « registration-token-not-registered » valait elagage CERTAIN : ces deux
   lignes auraient disparu. */
{
  const { outils, journal } = monter(() => lot([refus("messaging/registration-token-not-registered"),
                                               refus("messaging/registration-token-not-registered")]));
  const r = await outils.envoyerLot([msgDe("alice", "jetons.tel", 1), msgDe("bob", "token", 2)]);
  ok("aucun envoi accepte : RIEN n'est elague",
     r.elagues === 0 && journal.majs.length === 0, JSON.stringify(r) + " majs=" + journal.majs.length);
  ok("les chiffres restent vrais quand meme : 0 accepte, 2 refuses",
     r.acceptes === 0 && r.refuses === 2 && r.envoyes === 2, JSON.stringify(r));
}

/* ══ ACTE 3 — LA PANNE DE DROITS SUR 169 COMPTES ═══════════════════════════
   PERMISSION_DENIED devient « messaging/mismatched-credential ». C'est le
   constat bloquant de la relecture : 169 comptes vides en une diffusion. */
{
  const envois = [];
  for (let i = 0; i < 169; i++) envois.push(msgDe("compte" + i, "token", i));
  const { outils, journal } = monter((msgs) => lot(msgs.map(() => refus("messaging/mismatched-credential"))));
  const r = await outils.envoyerLot(envois);
  ok("panne de droits : les 169 comptes gardent leurs appareils",
     r.elagues === 0 && journal.majs.length === 0,
     "elagues=" + r.elagues + " ecritures=" + journal.majs.length);
  ok("et le journal le dit : 0 accepte sur 169, avec le code",
     r.acceptes === 0 && r.refuses === 169 && r.codes.join("|").includes("mismatched-credential"),
     r.codes.join("|"));
}

/* ══ ACTE 4 — LA PRUDENCE NE REND PAS L'ELAGAGE INUTILE ════════════════════
   Dans un lot ou quelqu'un recoit, le meme code vaut bien jeton mort : nos
   identifiants sont bons, donc c'est le jeton qui vient d'un autre projet. */
{
  const { outils, journal } = monter(() => lot([succes, refus("messaging/mismatched-credential"),
                                               refus("messaging/invalid-argument")]));
  const r = await outils.envoyerLot([msgDe("alice", "jetons.a", 1), msgDe("bob", "jetons.b", 2),
                                     msgDe("bob", "jetons.c", 3)]);
  ok("lot sain : mismatched-credential et invalid-argument sont bien elagues",
     r.elagues === 2, JSON.stringify(r));
  ok("une seule ecriture par PERSONNE, pas une par appareil",
     journal.majs.length === 1 && journal.majs[0].cles.length === 2,
     JSON.stringify(journal.majs.map((m) => m.uid + ":" + m.cles.join("+"))));
}

/* ══ ACTE 5 — SENDEACH QUI LEVE ════════════════════════════════════════════ */
{
  const { outils, journal } = monter(() => { const e = new Error("quota"); e.code = "messaging/server-unavailable"; throw e; });
  const r = await outils.envoyerLot([msgDe("alice", "token", 1)]);
  ok("sendEach qui leve : tout en refus, rien d'elague",
     r.acceptes === 0 && r.refuses === 1 && r.elagues === 0 && journal.majs.length === 0, JSON.stringify(r));
}

/* ══ ACTE 6 — UNE REPONSE MALFORMEE N'EST PAS UN SUCCES ════════════════════
   Si Google rend moins de reponses que de messages, on ne sait pas lesquels
   sont passes. Compter ca comme des succes serait la meme affirmation sans
   preuve que tout ce dossier cherche a retirer. */
{
  const { outils, journal } = monter(() => ({ responses: [succes] }));
  const r = await outils.envoyerLot([msgDe("alice", "token", 1), msgDe("bob", "token", 2)]);
  ok("reponse incomplete : aucun accepte annonce, aucun elagage",
     r.acceptes === 0 && r.refuses === 2 && r.elagues === 0 && journal.majs.length === 0, JSON.stringify(r));
  ok("et le journal nomme le probleme au lieu d'inventer un code",
     r.codes.join("|").includes("illisible"), r.codes.join("|"));
}

/* ══ ACTE 7 — LES TRANCHES DE 500, ET LE LOT SAIN PAR TRANCHE ══════════════ */
{
  const envois = [];
  for (let i = 0; i < 501; i++) envois.push(msgDe("compte" + i, "token", i));
  const { outils, journal } = monter((msgs, iTranche) =>
    lot(msgs.map((_, k) => (iTranche === 0 && k === 0 ? succes : refus("messaging/registration-token-not-registered")))));
  const r = await outils.envoyerLot(envois);
  ok("501 messages partent en deux tranches de 500 et 1",
     journal.tranches.join("+") === "500+1", journal.tranches.join("+"));
  ok("la 1re tranche a un succes : ses 499 refus sont elagues ; la 2e n'en a aucun",
     r.acceptes === 1 && r.refuses === 500 && r.elagues === 499,
     JSON.stringify(r) + " ecritures=" + journal.majs.length);
}

/* ══ ACTE 8 — ENVOYERPUSH PASSE PAR LE MEME CHEMIN ═════════════════════════
   Elle envoyait elle-meme, appareil par appareil, et oubliait un jeton sans
   savoir si le reste du lot etait passe : la meme panne de droits effacait
   donc aussi les appareils du fondateur. */
{
  /* Le fondateur a deux appareils enregistres, lus par le vrai jetonsDuDoc. */
  const docIlias = { "pushTokens/ilias": { token: J(7), appareil: "iPhone",
    jetons: { tel: { token: J(7), appareil: "iPhone" }, pc: { token: J(8), appareil: "PC" } } } };
  {
    const { outils, journal } = monter((msgs) => lot(msgs.map(() => refus("messaging/mismatched-credential"))), docIlias);
    const r = await outils.envoyerPush("ilias", { notification: { title: "t", body: "b" } });
    ok("envoyerPush lit bien les DEUX appareils du document",
       r.appareils === 2 && journal.envois.length === 2, JSON.stringify(r));
    ok("envoyerPush : panne de droits, aucun appareil efface",
       journal.majs.length === 0 && journal.suppressionsDeDoc.length === 0,
       JSON.stringify(journal.majs));
    ok("envoyerPush n'appelle plus Google appareil par appareil",
       journal.sendUnitaire === 0, String(journal.sendUnitaire));
    ok("envoyerPush rend toujours la forme que les ecrans lisent",
       r && typeof r.appareils === "number" && typeof r.parties === "number" && Array.isArray(r.echecs),
       JSON.stringify(r));
  }
  {
    /* Et quand un appareil recoit, l'autre refus est bien un jeton mort. */
    const { outils, journal } = monter(() => lot([succes, refus("messaging/registration-token-not-registered")]), docIlias);
    const r = await outils.envoyerPush("ilias", { notification: { title: "t", body: "b" } });
    ok("envoyerPush : un appareil recoit, le jeton mort de l'autre est retire",
       r.parties === 1 && journal.majs.length === 1 && journal.majs[0].cles.join(",") === "jetons.pc",
       JSON.stringify(r) + " " + JSON.stringify(journal.majs));
  }
}

/* ══ ACTE 9 — AUCUN CODE N'ELAGUE SANS LOT SAIN ════════════════════════════
   La table, code par code, lue depuis la vraie fonction. Le premier des deux
   verrous : il est dans jetonMort, le second dans envoyerLot. */
{
  const { outils } = monter(() => lot([succes]));
  const codes = ["messaging/registration-token-not-registered", "messaging/invalid-registration-token",
    "messaging/invalid-recipient", "messaging/mismatched-credential", "messaging/invalid-argument",
    "messaging/authentication-error", "messaging/server-unavailable"];
  const sansLot = codes.filter((c) => outils.jetonMort({ code: c }, false));
  const avecLot = codes.filter((c) => outils.jetonMort({ code: c }, true));
  ok("aucun code ne vaut elagage quand le lot n'a eu aucun succes",
     sansLot.length === 0, sansLot.join(", "));
  ok("avec un lot sain, les cinq codes de jeton mort sont reconnus",
     avecLot.length === 5 && !avecLot.includes("messaging/authentication-error"), avecLot.join(", "));
  ok("oublierJeton n'est plus exportee : un seul endroit elague",
     typeof outils.oublierJeton === "undefined", typeof outils.oublierJeton);
}

/* ══ ACTE 10 — LES DEUX VERROUS SONT BIEN DEUX ═════════════════════════════
   CE CONTROLE-CI LIT LE TEXTE, et il faut le dire franchement : les neuf actes
   ci-dessus EXECUTENT le code, mais ils ne peuvent pas distinguer deux verrous
   redondants d'un seul — c'est le propre d'une redondance. Mesure faite :
   retirer « if (!lotSain) continue; » de envoyerLot laisse les 24 actes verts,
   parce que jetonMort refuse deja. Le second verrou existe pour le jour ou
   quelqu'un desserrera le premier. Il faut donc un controle qui le voie
   disparaitre, et un controle de texte est le seul qui le puisse. */
{
  const { readFile } = await import("node:fs/promises");
  const { sansCommentairesJs } = await import("./sans-commentaires.mjs");
  const oa = sansCommentairesJs(await readFile(join(R, "functions-a-deployer", "outils-admin.js"), "utf8"));
  const corpsLot = oa.slice(oa.indexOf("async function envoyerLot("), oa.indexOf("async function envoyerPush("));
  ok("verrou 1 : jetonMort refuse tout elagage sans lot sain",
     /if\s*\(lotSain !== true\)\s*return false;/.test(oa),
     "c'est le verrou que les actes 2, 3 et 9 mesurent");
  ok("verrou 2 : envoyerLot n'entre meme pas dans l'elagage sans lot sain",
     /if\s*\(!lotSain\)\s*continue;/.test(corpsLot),
     "controle de TEXTE : son retrait ne change rien au comportement, les deux verrous etant redondants");
  ok("une seule fonction du depot parle a Google",
     (oa.match(/getMessaging\(\)/g) || []).length === 1
     && /getMessaging\(\)\.sendEach/.test(corpsLot), "");
}

let ko = 0;
for (const [n, c, d] of v) { if (!c) ko++; console.log(`${c ? "  ok  " : "  KO  "} ${n}${d ? "   [" + d + "]" : ""}`); }
console.log(`\n${v.length - ko}/${v.length} controles passes`);
process.exit(ko ? 1 : 0);
