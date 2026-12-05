/* ══ LA CHAINE D'ALERTE ADMIN DOIT ETRE VERIFIABLE, ET SURTOUT HONNETE ═════
   « Quand quelqu'un ouvre l'app via le lien, je ne recois toujours pas de
   notification. » Trois defauts distincts se cachaient derriere cette phrase,
   et ce controle eprouve les trois :

     1. SEPT ALERTES SANS SECOURS. catalogue-ia.js previent l'administrateur
        sept fois — dont « Alcool ecarte », la seule qui touche a la regle
        fondatrice de l'app. Il ne declarait pas BREVO_API_KEY. Or un secret
        n'arrive dans process.env que si la fonction qui s'en sert le DECLARE :
        le secours par courriel y etait donc muet depuis toujours, et muet
        exactement le jour ou la poussee echoue.

     2. UN REFUS DE GOOGLE NE DECLENCHAIT AUCUN SECOURS. Dans sendToAdmins,
        seul le jeton mort entrait dans la liste du secours. Une cle VAPID
        fausse, un compte de service sans droit, une panne passagere : ni
        poussee, ni courriel, et une trace que personne ne lit.

     3. LE TEST EVIDENT EST UN TEST FAUX. Ouvrir l'app soi-meme sur son PC ne
        peut PAS declencher l'alerte « nouvel utilisateur » : elle ne part qu'a
        la CREATION du document de profil, et une session deja connectee n'en
        cree aucun. Il faut donc un vrai test, et le panneau qui l'offre doit
        survivre au rafraichissement du journal — la premiere version effacait
        son propre verdict a l'instant ou elle l'ecrivait.

   node outils/essai-alerte-admin.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { createServer } from "node:http";
import { readFile, mkdir, writeFile, copyFile, rm } from "node:fs/promises";
import { extname, join } from "node:path";
import { createRequire } from "node:module";
import { RACINE } from "./racine.mjs";
/* Le texte de l'app vient du RECONSTITUEUR (outils/source-app.mjs), pas de
   index.html en direct. Le bloc <script> de index.html est coupe en tranches
   app/*.js, et le reconstitueur les remet a la place exacte de leur balise.
   SANS LUI, CET OUTIL DEVIENT AVEUGLE AU CODE SORTI, et c'est MESURE : le
   05/12/2026, la premiere tranche a fait tomber essai-navigateur de 91/91 a
   90/91, sur un controle dont le motif venait de passer dans la tranche.
   Ma premiere regle « ne lis pas index.html en direct » ne cherchait que
   readFileSync et laissait passer cette forme-ci. */
import { texteApp } from "./source-app.mjs";

const R = RACINE;
const F = join(R, "functions-a-deployer");
const v = [];
const ok = (n, c, d) => v.push([n, !!c, d || ""]);

/* ── 1. TOUT APPELANT DE sendToAdmins DECLARE LE SECRET ─────────────────────
   Controle statique, et c'est le bon outil ici : le defaut n'est visible qu'en
   production, le jour ou la poussee echoue. Personne ne l'aurait trouve a
   l'execution. */
const src = {};
for (const f of ["outils-admin.js", "notif-admin.js", "catalogue-ia.js", "don-notification.js"]) {
  src[f] = await readFile(join(F, f), "utf8");
}
for (const [f, t] of Object.entries(src)) {
  if (f === "outils-admin.js") continue;          // c'est lui qui FOURNIT sendToAdmins
  const appelle = /sendToAdmins\s*\(/.test(t);
  if (!appelle) continue;
  const declare = /secrets:\s*\[[^\]]*BREVO_API_KEY/.test(t);
  ok(`${f} declare BREVO_API_KEY dans secrets`, declare,
     appelle ? `${(t.match(/sendToAdmins\s*\(/g) || []).length} alerte(s)` : "");
}
ok("catalogue-ia garde sa propre cle IA en plus du secours",
   /secrets:\s*\[[^\]]*ANTHROPIC_API_KEY[^\]]*BREVO_API_KEY|secrets:\s*\[[^\]]*BREVO_API_KEY[^\]]*ANTHROPIC_API_KEY/.test(src["catalogue-ia.js"]),
   "ajouter le secours ne doit pas retirer l'existant");

/* ── 2. LE COMPORTEMENT REEL DE sendToAdmins ────────────────────────────────
   On charge le VRAI fichier, pas une copie de sa logique : les deux tests
   tautologiques de cette session ont ete ecrits en re-ecrivant l'expression
   testee, et ils passaient sur du code casse. Ici les modules Firebase sont
   remplaces par des doublures pilotables, et c'est le code livre qui tourne. */
const LAB = join(process.env.TMPDIR || "/tmp", "mago-lab-alerte");
await rm(LAB, { recursive: true, force: true });
await mkdir(join(LAB, "node_modules", "firebase-admin"), { recursive: true });
await copyFile(join(F, "outils-admin.js"), join(LAB, "outils-admin.js"));

const faux = {
  "app.js": `module.exports={getApps:()=>[1],initializeApp:()=>{}};`,
  "firestore.js": `module.exports={
    getFirestore:()=>globalThis.__LAB.db,
    FieldValue:{serverTimestamp:()=>"T",delete:()=>"__EFFACE__"}};`,
  /* sendEach, PAS send. envoyerPush envoyait elle-meme, message par message,
     et decidait d'oublier un jeton sans savoir si le reste du lot etait passe :
     une panne de droits de NOTRE cote effacait donc les appareils du
     fondateur. Elle passe maintenant par envoyerLot, qui n'elague que si au
     moins un envoi du MEME lot a ete accepte. La doublure garde les memes
     fixtures « envoyer(m) » : elle traduit juste un jet en echec de message. */
  "messaging.js": `module.exports={getMessaging:()=>({
    sendEach: async (ms) => {
      const rs = [];
      for (const m of ms) {
        try { await globalThis.__LAB.envoyer(m); rs.push({ success: true }); }
        catch (e) { rs.push({ success: false, error: e }); }
      }
      return { responses: rs,
        successCount: rs.filter((r)=>r.success).length,
        failureCount: rs.filter((r)=>!r.success).length };
    }})};`,
  "auth.js": `module.exports={getAuth:()=>({getUser:(u)=>globalThis.__LAB.user(u)})};`
};
for (const [n, c] of Object.entries(faux)) await writeFile(join(LAB, "node_modules", "firebase-admin", n), c);

/* ══ DES JETONS DE LA LONGUEUR DES VRAIS ══════════════════════════════════
   Depuis le 28/11, jetonsDuDoc ecarte a la lecture ce qui ne peut pas etre un
   jeton FCM — moins de vingt caracteres, ou un espace dedans. C'est le filtre
   qui borne le cout d'un document empoisonne. Les noms courts de ce banc
   (« mort », « vivant », « bon ») tombaient donc tous dans le filtre, et le
   banc mesurait le filtre au lieu de mesurer l'envoi. On garde les noms
   lisibles, et monterLab leur donne la longueur d'un vrai jeton. */
const J = (n) => String(n) + ":APA91b" + "x".repeat(140);

/* `jetons` : le champ « token » historique, un par compte (forme d'avant).
   `appareils` : la carte « jetons » — une entree par appareil (forme neuve).
   Les deux peuvent coexister, et c'est meme le cas NORMAL pour l'appareil qui
   vient d'ecrire : il est a la fois dans « token » et dans sa propre entree.
   `maj` retient les mises a jour : c'est la preuve qu'on retire l'appareil mort
   SANS supprimer le document (qui porte aussi la position et le rayon de zone). */
function monterLab({ admins, jetons, appareils = {}, envoyer, adresses, brevoOk = true }) {
  const efface = [], courriels = [], traces = [], maj = [];
  let trace = null;
  const db = {
    collection(nom) {
      return {
        async get() {
          if (nom === "admins") return { empty: !admins.length, size: admins.length,
            docs: admins.map((id) => ({ id })) };
          return { empty: true, size: 0, docs: [] };
        },
        async add(d) { trace = { ...d }; traces.push(trace);
          return { async update(u) { Object.assign(trace, u); } }; },
        doc(id) {
          return {
            async get() {
              if (nom !== "pushTokens") return { exists: false, data: () => ({}) };
              const carte = {};
              for (const a of (appareils[id] || [])) carte[a.id] = { token: J(a.token), appareil: a.nom || "" };
              const existe = (id in jetons) || !!(appareils[id] || []).length;
              return { exists: existe, data: () => ({ token: jetons[id] ? J(jetons[id]) : jetons[id], jetons: carte }) };
            },
            async update(u) { maj.push({ id, u }); },
            async delete() { efface.push(id); }
          };
        }
      };
    },
    doc: () => ({ async get() { return { exists: false }; } })
  };
  globalThis.__LAB = {
    db, envoyer,
    user: async (u) => ({ email: adresses[u] || "" })
  };
  globalThis.fetch = async (u, o) => { courriels.push(JSON.parse(o.body)); return { ok: brevoOk, status: brevoOk ? 201 : 401 }; };
  process.env.BREVO_API_KEY = "cle-de-labo";
  return { efface, courriels, maj, get trace() { return trace; } };
}

const req = createRequire(join(LAB, "x.js"));
function neuf() { delete req.cache[req.resolve(join(LAB, "outils-admin.js"))]; return req(join(LAB, "outils-admin.js")); }

/* A. Un refus AUTRE que le jeton mort. C'est le cas qui ne declenchait rien. */
{
  const lab = monterLab({
    admins: ["ilias"], jetons: { ilias: "jeton-vivant" },
    adresses: { ilias: "admin@exemple.test" },
    envoyer: async () => { const e = new Error("SenderId mismatch"); e.code = "messaging/mismatched-credential"; throw e; }
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps");
  ok("refus Google (hors jeton mort) : le secours par courriel part", lab.courriels.length === 1 && r.courriel === true,
     `courriels=${lab.courriels.length} courriel=${r.courriel}`);
  ok("refus Google (hors jeton mort) : le jeton n'est PAS efface", lab.efface.length === 0,
     "une panne passagere ne doit pas obliger a tout reactiver a la main");
  ok("le code d'erreur exact est rendu et trace",
     /mismatched-credential/.test((r.echecs || []).join("|")) && /mismatched-credential/.test((lab.trace.echecs || []).join("|")),
     (r.echecs || []).join("|"));
  ok("la trace dit zero poussee et un courriel",
     lab.trace.pousseesEnvoyees === 0 && lab.trace.jetonsTrouves === 1 && lab.trace.courrielEnvoye === true,
     JSON.stringify({ p: lab.trace.pousseesEnvoyees, j: lab.trace.jetonsTrouves, c: lab.trace.courrielEnvoye }));
}

/* B. Le jeton mort : secours ET effacement. */
{
  const lab = monterLab({
    admins: ["ilias"], jetons: { ilias: "jeton-mort" },
    adresses: { ilias: "admin@exemple.test" },
    envoyer: async () => { const e = new Error("not registered"); e.code = "messaging/registration-token-not-registered"; throw e; }
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps");
  ok("jeton mort : le secours part", r.courriel === true && lab.courriels.length === 1, "");
  /* LE DOCUMENT NE DOIT PLUS ETRE SUPPRIME. Il porte aussi la position, le
     rayon de zone et le choix du secours : un seul appareil remplace rendait
     les notifications « pres de toi » muettes pour une raison sans rapport. */
  ok("jeton mort : le document pushTokens SURVIT", lab.efface.length === 0,
     lab.efface.length ? "position et rayon de zone perdus avec lui" : "");
  /* ET RIEN N'EST ELAGUE ICI, VOLONTAIREMENT. Un seul appareil, un seul envoi,
     refuse : aucun envoi du lot n'a abouti. Vu d'ici, c'est indiscernable
     d'une panne de NOTRE cote — API de messagerie desactivee, droits du compte
     de service, mauvais projet — et c'est ainsi qu'un deploiement mal
     configure pouvait effacer les appareils des 169 comptes en une diffusion.
     On ne touche donc a rien. Le cout : une entree morte qui reste. La
     prochaine ouverture de l'app la remplace (meme cle d'appareil), et l'acte
     G ci-dessous montre qu'un jeton mort A COTE d'un jeton vivant est bien
     retire, parce que la, le succes du voisin prouve que c'est le jeton. */
  ok("jeton mort SEUL : rien n'est elague (lot entierement refuse)",
     lab.maj.length === 0, JSON.stringify(lab.maj));
}

/* F. DEUX APPAREILS, DEUX ENVOIS. LE COEUR DE LA PANNE DU 28 NOVEMBRE.
      pushTokens/{uid} ne portait qu'un champ « token », reecrit a chaque
      ouverture de l'app : ouvrir Magofeed sur le PC effacait le jeton de
      l'iPhone, et toutes les alertes suivantes partaient vers le PC. Google
      acceptait, « poussees » valait 1, le journal ecrivait « notification
      envoyee », et l'iPhone ne sonnait plus jamais. */
{
  const recus = [];
  const lab = monterLab({
    admins: ["ilias"],
    jetons: { ilias: "jeton-du-pc" },
    appareils: { ilias: [{ id: "pc1", token: "jeton-du-pc", nom: "Windows \u00B7 Chrome" },
                         { id: "tel1", token: "jeton-de-l-iphone", nom: "iPhone \u00B7 Safari" }] },
    adresses: { ilias: "admin@exemple.test" },
    envoyer: async (m) => { recus.push(m.token); return { name: "ok" }; }
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps", "ilias");
  ok("deux appareils : DEUX envois partent", r.parties === 2 && recus.length === 2, `parties=${r.parties}`);
  ok("deux appareils : l'iPhone est servi lui aussi",
     recus.indexOf(J("jeton-de-l-iphone")) !== -1, recus.join(","));
  ok("un meme jeton present deux fois n'est envoye qu'une fois",
     new Set(recus).size === recus.length, recus.join(","));
  ok("le compte de l'appelant est rendu a part du total",
     r.moi && r.moi.appareils === 2 && r.moi.parties === 2, JSON.stringify(r.moi));
  ok("deux appareils servis : aucun courriel de doublon", lab.courriels.length === 0, "");
}

/* G. UN APPAREIL MORT PARMI DEUX : l'autre recoit, et seule l'entree morte
      disparait. C'est la difference entre « un telephone remplace » et « plus
      aucune notification ». */
{
  const lab = monterLab({
    admins: ["ilias"],
    jetons: {},
    appareils: { ilias: [{ id: "pc1", token: "mort", nom: "Windows \u00B7 Chrome" },
                         { id: "tel1", token: "vivant", nom: "iPhone \u00B7 Safari" }] },
    adresses: { ilias: "admin@exemple.test" },
    envoyer: async (m) => {
      if (m.token === J("mort")) { const e = new Error("gone"); e.code = "messaging/registration-token-not-registered"; throw e; }
      return { name: "ok" };
    }
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps", "ilias");
  ok("un appareil mort sur deux : l'autre recoit quand meme", r.parties === 1, `parties=${r.parties}`);
  ok("un appareil mort sur deux : seule SON entree est retiree",
     lab.maj.length === 1 && lab.maj[0].u["jetons.pc1"] === "__EFFACE__", JSON.stringify(lab.maj));
  ok("un appareil mort sur deux : le document survit", lab.efface.length === 0, "");
  ok("un appareil mort sur deux : pas de courriel, la personne a bien recu",
     r.courriel === false && lab.courriels.length === 0, "");
}

/* H. DEUX ADMINISTRATEURS, UN SEUL SERVI. L'ancien code faisait
      « if (!parties) » : des qu'UN administrateur recevait la poussee, tous
      les autres perdaient leur alerte en silence. */
{
  const lab = monterLab({
    admins: ["ilias", "autre"],
    jetons: { autre: "jeton-de-l-autre" },
    appareils: {},
    adresses: { ilias: "ilias@exemple.test", autre: "autre@exemple.test" },
    envoyer: async () => ({ name: "ok" })
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps", "ilias");
  ok("un admin servi, l'autre non : le courriel part pour celui qui n'a rien",
     r.courriel === true && lab.courriels.length === 1, `courriels=${lab.courriels.length}`);
  ok("le courriel part a la bonne adresse",
     lab.courriels.length === 1 && JSON.stringify(lab.courriels[0]).indexOf("ilias@exemple.test") !== -1,
     "l'ecran annoncait l'adresse de celui qui cliquait, meme quand le courriel partait ailleurs");
  ok("l'appelant sait que SON courriel est parti", r.moi && r.moi.courriel === true, JSON.stringify(r.moi));
  ok("l'appelant sait qu'aucun de ses appareils n'a recu",
     r.moi && r.moi.parties === 0 && r.moi.appareils === 0, JSON.stringify(r.moi));
}

/* I. LA TRACE DIT QU'ELLE EST TERMINEE. Sans ce drapeau, une fonction tuee en
      cours de route laissait une trace a 0/0/false, que le journal lisait
      comme « aucun appareil enregistre » — une conclusion qu'il n'avait aucun
      moyen de tirer. */
{
  const lab = monterLab({
    admins: ["ilias"], jetons: { ilias: "bon" }, adresses: { ilias: "a@b.test" },
    envoyer: async () => ({ name: "ok" })
  });
  await neuf().sendToAdmins("Nouvel utilisateur", "corps", "ilias");
  ok("la trace porte le drapeau « fini »", lab.trace.fini === true, JSON.stringify(lab.trace.fini));
}

/* C. La poussee part : on ne sonne jamais deux fois. */
{
  const lab = monterLab({
    admins: ["ilias"], jetons: { ilias: "bon" },
    adresses: { ilias: "admin@exemple.test" },
    envoyer: async () => ({ name: "ok" })
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps");
  ok("poussee reussie : aucun courriel de doublon", r.parties === 1 && r.courriel === false && lab.courriels.length === 0,
     `parties=${r.parties}`);
  ok("poussee reussie : aucun code d'erreur", (r.echecs || []).length === 0, "");
}

/* D. Aucun administrateur enregistre : rien ne peut partir, et la trace existe
      quand meme. C'est la seule facon de distinguer « 0 jeton » de
      « 0 administrateur », deux reparations differentes. */
{
  const lab = monterLab({ admins: [], jetons: {}, adresses: {}, envoyer: async () => ({}) });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps");
  ok("aucun administrateur : trace ecrite malgre tout",
     !!lab.trace && lab.trace.titre === "Nouvel utilisateur" && r.parties === 0, "");
}

/* E. L'adresse du secours manque : on ne doit pas pretendre avoir ecrit. */
{
  const lab = monterLab({
    admins: ["ilias"], jetons: {}, adresses: { ilias: "" },
    envoyer: async () => ({})
  });
  const r = await neuf().sendToAdmins("Nouvel utilisateur", "corps");
  ok("sans adresse dans Auth : courrielEnvoye reste faux",
     r.courriel === false && lab.courriels.length === 0, "aucune promesse non tenue");
}

/* ── 3. LA FONCTION DE TEST EXISTE, EST GARDEE, ET DECLARE LE SECRET ────── */
{
  const t = src["notif-admin.js"];
  ok("testerAlerteAdmin est exportee", /exports\.testerAlerteAdmin\s*=\s*onCall/.test(t), "");
  const bloc = t.slice(t.indexOf("exports.testerAlerteAdmin"));
  ok("testerAlerteAdmin refuse qui n'est pas administrateur",
     /admins\/\$\{uid\}/.test(bloc) && /permission-denied/.test(bloc), "");
  ok("testerAlerteAdmin declare BREVO_API_KEY", /secrets:\s*\[\s*BREVO_API_KEY\s*\]/.test(bloc), "");
  ok("testerAlerteAdmin passe par le VRAI sendToAdmins", /await sendToAdmins\(/.test(bloc),
     "un test qui emprunte un autre chemin ne prouve rien");
  ok("testerAlerteAdmin distingue admins et jetons",
     /nbAdmins/.test(bloc) && /nbJetons/.test(bloc), "");
  ok("notif-admin.js reste branche dans index.js",
     /require\("\.\/notif-admin"\)/.test(await readFile(join(F, "index.js"), "utf8")), "");
}

/* ── 3bis. L'ENVELOPPE CLIENT, CONTROLEE POUR CE QU'ELLE EST ───────────────
   AVEU UTILE : la partie navigateur ci-dessous REMPLACE fbTesterAlerteAdmin
   par une doublure — il n'y a pas de Firebase dans un essai. Elle ne prouve
   donc RIEN sur la vraie enveloppe, et elle est passee a 37/37 alors que
   celle-ci appelait un « fns » inexistant. C'est ESLint qui l'a attrape, pas
   ce fichier. On controle donc ici ce qu'un essai peut encore controler :
   que l'enveloppe se procure bien son acces aux fonctions, dans la region du
   deploiement, comme les quinze autres appels du fichier. */
{
  const h = texteApp(R);
  const d = h.indexOf("window.fbTesterAlerteAdmin");
  const bloc = d === -1 ? "" : h.slice(d, d + 700);
  ok("fbTesterAlerteAdmin existe cote client", d !== -1, "");
  ok("elle se procure getFunctions au lieu d'un « fns » suppose",
     /var fns = getFunctions\(app, "europe-west1"\)/.test(bloc),
     "l'essai navigateur la remplace : il ne peut pas voir cet oubli");
  ok("elle appelle bien testerAlerteAdmin", /httpsCallable\(fns, "testerAlerteAdmin"/.test(bloc), "");
}

/* ── 4. LE PANNEAU, DANS UNE VRAIE PAGE ─────────────────────────────────────
   On appelle le VRAI renderAlertes, avec le VRAI enchainement test puis
   rafraichissement du journal. C'est ce qui attrape le defaut que la premiere
   version de ce panneau avait : effacer son propre verdict. */
const M = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = createServer(async (q, s) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  try { const b = await readFile(join(R, u)); s.writeHead(200, { "content-type": M[extname(u)] || "application/octet-stream" }); s.end(b); }
  catch { s.writeHead(404); s.end(""); }
});
await new Promise((r) => srv.listen(0, r));
const port = srv.address().port;
const { ouvrirNavigateur } = await import("./navigateur.mjs");
const nav = await ouvrirNavigateur();
const ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, locale: "fr-BE" });
const pg = await ctx.newPage();
const errs = [];
pg.on("pageerror", (e) => errs.push(String(e && e.message).slice(0, 180)));
await pg.route("**/*", (r) => r.request().url().startsWith(`http://127.0.0.1:${port}/`) ? r.continue() : r.abort());
await pg.addInitScript(() => { try { ["magoOnboard", "magoob", "magotuto", "magoCoach"].forEach((k) => localStorage.setItem(k, "1")); } catch (e) {} });
await pg.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "domcontentloaded", timeout: 60000 });
await pg.waitForFunction(() => typeof window.renderAlertes === "function", { timeout: 40000 });

const dom = await pg.evaluate(async () => {
  const out = [];
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  /* TOLERANT PAR CONSTRUCTION. Un controle doit nommer ce qui manque, pas
     mourir dessus : la premiere version de ce fichier plantait sur l'ancien
     code et n'affichait donc AUCUN defaut — exactement le contraire du but. */
  const el = (id) => document.getElementById(id);
  const txtDe = (id) => { const n = el(id); return n ? n.textContent : ""; };
  const cliquer = async (ms) => { const b = el("alertes-test-go"); if (!b) return false;
    b.click(); await attendre(ms); return true; };
  const sortie = () => el("alertes-test-out") || { style: {}, textContent: "" };
  window.isAdmin = true;
  if (!document.getElementById("admin-list")) {
    const d = document.createElement("div"); d.id = "admin-list"; document.body.appendChild(d);
  }
  let lectures = 0;
  window.fbLireAlertesAdmin = async () => { lectures++; await attendre(30);
    return [{ titre: "Test d'alerte Magofeed", corps: "c", at: Date.now(),
              poussees: 0, jetons: 1, courriel: true, echecs: ["messaging/mismatched-credential"] }]; };

  /* Cas 1 : aucun appareil enregistre. */
  /* LES REPONSES DOIVENT AVOIR LA FORME NEUVE. L'ancienne ne distinguait pas
     mes appareils de ceux des autres administrateurs : c'est precisement ce
     que le panneau a maintenant le devoir de separer. Une reponse a l'ancienne
     forme doit, elle, faire dire a l'ecran que le serveur n'est pas deploye —
     c'est le dernier cas de ce bloc. */
  window.fbTesterAlerteAdmin = async () => ({ admins: 1, lectureAdmins: true, jetons: 0, jaiUnJeton: false,
    mesAppareils: [], mesPoussees: 0, mesJetons: 0, monCourriel: false, courriels: 0,
    adresseSecours: "a@b.test", poussees: 0, courriel: true, echecs: [] });
  window.renderAlertes();
  await attendre(200);
  out.push(["le panneau de test est dessine", !!document.getElementById("alertes-test-go"), ""]);
  out.push(["le journal est dans son propre conteneur", !!document.getElementById("alertes-liste"), ""]);
  out.push(["le bouton de test n'est PAS dans le conteneur du journal",
    !!el("alertes-liste") && !!el("alertes-test-go") && !el("alertes-liste").contains(el("alertes-test-go")),
    "sinon il disparait a chaque lecture"]);
  out.push(["le code d'erreur exact apparait dans le journal",
    /mismatched-credential/.test(txtDe("alertes-liste")), ""]);
  out.push(["le panneau previent que le test depuis son PC est faux",
    /navigation priv/i.test(txtDe("alertes-test")), ""]);

  await cliquer(400);
  let o = sortie();
  out.push(["LE VERDICT SURVIT au rafraichissement du journal", o.style.display === "block" && o.textContent.length > 20,
    `display=${o.style.display || "absent"} len=${o.textContent.length}`]);
  out.push(["0 appareil : le verdict dit que c'est MON compte qui n'en a pas",
    /Aucun appareil enregistre pour TON compte/.test(o.textContent), o.textContent.slice(0, 70)]);
  out.push(["0 appareil : il dit d'autoriser sur CET appareil-ci",
    /SUR CET APPAREIL-CI/.test(o.textContent), ""]);
  out.push(["le journal a bien ete relu apres le test", lectures >= 2, `lectures=${lectures}`]);

  /* Cas 2 : la poussee part. Verdict vert, et pas de promesse de courriel. */
  window.fbTesterAlerteAdmin = async () => ({ admins: 1, lectureAdmins: true, jetons: 3, jaiUnJeton: true,
    mesAppareils: ["iPhone \u00B7 Safari", "Windows \u00B7 Chrome"], mesPoussees: 2, mesJetons: 2,
    monCourriel: false, courriels: 0,
    adresseSecours: "a@b.test", poussees: 3, courriel: false, echecs: [] });
  window.renderAlertes(); await attendre(150);
  await cliquer(400); o = sortie();
  out.push(["envoi accepte : verdict vert", o.style.color === "rgb(21, 128, 61)", o.style.color]);
  out.push(["envoi accepte : ne promet aucun e-mail", !/secours envoye/.test(o.textContent), o.textContent.slice(0, 70)]);
  /* LA LIGNE QUI A COUTE DES SEMAINES. Elle disait « le blocage est dans les
     reglages de notification de l'appareil, pas dans l'app » — une affirmation
     que ces chiffres ne contiennent pas, et qui etait fausse le jour ou elle
     s'est affichee. */
  out.push(["envoi accepte : l'ecran n'accuse PLUS les reglages de l'appareil",
    !/pas dans l'app/.test(o.textContent) && !/pas dans l.app/.test(o.textContent), o.textContent.slice(0, 90)]);
  out.push(["envoi accepte : l'ecran dit que ce n'est pas une preuve d'affichage",
    /PAS UNE PREUVE QUE TON TELEPHONE/.test(o.textContent), ""]);
  out.push(["envoi accepte : MES appareils sont nommes",
    /iPhone/.test(o.textContent) && /Windows/.test(o.textContent), ""]);
  out.push(["envoi accepte : les appareils des autres ne sont pas comptes comme miens",
    /2 de tes 2 appareil/.test(o.textContent), o.textContent.slice(0, 70)]);

  /* Cas 3 : la LECTURE de la collection admins a echoue.
     L'ancien ecran affichait « ton compte n'est pas dans la liste des
     administrateurs » — faux par construction, puisque la fonction serveur
     refuse de repondre a qui n'est pas administrateur. Le zero ne voulait
     jamais dire « tu n'en es pas », mais « je n'ai pas pu lire ». */
  window.fbTesterAlerteAdmin = async () => ({ admins: 0, lectureAdmins: false, jetons: 0, jaiUnJeton: false,
    mesAppareils: [], mesPoussees: 0, mesJetons: 0, monCourriel: false, courriels: 0,
    adresseSecours: "", poussees: 0, courriel: false, echecs: [] });
  window.renderAlertes(); await attendre(150);
  await cliquer(400); o = sortie();
  out.push(["lecture impossible : l'ecran ne pretend PAS que je ne suis pas administrateur",
    /pas pu LIRE/.test(o.textContent) && /tu es bien administrateur/.test(o.textContent), o.textContent.slice(0, 80)]);

  /* Cas 4 : refus de Google. Le code exact doit etre montre. */
  window.fbTesterAlerteAdmin = async () => ({ admins: 1, lectureAdmins: true, jetons: 1, jaiUnJeton: true,
    mesAppareils: ["iPhone \u00B7 Safari"], mesPoussees: 0, mesJetons: 1, monCourriel: true, courriels: 1,
    adresseSecours: "a@b.test", poussees: 0, courriel: true, echecs: ["messaging/mismatched-credential"] });
  window.renderAlertes(); await attendre(150);
  await cliquer(400); o = sortie();
  out.push(["refus Google : le code exact est affiche", /mismatched-credential/.test(o.textContent), o.textContent.slice(0, 80)]);
  out.push(["refus Google : le secours est annonce avec l'adresse", /a@b\.test/.test(o.textContent), ""]);

  /* Cas 4bis : le courriel est parti, mais A UN AUTRE administrateur.
     L'ecran annoncait quand meme l'adresse de celui qui cliquait : il
     fouillait ses indesirables pour un message qui n'y etait pas. */
  window.fbTesterAlerteAdmin = async () => ({ admins: 2, lectureAdmins: true, jetons: 1, jaiUnJeton: false,
    mesAppareils: [], mesPoussees: 0, mesJetons: 0, monCourriel: false, courriels: 1,
    adresseSecours: "a@b.test", poussees: 0, courriel: true, echecs: [] });
  window.renderAlertes(); await attendre(150);
  await cliquer(400); o = sortie();
  out.push(["courriel parti ailleurs : l'ecran ne donne PAS mon adresse",
    !/a@b\.test/.test(o.textContent) && /AUTRE administrateur/.test(o.textContent), o.textContent.slice(0, 90)]);

  /* Cas 4ter : l'ANCIENNE fonction repond encore. L'ecran doit dire qu'il
     manque le deploiement, et non interpreter ses chiffres comme s'ils
     parlaient de moi. */
  window.fbTesterAlerteAdmin = async () => ({ admins: 1, jetons: 1, jaiUnJeton: true,
    adresseSecours: "a@b.test", poussees: 1, courriel: false, echecs: [] });
  window.renderAlertes(); await attendre(150);
  await cliquer(400); o = sortie();
  out.push(["ancienne fonction : l'ecran dit que le serveur n'est pas deploye",
    /pas encore deployee/.test(o.textContent), o.textContent.slice(0, 70)]);

  /* Cas 4quater : LE JOURNAL. Cinq lignes, cinq etats, et aucun qui promette
     un affichage que personne n'a constate.

     L'ECRAN NE DEVINE PLUS. Il lisait deux compteurs et en tirait une cause :
     « jetons > 0, poussees 0 » voulait dire « Google a refuse ». Or l'appel de
     la diffusion de zone passait le nombre de comptes de TOUTE la base en
     « jetons » (169 en production), donc la sortie la plus frequente d'une
     chasse — personne dans sa zone, aucun appel a Google — s'affichait « envoi
     refuse par Google ». Le serveur dit maintenant lequel des cas s'est
     produit, et les lignes sans le champ sont nommees comme anciennes au lieu
     de servir a conclure. */
  window.fbLireAlertesAdmin = async () => { lectures++; await attendre(10);
    return [{ titre: "acceptee", corps: "", at: Date.now(), poussees: 2, jetons: 2, courriel: false, fini: true, envoi: "accepte", echecs: [] },
            { titre: "refusee", corps: "", at: Date.now(), poussees: 0, jetons: 1, courriel: false, fini: true, envoi: "refuse", echecs: ["x"] },
            { titre: "rien a envoyer", corps: "Personne dans sa zone", at: Date.now(), poussees: 0, jetons: 169, courriel: false, fini: true, envoi: "rien-tente", echecs: [] },
            { titre: "liste illisible", corps: "", at: Date.now(), poussees: 0, jetons: 0, courriel: false, fini: true, envoi: "illisible", echecs: [] },
            { titre: "sans cle brevo", corps: "", at: Date.now(), poussees: 0, jetons: 1, courriel: false, fini: true, envoi: "refuse", secours: "sans-cle", echecs: ["x"] },
            { titre: "sans adresse", corps: "", at: Date.now(), poussees: 0, jetons: 1, courriel: false, fini: true, envoi: "refuse", secours: "sans-adresse", echecs: ["x"] },
            { titre: "ancienne ligne", corps: "", at: Date.now(), poussees: 0, jetons: 0, courriel: false, fini: false, envoi: "", echecs: [] },
            /* LES TROIS ETATS AJOUTES LE 28/11 AU SOIR. « rien-tente »
               recouvrait deux pannes incomparables et renvoyait a « la ligne
               au-dessus », qui est le corps de l'alerte et ne contient aucune
               raison ; et une trace tuee en cours de route s'affichait comme
               une vieille version du serveur. */
            { titre: "aucun appareil admin", corps: "Clement vient d'arriver", at: Date.now(), poussees: 0, jetons: 0, courriel: false, fini: true, envoi: "sans-appareil", secours: "sans-cle", echecs: [] },
            /* Le TITRE de la ligne est affiche lui aussi : il ne doit pas
               contenir les mots que le controle cherche a bannir de l'ecran,
               sinon le controle se mesure lui-meme. */
            { titre: "aucun administrateur", corps: "Clement vient d'arriver", at: Date.now(), poussees: 0, jetons: 0, courriel: false, fini: true, envoi: "sans-admin", echecs: [] },
            /* LA LISTE LUE, LES APPAREILS NON. Le serveur ne peut alors PAS
               affirmer que personne n'a d'appareil : la boucle qui les lit
               vivait dans le meme try que la lecture de la liste, et son echec
               sortait « sans-appareil », avec un geste a faire sur un
               telephone qui n'avait peut-etre rien. */
            { titre: "appareils illisibles", corps: "Clement vient d'arriver", at: Date.now(), poussees: 0, jetons: 0, courriel: false, fini: true, envoi: "appareils-illisibles", echecs: [] },
            /* DEUX LIGNES « en-cours », ET C'EST L'AGE QUI LES SEPARE. La
               branche concluait « la fonction n'est jamais arrivee au bout »
               sans jamais regarder l'heure : une alerte partie a l'instant
               s'affichait donc comme une panne. */
            { titre: "fonction tuee", corps: "Clement vient d'arriver", at: Date.now() - 3600000, poussees: 0, jetons: 0, courriel: false, fini: false, envoi: "en-cours", echecs: [] },
            { titre: "envoi tout frais", corps: "Clement vient d'arriver", at: Date.now(), poussees: 0, jetons: 0, courriel: false, fini: false, envoi: "en-cours", echecs: [] },
            /* HORLOGE DU TELEPHONE EN AVANCE SUR LE SERVEUR : age negatif. Il
               doit compter comme « pas frais », sinon on troque un faux rouge
               contre un faux vert — une fonction vraiment morte passerait pour
               un envoi en cours, pour toujours. */
            { titre: "horloge en avance", corps: "Clement vient d'arriver", at: Date.now() + 7200000, poussees: 0, jetons: 0, courriel: false, fini: false, envoi: "en-cours", echecs: [] }]; };
  window.renderAlertes(); await attendre(200);
  const jrn = txtDe("alertes-liste");
  out.push(["le journal ne dit plus « notification envoyee »", !/notification envoy/.test(jrn), jrn.slice(0, 80)]);
  out.push(["le journal dit « envoi accepte par Google »", /envoi accept\u00E9 par Google/.test(jrn), ""]);
  /* LA LIGNE LA PLUS FREQUENTE D'UNE CHASSE. 169 comptes lus, zero envoi
     volontaire : l'ecran n'a pas le droit de parler de Google. */
  out.push(["« rien a envoyer » n'accuse PAS Google, meme avec 169 comptes lus",
    /aucun envoi tent\u00E9/.test(jrn), jrn.slice(0, 120)]);
  /* TROIS lignes « refuse » dans ce jeu d'essai, et AUCUNE pour la ligne
     « rien a envoyer » : c'est ca qu'on mesure. Avant le correctif, cette
     derniere tombait dans la branche « envoi refuse par Google » avec ses 169
     comptes lus, et envoyait chercher une panne chez Google qui n'existait pas. */
  out.push(["« Google a refuse » n'apparait QUE sur les lignes refusees",
    (jrn.match(/Google a refus\u00E9 tous les envois/g) || []).length === 3,
    `${(jrn.match(/Google a refus\u00E9 tous les envois/g) || []).length} fois sur 3 lignes refusees`]);
  out.push(["« liste illisible » est dit, et pas confondu avec « aucun appareil »",
    /n'a pas pu LIRE la liste/.test(jrn), ""]);
  out.push(["une trace d'avant le correctif est nommee comme telle, sans conclusion",
    /version du serveur ant\u00E9rieure/.test(jrn), ""]);
  /* ══ LA PANNE DU 28 NOVEMBRE A RETROUVE SON NOM ═══════════════════════════
     Le journal disait avant « aucun appareil enregistre » en rouge : la verite,
     et le geste a faire. Le correctif l'avait remplace par « aucun envoi tente
     — la raison est dans la ligne au-dessus », en gris, c'est-a-dire de la
     couleur du calme, et la ligne au-dessus ne contient aucune raison. */
  out.push(["« aucun appareil admin » est NOMME, avec un geste qui REPARE",
    /n'a trouv\u00E9 aucun appareil enregistr\u00E9/.test(jrn)
    && /\u00E9teins les notifications puis rallume-les/.test(jrn),
    jrn.slice(0, 60)]);
  /* « rallume tes notifications » NE REPARE RIEN dans ce cas-la : l'interrupteur
     est deja sur ON, c'est le serveur qui n'a trouve aucun appareil. Le seul
     geste qui redemande un jeton est d'eteindre PUIS de rallumer. */
  out.push(["et il ne dit plus « rallume », qui ne repare rien quand c'est deja allume",
    !/\u2014 rallume tes notifications/.test(jrn), ""]);
  out.push(["« aucun administrateur » est distingue de « aucun appareil », sans nommer de collection",
    /aucun compte n'est enregistr\u00E9 comme administrateur/.test(jrn)
    && !/collection admins/.test(jrn), ""]);
  /* ON NE PRESCRIT RIEN QUAND ON NE SAIT PAS. La liste lue, les appareils non :
     l'ecran doit le dire, et dire qu'il n'y a rien a faire sur le telephone. */
  out.push(["« appareils illisibles » est dit, et ne prescrit aucun geste inutile",
    /ne sait donc PAS s'il y en a/.test(jrn)
    && /rien \u00E0 faire sur le t\u00E9l\u00E9phone/.test(jrn), ""]);
  /* UNE FONCTION TUEE EN COURS DE ROUTE N'EST PAS UNE VIEILLE VERSION. La
     trace nait maintenant avec envoi:"en-cours", justement pour que ce cas-la
     ait un nom au lieu d'une note de version. */
  out.push(["une fonction tuee en cours de route est dite comme telle",
    /n'est jamais arriv\u00E9e au bout/.test(jrn), ""]);
  /* ET UNE LIGNE FRAICHE N'EST PAS UNE PANNE. Trois lignes « en-cours » dans ce
     jeu d'essai : une d'il y a une heure, une de maintenant, une datee du
     futur. Seule celle de maintenant a le droit de dire « en cours » ; les deux
     autres sont des pannes. Si l'age n'etait pas regarde, on aurait trois
     pannes ; s'il etait regarde sans borner le negatif, on en aurait une. */
  out.push(["une ligne « en-cours » toute fraiche n'est PAS declaree morte",
    /envoi en cours/.test(jrn), ""]);
  out.push(["et une horloge en avance ne fait pas passer une panne pour un envoi en cours",
    (jrn.match(/n'est jamais arriv\u00E9e au bout/g) || []).length === 2
    && (jrn.match(/envoi en cours/g) || []).length === 1,
    (jrn.match(/n'est jamais arriv\u00E9e au bout/g) || []).length + " panne(s) et "
    + (jrn.match(/envoi en cours/g) || []).length + " en cours — attendu 2 et 1"]);
  out.push(["et elle n'est PAS presentee comme une vieille version du serveur",
    (jrn.match(/version du serveur ant\u00E9rieure/g) || []).length === 1,
    `${(jrn.match(/version du serveur ant\u00E9rieure/g) || []).length} fois — une seule ligne de ce jeu d'essai est vraiment ancienne`]);
  out.push(["le journal ne renvoie plus « a la ligne au-dessus » pour la panne du 28/11",
    (jrn.match(/la raison est dans la ligne au-dessus/g) || []).length === 1,
    `${(jrn.match(/la raison est dans la ligne au-dessus/g) || []).length} fois — seule la sortie volontaire d'une chasse a le droit de le dire`]);
  /* DEUX PANNES DIFFERENTES, DEUX REPARATIONS DIFFERENTES. Elles donnaient la
     meme ligne : « envoi refuse par Google », sans dire pourquoi le secours
     n'avait pas pris le relais. */
  out.push(["le journal distingue « pas de cle Brevo » de « pas d'adresse »",
    /cl\u00E9 Brevo n'est pas dans l'environnement/.test(jrn) && /aucune adresse sur ce compte/.test(jrn),
    jrn.slice(0, 100)]);
  out.push(["et il ne revele AUCUNE adresse e-mail",
    !/@/.test(jrn), "le journal ne doit jamais ecrire l'adresse de quiconque"]);
  out.push(["le journal n'invente plus « envoi interrompu avant la fin »",
    !/envoi interrompu avant la fin/.test(jrn),
    "ce texte s'affichait sur CHAQUE trace de chasse : seul sendToAdmins posait « fini »"]);

  /* Cas 5 : fonction pas deployee. Il doit lire quoi deployer, pas un code. */
  window.fbTesterAlerteAdmin = async () => { const e = new Error("not found"); e.code = "functions/not-found"; throw e; };
  window.renderAlertes(); await attendre(150);
  await cliquer(400); o = sortie();
  out.push(["pas deployee : on nomme le fichier a deployer", /notif-admin\.js/.test(o.textContent), o.textContent.slice(0, 80)]);
  out.push(["le bouton redevient cliquable apres un echec",
    !!el("alertes-test-go") && el("alertes-test-go").disabled === false, ""]);

  /* Zero emoji dans tout ce qui a ete dessine. */
  const txt = txtDe("admin-alertes");
  out.push(["aucun emoji dans le panneau",
    !/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u.test(txt), ""]);
  return out;
});
dom.forEach((x) => v.push(x));

/* ── 5. LE DIAGNOSTIC DES NOTIFICATIONS, DANS LA MEME PAGE ─────────────────
   L'ECRAN QU'IL OUVRE QUAND RIEN N'ARRIVE. Il affichait « Jeton push actif —
   serveur: oui » alors que le jeton enregistre etait celui d'un AUTRE
   appareil : le PC ouvert la veille. Il ne pouvait donc pas nommer la seule
   cause vraie, et son verdict concluait « tout est bon cote telephone ».
   On appelle le VRAI runNotifDiagnostic, avec une doublure de fbGetMyPushDoc,
   et on lit ce que l'ecran dit. */
/* LA PERMISSION EST ACCORDEE POUR DE VRAI, pas simulee : le verdict du
   diagnostic s'arrete a la premiere cause qui bloque, et sans permission il
   ne depasse jamais « Autorise les notifications » — l'essai n'aurait alors
   rien controle du tout. */
await ctx.grantPermissions(["notifications"], { origin: `http://127.0.0.1:${port}` });
/* ET ON VERIFIE QUE LA PERMISSION A VRAIMENT ETE ACCORDEE. Le 28/11 au soir,
   trois controles sont tombes en CI et pas en local : le navigateur du runner
   etait le « Chromium Headless Shell », qui n'implemente pas l'API des
   permissions — grantPermissions n'y faisait rien, en silence, et le
   diagnostic s'arretait a « Autorise les notifications » sans jamais atteindre
   les branches eprouvees plus bas. Trois echecs sans rapport apparent, et on
   cherche le defaut dans l'application. Un seul controle, ici, nomme la cause. */
{
  const { permissionAccordee } = await import("./navigateur.mjs");
  ok("la permission des notifications est vraiment accordee dans ce navigateur",
     await permissionAccordee(pg),
     "sinon le diagnostic s'arrete avant les branches eprouvees ci-dessous : "
     + "lance avec le VRAI Chromium, pas le « headless shell »");
}
const diag = await pg.evaluate(async () => {
  const out = [];
  const attendre = (ms) => new Promise((r) => setTimeout(r, ms));
  const txt = () => { const n = document.getElementById("notif-diag"); return n ? n.textContent : ""; };
  if (typeof window.runNotifDiagnostic !== "function") {
    out.push(["runNotifDiagnostic existe", false, "fonction absente"]);
    return out;
  }
  out.push(["runNotifDiagnostic existe", true, ""]);
  window._pushToken = "jeton-de-ce-telephone";
  window.isAdmin = false;
  window.fbGetMyHuntsInfo = async () => ({ mineTotal: 0, mineWithPos: 0, totalHunts: 0 });

  /* Cas A : le serveur connait deux appareils, et CELUI-CI n'en fait pas
     partie. C'est litteralement ce qu'a vecu le fondateur. */
  window.fbGetMyPushDoc = async () => ({ exists: true, uid: "u", hasToken: true,
    appareils: [{ nom: "Windows \u00B7 Chrome", actuel: false }, { nom: "iPad \u00B7 Safari", actuel: false }],
    lat: 50.85, lng: 4.35, updatedAt: 1 });
  await window.runNotifDiagnostic(); await attendre(120);
  let s = txt();
  out.push(["ce telephone absent de la liste : l'ecran le NOMME",
    /mais PAS celui-ci/.test(s), s.slice(0, 120)]);
  out.push(["ce telephone absent : l'ecran ne dit PAS que tout est bon",
    !/Tout est bon c/.test(s), ""]);
  out.push(["ce telephone absent : les appareils connus sont listes",
    /Windows/.test(s) && /iPad/.test(s), ""]);

  /* Cas B : ce telephone EST inscrit, avec un autre a cote. */
  window.fbGetMyPushDoc = async () => ({ exists: true, uid: "u", hasToken: true,
    appareils: [{ nom: "Windows \u00B7 Chrome", actuel: false }, { nom: "iPhone \u00B7 Safari", actuel: true }],
    lat: 50.85, lng: 4.35, updatedAt: 1 });
  await window.runNotifDiagnostic(); await attendre(120);
  s = txt();
  out.push(["ce telephone inscrit : l'ecran ne crie plus au blocage",
    !/mais PAS celui-ci/.test(s), s.slice(0, 120)]);
  out.push(["ce telephone inscrit : il est marque « celui-ci »",
    /celui-ci\)/.test(s), s.slice(0, 160)]);

  /* Cas C : aucun appareil cote serveur, et une reponse a l'ANCIENNE forme
     (sans la liste). L'ecran ne doit pas s'effondrer ni inventer. */
  window.fbGetMyPushDoc = async () => ({ exists: true, uid: "u", hasToken: true, lat: 50.85, lng: 4.35, updatedAt: 1 });
  await window.runNotifDiagnostic(); await attendre(120);
  s = txt();
  out.push(["reponse a l'ancienne forme : l'ecran s'affiche quand meme", s.length > 50, String(s.length)]);
  out.push(["reponse a l'ancienne forme : aucun blocage invente",
    !/mais PAS celui-ci/.test(s), s.slice(0, 120)]);

  /* ══ LE VERDICT VERT NE RENVOIE PLUS A UN ECRAN QUI N'EXISTE PAS ═════════
     Le diagnostic vit dans la feuille « Je ne recois rien », ouverte a TOUT LE
     MONDE : aucun garde isAdmin sur runNotifDiagnostic. Son verdict vert se
     terminait par « le journal des alertes dit ce que le serveur a fait —
     envoie-moi cette capture et celle du journal ». Une personne qui n'est pas
     administratrice n'a aucun journal : renderAlertes commence par
     « if(!isAdmin)return; » et la regle Firestore refuse la lecture de
     alertesAdmin. On lui demandait la capture d'un ecran inexistant au moment
     precis ou elle est bloquee. */
  window.fbGetMyPushDoc = async () => ({ exists: true, uid: "u", hasToken: true,
    appareils: [{ nom: "iPhone \u00B7 Safari", actuel: true }],
    lat: 50.85, lng: 4.35, updatedAt: 1 });
  window.isAdmin = false;
  await window.runNotifDiagnostic(); await attendre(150);
  const vNon = txt();
  out.push(["verdict vert : on ne renvoie PAS un non-admin vers le journal",
    !/journal des alertes/i.test(vNon), vNon.slice(-160)]);
  out.push(["verdict vert : on lui demande quand meme sa capture",
    /envoie-moi cette capture/i.test(vNon), vNon.slice(-120)]);
  window.isAdmin = true;
  await window.runNotifDiagnostic(); await attendre(150);
  const vAdm = txt();
  out.push(["verdict vert : l'administrateur, LUI, est renvoye au journal",
    /journal des alertes/i.test(vAdm), vAdm.slice(-160)]);

  /* ══ LE BOUTON « TESTER LA NOTIFICATION » ════════════════════════════════
     index.html est en ligne avant les fonctions. La fonction sendTestPush
     DEPLOYEE rend « { ok: true } » tout court : ni « appareils », ni
     « parties ». Le client faisait Number(undefined)||0 et AFFIRMAIT ce zero :
     « Google a accepte l'envoi pour 0 de tes 0 appareil », avec le son de
     victoire. Une acceptation pour zero appareil n'existe pas, et « 0
     appareil » est exactement la phrase qui fait croire a quelqu'un que son
     telephone n'est pas inscrit. */
  const toasts = [];
  const vraiToast = window.toast;
  window.toast = function (t) { toasts.push(String(t)); };
  window._pushToken = "jeton-de-ce-telephone";

  toasts.length = 0;
  window.fbTestPush = async () => ({ ok: true });                       // serveur deploye
  window.settingsTestPush(); await attendre(150);
  out.push(["bouton test, ancien serveur : aucun « 0 de tes 0 appareil »",
    !/0 de tes 0/.test(toasts.join(" | ")), toasts.join(" | ").slice(0, 140)]);
  out.push(["bouton test, ancien serveur : il dit que le compte n'est pas deploye",
    /n'est pas encore d\u00E9ploy\u00E9e/.test(toasts.join(" | ")), toasts.join(" | ").slice(0, 160)]);

  toasts.length = 0;
  window.fbTestPush = async () => ({ ok: true, appareils: 1, parties: 1, echecs: [] });
  window.settingsTestPush(); await attendre(150);
  out.push(["bouton test, un seul appareil : le francais est correct",
    /ton seul appareil enregistr/.test(toasts.join(" | ")) && !/de tes 1/.test(toasts.join(" | ")),
    toasts.join(" | ").slice(0, 140)]);

  toasts.length = 0;
  window.fbTestPush = async () => ({ ok: true, appareils: 3, parties: 2, echecs: [] });
  window.settingsTestPush(); await attendre(150);
  out.push(["bouton test, trois appareils : le compte exact est dit",
    /pour 2 de tes 3 appareils/.test(toasts.join(" | ")), toasts.join(" | ").slice(0, 140)]);


  /* ══ LA BRANCHE QUI PART VRAIMENT, ET QUE RIEN NE TENAIT ══════════════════
     CE QUE J'AI TROUVE EN VERIFIANT LE CONSTAT 14 DE LA RELECTURE. Elle disait
     que l'acte « bouton test, zero appareil annonce » ci-dessus eprouve une
     branche INATTEIGNABLE : notifications-push.js, sendTestPush, fait
     « if (!r.appareils) return { ok: false, reason: "no-token" } » et ne
     renvoie donc JAMAIS un « ok: true » avec zero appareil. Verifie, c'est
     exact.
     Mais la branche reellement atteignable — « no-token » — disait « Active
     d'abord les notifications », alors que l'interrupteur est deja sur ON, que
     la permission est deja accordee, et que c'est pour cela que la personne
     vient d'appuyer sur le bouton. C'est le mensonge du 28 novembre par la
     meme porte : prescrire un geste deja fait, qui ne repare rien. Et AUCUN
     garde-fou ne la touchait (grep « no-token » sur outils/ : rien).
     Donc : la branche morte avait le bon texte et un controle, la branche
     vivante avait le mauvais texte et aucun controle. Les deux sont ici. */
  toasts.length = 0;
  window.fbTestPush = async () => ({ ok: false, reason: "no-token", appareils: 0, parties: 0 });
  window.settingsTestPush(); await attendre(150);
  {
    const t = toasts.join(" | ");
    out.push(["bouton test, aucun appareil enregistre : le geste prescrit REPARE",
      /éteins les notifications puis rallume-les/i.test(t), t.slice(0, 190)]);
    out.push(["et il ne dit plus « active d'abord », qui est deja fait et ne repare rien",
      !/Active d'abord les notifications/.test(t), t.slice(0, 190)]);
  }

  toasts.length = 0;
  window.fbTestPush = async () => ({ ok: false, reason: "stale-token", appareils: 1, parties: 0 });
  window.settingsTestPush(); await attendre(150);
  {
    const t = toasts.join(" | ");
    out.push(["bouton test, jeton expire : le geste prescrit REPARE aussi",
      /éteins les notifications puis rallume-les/i.test(t) && !/réactive les notifications/i.test(t),
      t.slice(0, 190)]);
  }

  /* ET LE CAS « ok: true » AVEC ZERO APPAREIL RESTE EPROUVE, en sachant ce
     qu'il vaut : c'est une branche defensive que le serveur d'aujourd'hui
     n'atteint pas. On le dit, au lieu de laisser croire qu'elle couvre le cas
     reel — qui est celui juste au-dessus. */
  toasts.length = 0;
  window.fbTestPush = async () => ({ ok: true, appareils: 0, parties: 0, echecs: [] });
  window.settingsTestPush(); await attendre(150);
  out.push(["bouton test, zero appareil annonce : on dit quoi faire, pas « accepte pour 0 »",
    /AUCUN appareil/.test(toasts.join(" | ")) && /rallume les notifications/i.test(toasts.join(" | ")),
    toasts.join(" | ").slice(0, 160)]);

  /* ══ ET LE RETOUR ANTICIPE, QUI PART AVANT LE SERVEUR ════════════════════
     CE QUE CE CONTROLE NE POUVAIT PAS VOIR. Il pose window._pushToken juste
     au-dessus, pour atteindre l'appel au serveur — et il sautait donc la
     PREMIERE ligne de settingsTestPush, qui rend la main sans rien demander
     quand ce telephone n'a pas de jeton en memoire. C'est le cas le plus
     frequent de la panne du 28 novembre, et il disait « Active d'abord les
     notifications » : un geste deja fait. Trouve en comparant le fichier SERVI
     au fichier du depot, pas en relisant le code. */
  toasts.length = 0;
  const sauveJeton = window._pushToken;
  window._pushToken = null;
  window.settingsTestPush(); await attendre(120);
  {
    const t = toasts.join(" | ");
    out.push(["bouton test SANS jeton en memoire : le geste prescrit REPARE",
      /éteins les notifications puis rallume-les/i.test(t)
      && !/Active d'abord les notifications/.test(t), t.slice(0, 190)]);
    out.push(["et il ne pretend pas avoir interroge le serveur",
      !/Google a accept/.test(t) && !/Envoi du test/.test(t), t.slice(0, 190)]);
  }
  window._pushToken = sauveJeton;
  out.push(["aucun toast du bouton test ne promet qu'une notification s'affichera",
    !/la notification devrait arriver/i.test(toasts.join(" | ")), ""]);

  /* ══ LES DEUX PHRASES DU REFUS SERVEUR, QUE RIEN NE TENAIT ════════════════
     CE QUE LA RELECTURE DU 29/11 A MESURE. Le chemin « refus » de _ecrirePush
     — celui pour lequel ce lot a ecrit deux messages d'ecran — n'etait execute
     par AUCUN garde-fou. Et l'une de ces phrases disait litteralement le
     contraire de ce qu'elle voulait dire : apres « le serveur a refuse
     d'enregistrer ce telephone », « Ce n'est pas ton telephone » se lit au
     premier degre comme « l'appareil que tu tiens n'est pas le tien ». Elle a
     ete corrigee en « La panne n'est pas sur ton telephone », et plus rien ne
     la tenait : une reecriture future pouvait la reperdre en silence.

     CE QUI COMPTE DANS CES DEUX PHRASES, et c'est ce qu'on affirme ici :
     1. elles disent que le refus vient du SERVEUR, pas du telephone ;
     2. elles disent que reessayer n'y changera rien — parce que c'est vrai :
        un refus de droits ne se repare pas en attendant ;
     3. elles ne promettent donc PAS de rattrapage au prochain demarrage ;
     4. et la phrase de l'extinction dit qu'on peut encore recevoir des
        notifications, puisque le serveur n'a pas enregistre la coupure.
     On verifie aussi le cas SYMETRIQUE — une panne de reseau, pas un refus —
     qui doit, lui, promettre le rattrapage. Sans ce second cas, le controle ne
     distinguerait pas les deux pannes et ne mesurerait presque rien. */
  const sauveEnable = window.fbEnablePush, sauveDisable = window.fbDisablePush;

  /* L'INTERRUPTION DOIT PARTIR D'ARRET, sinon togglePush prend la branche de
     l'EXTINCTION et on mesure l'autre phrase. Premiere version de ce controle :
     il rendait « Notifications desactivees » et deux assertions tombaient — sur
     un code parfaitement correct. */
  toasts.length = 0;
  window.setPushWanted(false);
  window.fbEnablePush = async () => ({ ok: false, reason: "refus" });
  window.togglePush(); await attendre(250);
  {
    const t = toasts.join(" | ");
    out.push(["allumage refuse par le serveur : la panne n'est pas imputee au telephone",
      /serveur a refus/i.test(t) && /panne n'est pas sur ton téléphone/.test(t), t.slice(0, 170)]);
    out.push(["allumage refuse : il ne dit pas « ce n'est pas ton telephone », qui dit le contraire",
      !/Ce n'est pas ton téléphone/.test(t), t.slice(0, 170)]);
    out.push(["allumage refuse : il dit que reessayer n'y changera rien, et ne promet aucun rattrapage",
      /réessayer n'y changera rien/.test(t)
      && !/prochain démarrage/.test(t) && !/Réessaie dans un instant/.test(t), t.slice(0, 170)]);
  }

  toasts.length = 0;
  window.fbDisablePush = async () => ({ ok: false, reason: "refus" });
  window.setPushWanted(true);
  window.togglePush(); await attendre(250);
  {
    const t = toasts.join(" | ");
    out.push(["extinction refusee par le serveur : elle dit que des notifications peuvent encore arriver",
      /peuvent encore arriver/.test(t) && /réessayer n'y changera rien/.test(t), t.slice(0, 200)]);
    out.push(["extinction refusee : elle ne promet pas de rattrapage au prochain demarrage",
      !/prochain démarrage/.test(t), t.slice(0, 200)]);
  }

  /* ET LE CAS SYMETRIQUE : une panne de RESEAU, elle, se repare en reessayant,
     et l'ecran a le droit de le promettre. C'est ce qui separe les deux. */
  toasts.length = 0;
  window.fbDisablePush = async () => ({ ok: false, reason: "reseau" });
  window.setPushWanted(true);
  window.togglePush(); await attendre(250);
  {
    const t = toasts.join(" | ");
    out.push(["extinction coupee par le RESEAU : la, le rattrapage est promis",
      /prochain démarrage/.test(t) && !/réessayer n'y changera rien/.test(t), t.slice(0, 200)]);
  }
  window.fbEnablePush = sauveEnable;
  window.fbDisablePush = sauveDisable;
  window.toast = vraiToast;

  out.push(["aucun emoji dans le diagnostic",
    !/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u.test(s), ""]);
  const p = document.getElementById("notif-diag"); if (p) p.remove();
  return out;
});
diag.forEach((x) => v.push(x));

ok("aucune erreur JavaScript dans la page", errs.length === 0, errs.join(" | "));

await nav.close(); await new Promise((r) => srv.close(r));
await rm(LAB, { recursive: true, force: true });

let ko = 0;
for (const [n, c, d] of v) { if (!c) ko++; console.log(`${c ? "  ok  " : "  KO  "} ${n}${d ? "   [" + d + "]" : ""}`); }
console.log(`\n${v.length - ko}/${v.length} controles passes`);
process.exit(ko ? 1 : 0);
