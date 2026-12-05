/* ══ UNE POUSSEE PARTIE N'EST PAS UNE POUSSEE VUE ══════════════════════════
   Le 28/11/2026, le journal des alertes affichait « notification envoyee »
   pour deux vrais arrivants, le test de bout en bout affichait « La poussee
   est partie (1) » en vert, et le telephone du fondateur ne sonnait pas.
   Tout etait vrai : FCM avait bien accepte le message. Personne ne l'affichait.

   DEUX DEFAUTS, ET IL FALLAIT LES DEUX POUR PRODUIRE CE SILENCE :

   1. sendToAdmins envoyait { token, webpush: { notification: {...} } } et RIEN
      d'autre — pas de « notification » de premier niveau, contrairement a
      prevenir() et pushToUser() qui, elles, arrivent. C'etait la seule famille
      d'alertes construite ainsi, et la seule jamais recue.

   2. sw.js lisait « data.notification || data.data », puis sortait sans rien
      afficher quand les deux manquaient, sur un commentaire faux : « payload
      notification natif : deja affiche par le navigateur ». Aucun navigateur
      n'affiche un message pousse tout seul. Et une poussee qui n'affiche rien
      est une poussee silencieuse : Safari et Chrome finissent par retirer
      l'abonnement, donc plus rien n'arrive et rien ne le dit.

   Ce fichier eprouve le VRAI gestionnaire push de sw.js, extrait du fichier
   livre, contre les formes de message reellement envoyees par le serveur.

   node outils/essai-poussee-forme.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { sansCommentairesJs, sansCommentairesHtml, nettoyageFiable, REPERES_NOTIFS } from "./sans-commentaires.mjs";
/* Le texte de l'app vient du RECONSTITUEUR (outils/source-app.mjs), pas de
   index.html en direct. Le bloc <script> de index.html est coupe en tranches
   app/*.js, et le reconstitueur les remet a la place exacte de leur balise.
   SANS LUI, CET OUTIL DEVIENT AVEUGLE AU CODE SORTI, et c'est MESURE : le
   05/12/2026, la premiere tranche a fait tomber essai-navigateur de 91/91 a
   90/91, sur un controle dont le motif venait de passer dans la tranche.
   Ma premiere regle « ne lis pas index.html en direct » ne cherchait que
   readFileSync et laissait passer cette forme-ci. */
import { texteApp } from "./source-app.mjs";

/* LA RACINE EST DEDUITE DE L'EMPLACEMENT DE CE FICHIER, PAS ECRITE EN DUR.
   Elle valait « /home/user/magofeed » : ce controle ne pouvait donc tourner
   que sur une seule machine, ce qui explique en partie qu'il n'ait jamais ete
   branche au deploiement. */
const R = fileURLToPath(new URL("..", import.meta.url));
const F = join(R, "functions-a-deployer");
const v = [];
const ok = (n, c, d) => v.push([n, !!c, d || ""]);

const sw = await readFile(join(R, "sw.js"), "utf8");

/* On extrait le code LIVRE, on ne le reecrit pas : les essais tautologiques de
   cette session passaient tous sur du code casse. */
function bloc(depart) {
  const d = sw.indexOf(depart);
  if (d === -1) throw new Error("introuvable dans sw.js : " + depart);
  let prof = 0;
  for (let i = sw.indexOf("{", d); i < sw.length; i++) {
    if (sw[i] === "{") prof++;
    else if (sw[i] === "}") {
      prof--;
      if (prof) continue;
      /* Une DECLARATION de fonction s arrete a son accolade ; un
         addEventListener continue par « ) » puis « ; ». Chercher betement le
         prochain « ; » faisait avaler le gestionnaire suivant en entier, et le
         code extrait ne compilait plus. */
      let j = i + 1;
      while (j < sw.length && /\s/.test(sw[j])) j++;
      if (sw[j] === ")") { j++; while (j < sw.length && /\s/.test(sw[j])) j++; if (sw[j] === ";") j++; return sw.slice(d, j); }
      return sw.slice(d, i + 1);
    }
  }
  throw new Error("fin introuvable : " + depart);
}

const codeTap = bloc("function destinationDuTap");
const codePush = bloc('self.addEventListener("push"');

/* Un « self » de laboratoire : il retient ce que le gestionnaire a affiche. */
function lancer(charge, { jsonCasse = false } = {}) {
  const vues = [];
  const attentes = [];
  const self_ = {
    _h: {},
    addEventListener(t, fn) { this._h[t] = fn; },
    registration: {
      showNotification(titre, opts) { vues.push({ titre, ...opts }); return Promise.resolve(); },
    },
  };
  const fabrique = new Function("self", codeTap + "\n" + codePush + "\nreturn self;");
  fabrique(self_);
  const evt = {
    data: charge === undefined ? null : { json() { if (jsonCasse) throw new Error("pas du json"); return charge; } },
    waitUntil(p) { attentes.push(p); },
  };
  self_._h.push(evt);
  return vues;
}

/* ── 1. LA FORME QUI ARRIVE DEJA (prevenir, pushToUser) ──────────────────── */
{
  /* CE QUE FCM LIVRE, PAS CE QUE LE SERVEUR ENVOIE. Les deux ne se ressemblent
     pas : FCM aplatit le bloc webpush. Le commentaire de notifications-push.js
     le dit noir sur blanc — « FCM le livre sous fcmOptions.link ». Ma premiere
     version de cet essai passait l objet d envoi tel quel et faisait echouer un
     controle sur une forme qui n arrive jamais. */
  const vues = lancer({
    notification: { title: "Merci", body: "Quelqu un a confirme", icon: "i" },
    data: { type: "merci" },
    fcmOptions: { link: "https://exemple.test/x" },
  });
  ok("forme deja fonctionnelle : une notification est affichee", vues.length === 1, `${vues.length} affichee(s)`);
  ok("forme deja fonctionnelle : le titre est le bon", vues[0] && vues[0].titre === "Merci", vues[0] && vues[0].titre);
  ok("forme deja fonctionnelle : le tap suit fcmOptions.link",
     vues[0] && vues[0].data && vues[0].data.url === "https://exemple.test/x", vues[0] && vues[0].data && vues[0].data.url);
}

/* ── 1bis. LE « tag » DU SERVEUR DOIT ARRIVER JUSQU A showNotification ────
   messages-push.js pose un tag par conversation, avec en commentaire « UNE
   NOTIFICATION PAR CONVERSATION » : c est le mecanisme qui fait qu un deuxieme
   message REMPLACE le premier au lieu de s empiler. Mais sw.js reconstruisait
   ses options et ne lisait jamais n.tag : la promesse ne tenait pas, et vingt
   messages faisaient vingt notifications. Comme FCM aplatit webpush, le tag
   arrive dans « notification » au premier niveau. */
{
  const vues = lancer({
    notification: { title: "Nouveau message", body: "Salut", tag: "conv-42" },
    data: { type: "msg", cid: "42" },
    fcmOptions: { link: "https://exemple.test/c/42" },
  });
  ok("le tag du serveur est transmis a showNotification",
     vues[0] && vues[0].tag === "conv-42",
     vues[0] ? "tag recu : " + JSON.stringify(vues[0].tag) : "aucune notification");
  /* ET IL FAUT « renotify » AVEC. Le tag seul rendait le deuxieme message
     d une conversation MUET : la Notifications API remplace la notification,
     mais ne refait sonner le telephone que si renotify est pose. Mesure faite
     avec le vrai gestionnaire : deux messages de la meme conversation, le
     second remplacait le premier sans aucun son ni banniere. C est le cas
     normal d une conversation, pas un cas limite. */
  ok("le tag vient avec renotify : le 2e message d une conversation realerte",
     vues[0] && vues[0].renotify === true,
     vues[0] ? "renotify = " + JSON.stringify(vues[0].renotify) : "");
  const deux = lancer({ notification: { title: "Lea", body: "Tu es ou ?", tag: "c42" }, data: {} })
    .concat(lancer({ notification: { title: "Lea", body: "J ai trouve !", tag: "c42" }, data: {} }));
  ok("deux messages d une meme conversation : meme tag, et les deux realertent",
     deux.length === 2 && deux[0].tag === deux[1].tag && deux[1].renotify === true,
     deux.map((d) => d.tag + "/" + d.renotify).join(" "));
  /* ET SANS TAG, ON N EN INVENTE PAS : deux alertes differentes ne doivent pas
     se remplacer l une l autre — et sans tag, renotify n a aucun sens. */
  const sansTag = lancer({ notification: { title: "Chasse pres de toi", body: "x" }, data: {} });
  ok("sans tag, aucun tag n est invente", sansTag[0] && sansTag[0].tag === undefined,
     sansTag[0] ? JSON.stringify(sansTag[0].tag) : "");
  ok("sans tag, pas de renotify non plus", sansTag[0] && sansTag[0].renotify === undefined,
     sansTag[0] ? JSON.stringify(sansTag[0].renotify) : "");

  /* ══ ET LE TAG QUE LE SERVEUR POSE PORTE SA SORTE ════════════════════════
     Il valait l identifiant nu, « cid ou pid ou magofeed ». Deux problemes :
     rien ne garantissait qu un identifiant de conversation ne puisse pas etre
     egal a un identifiant de demande d ami, et le repli « magofeed » aurait
     fait effacer la precedente a toute notification sans ni l un ni l autre,
     quelle que soit sa nature. Maintenant la sorte est dans le tag, et sans
     identifiant il n y a pas de tag du tout : la notification s empile. */
  {
    const mp = sansCommentairesJs(await readFile(join(F, "messages-push.js"), "utf8"));
    const bp = mp.slice(mp.indexOf("async function pushToUser("), mp.indexOf("function apercu("));
    ok("le tag d une conversation et celui d une demande d ami ne peuvent pas se confondre",
       /"conv-"/.test(bp) && /"ami-"/.test(bp), bp.replace(/\s+/g, " ").slice(0, 120));
    ok("aucun tag par defaut : sans identifiant, la notification s empile",
       !/\|\|\s*"magofeed"/.test(bp) && /:\s*null/.test(bp),
       "un repli commun aurait fait effacer la precedente a toute notification sans cid ni pid");
  }
}

/* ── 2. L ANCIEN ENVOI ADMIN, TEL QUE FCM LE LIVRAIT VRAIMENT ────────────── */
/* CE CONTROLE A ETE REECRIT, ET C EST LE PLUS IMPORTANT DU FICHIER.
   Sa premiere version nourrissait le gestionnaire d un objet portant une cle
   « webpush » au premier niveau, puis constatait qu il fallait la lire. Or FCM
   NE LIVRE JAMAIS cette cle : il aplatit le bloc webpush dans la notification
   commune. Le controle mesurait donc la reaction du code a une charge
   imaginaire, et il « prouvait » un diagnostic faux.
   Trois sources relues, aucune ambigue :
     - gstatic.com/firebasejs/10.12.2/firebase-messaging-sw.js, le service
       worker officiel de Google : il teste payload.notification au premier
       niveau, et le mot « webpush » n y figure pas une seule fois ;
     - MessagePayloadInternal, l interface du SDK : notification, data,
       fcmOptions, from, collapse_key, fcmMessageId. Pas de webpush ;
     - la reference REST de FCM : webpush.notification « override » les champs
       de la notification commune — il les remplace, il ne vit pas a cote.
   Conclusion a garder en tete : la forme de la charge n a jamais ete la cause
   du silence du fondateur. La cause etait un seul jeton push par compte, pris
   par le dernier appareil ouvert (voir outils-admin.js et essai-alerte-admin). */
{
  const vues = lancer({
    notification: { title: "Nouvel utilisateur Magofeed", body: "Explorateur vient d ouvrir l app", icon: "icons/icon-192.png" },
    from: "1", collapse_key: "do_not_collapse", fcmMessageId: "x",
  });
  ok("ancien envoi admin, aplati par FCM : affiche", vues.length === 1,
     vues.length ? "" : "SILENCE");
  ok("ancien envoi admin, aplati par FCM : le vrai titre",
     vues[0] && vues[0].titre === "Nouvel utilisateur Magofeed", vues[0] && vues[0].titre);
  ok("ancien envoi admin, aplati par FCM : le corps",
     vues[0] && /Explorateur/.test(vues[0].body || ""), vues[0] && vues[0].body);
}

/* ── 3. FCM A PLAT : le titre sous « notification » de premier niveau ────── */
{
  const vues = lancer({ notification: { title: "Nouvel utilisateur Magofeed", body: "Loup Ultra 438" } });
  ok("notification de premier niveau : affichee avec le bon titre",
     vues.length === 1 && vues[0].titre === "Nouvel utilisateur Magofeed", vues[0] && vues[0].titre);
  ok("sans lien fourni, le tap ouvre quand meme l app",
     vues[0] && vues[0].data && vues[0].data.url === "./", vues[0] && vues[0].data && vues[0].data.url);
}

/* ── 4. CHARGE VIDE OU ILLISIBLE : JAMAIS DE SILENCE ─────────────────────── */
{
  const vide = lancer({});
  ok("charge vide : une notification de repli est affichee", vide.length === 1,
     vide.length ? "" : "poussee silencieuse — Safari et Chrome retirent l abonnement");
  ok("charge vide : le repli s appelle Magofeed", vide[0] && vide[0].titre === "Magofeed", vide[0] && vide[0].titre);

  const casse = lancer({}, { jsonCasse: true });
  ok("json illisible : une notification de repli est affichee quand meme", casse.length === 1,
     casse.length ? "" : "poussee silencieuse");

  const sansData = lancer(undefined);
  ok("aucune donnee du tout : une notification de repli est affichee", sansData.length === 1,
     sansData.length ? "" : "poussee silencieuse");
}

/* ── 5. LE COMMENTAIRE FAUX NE DOIT PAS REVENIR ──────────────────────────── */
/* ON RETIRE LES COMMENTAIRES AVANT DE CHERCHER. Troisieme fois dans cette
   session qu un controle attrape le commentaire qui EXPLIQUE le defaut au lieu
   du defaut : ici, le commentaire cite volontairement l ancienne ligne. */
const swNu = sansCommentairesJs(sw);
ok("la sortie anticipee sans rien afficher a disparu du code",
   !/if\s*\(!n\.title\s*&&\s*!n\.body\)\s*return;/.test(swNu),
   "aucun navigateur n affiche une poussee tout seul : cette ligne cassait le canal");

/* ── 6. LE CODE MORT NE DOIT PAS REVENIR ─────────────────────────────────── */
ok("sw.js ne lit plus data.webpush : FCM ne le livre jamais",
   !/data\s*\.\s*webpush/.test(swNu),
   "cette lecture a fait croire a une panne de forme alors que la panne etait le jeton unique");

/* ── 7. UNE SEULE PORTE DE SORTIE POUR LES POUSSEES ──────────────────────── */
/* L INVARIANT A CHANGE, ET EN MIEUX. Avant, onze endroits construisaient
   chacun leur message et leur propre gestion du jeton mort : c est ainsi qu un
   seul d entre eux a pu partir des mois dans une forme differente, et qu une
   suppression de jeton a pu emporter la position et le rayon de zone de la
   personne. Tout passe maintenant par message() et envoyerPush(), dans
   outils-admin.js. Le controle verifie donc ce point de passage unique, puis
   qu aucun fichier ne le contourne. */
{
  const oa = await readFile(join(F, "outils-admin.js"), "utf8");

  const dm = oa.indexOf("function message(");
  const bm = oa.slice(dm, oa.indexOf("async function sendToAdmins"));
  ok("message() met titre et corps au PREMIER niveau",
     /notification:\s*\{\s*title:\s*titre,\s*body:\s*corps\s*\}/.test(bm), "");
  ok("message() garde l icone et le badge dans webpush",
     /icon:\s*"icons\/icon-192\.png"/.test(bm) && /badge:/.test(bm), "");
  ok("message() fournit toujours un lien pour le tap",
     /fcmOptions:\s*\{\s*link:/.test(bm), "");

  const de = oa.indexOf("async function envoyerPush(");
  const be = oa.slice(de, oa.indexOf("function message("));
  ok("envoyerPush envoie a TOUS les appareils, pas au dernier ouvert",
     /liste\.map\(/.test(be) && /token: j\.token/.test(be), "");
  ok("envoyerPush passe par envoyerLot, qui refuse d elaguer sans lot sain",
     /await envoyerLot\(/.test(be) && !/getMessaging\(\)/.test(be)
     && !/\.delete\(\)/.test(be),
     "elle envoyait elle-meme et oubliait un jeton sans savoir si le lot etait passe");

  /* AUCUN FICHIER NE DOIT PLUS SUPPRIMER LE DOCUMENT ENTIER. Il porte aussi la
     position, le rayon de zone et le choix du secours : un seul appareil
     remplace rendait les notifications « pres de toi » muettes pour une raison
     sans aucun rapport. */
  const fichiers = (await readdir(F)).filter((f) => f.endsWith(".js"));

  /* ══ LE DETECTEUR DE SUPPRESSION, ET SON CONTROLE POSITIF ════════════════
     L EXPRESSION D AVANT NE POUVAIT PAS VOIR LE DEFAUT. Elle s ecrivait
     .doc\([^)]*\).delete\(\) : la classe [^)]* ne franchit pas la parenthese
     de String(uid), donc la forme REELLEMENT presente dans le depot avant le
     correctif — db.collection("pushTokens").doc(String(uid)).delete(), trois
     fois dans notifications-push.js — n etait PAS reconnue. Le garde-fou pose
     pour empecher le retour de la regression ne voyait pas la regression
     telle qu elle existait. Preuve faite le 28/11 : la ligne a ete remise
     dans anti-farm.js, et les huit controles du depot ont dit vert.

     LE CONTROLE POSITIF CI-DESSOUS EST LA PARTIE QUI COMPTE. Un controle d
     ABSENCE passe d autant plus facilement qu il ne sait rien chercher : on
     lui donne donc d abord les formes que le defaut a reellement prises, et
     il doit les reconnaitre toutes. */
  function supprimeLeDocument(src) {
    const nu = sansCommentairesJs(src);
    const coupables = [];
    /* On cherche chaque .delete() qui n est pas un FieldValue.delete() (celui-la
       efface UN champ, c est precisement le remede), puis on regarde si
       « pushTokens » est nomme juste avant. Plus souple qu une expression
       unique, et ca attrape les formes qu on n a pas prevues. */
    const re = /\.delete\(\s*\)/g;
    let m;
    while ((m = re.exec(nu)) !== null) {
      const avant = nu.slice(Math.max(0, m.index - 160), m.index);
      if (/FieldValue\s*$|deleteField\s*\(\s*\)\s*$/.test(avant)) continue;
      if (/pushTokens/.test(avant)) coupables.push(avant.slice(-70).replace(/\s+/g, " ") + ".delete()");
    }
    return coupables;
  }
  const FORMES_DU_DEFAUT = [
    'await db.collection("pushTokens").doc(String(uid)).delete();',   // notifications-push.js avant 245ab84, l. 78, 128, 171
    'await db.collection("pushTokens").doc(uid).delete();',
    'db.doc("pushTokens/" + uid).delete()',
    'await db.collection("pushTokens").doc(String(t.id))\n  .delete()'
  ];
  const aveugles = FORMES_DU_DEFAUT.filter((f) => !supprimeLeDocument(f).length);
  ok("le detecteur reconnait les formes que le defaut a REELLEMENT prises",
     !aveugles.length, aveugles.join(" | "));
  ok("et il ne confond pas l effacement d UN champ avec celui du document",
     !supprimeLeDocument('db.collection("pushTokens").doc(uid).update({ [cle]: FieldValue.delete() })').length,
     "sinon le remede lui-meme serait signale comme le defaut");

  let coupables = [];
  for (const f of fichiers) {
    const trouve = supprimeLeDocument(await readFile(join(F, f), "utf8"));
    if (trouve.length) coupables.push(f + " : " + trouve[0]);
  }
  ok("aucun fichier ne supprime le document pushTokens entier", !coupables.length, coupables.join(" / "));

  /* ══ LES DEUX PORTES DE SORTIE, ET PAS UNE TROISIEME ═════════════════════
     « envoyerPush est LA SEULE porte de sortie » etait FAUX, et le controle
     qui l affirmait comptait les fichiers ou les mots envoyerPush|jetonsDe|
     jetonsDuDoc apparaissent, en se contentant de « cinq ou plus » : il
     comptait des IMPORTS, pas des usages. Preuve faite le 28/11 : la lecture
     d un jeton unique a ete remise dans la diffusion de zone — la fonction
     centrale de l app — et les six controles du depot ont dit vert.

     Il y a DEUX portes, parce qu il en faut deux : envoyerPush envoie a UNE
     personne, un appel par appareil ; envoyerLot envoie a des milliers de
     personnes par paquets de 500, ce que FCM exige. Les deux vivent dans
     outils-admin.js, et les deux elaguent les jetons morts. Ce qu on verifie
     donc : getMessaging n est appele QUE la.

     ET LE MOTIF NE DOIT PAS EXIGER UN POINT. Il cherchait « getMessaging()
     suivi d un point », donc seulement la forme directe
     « getMessaging().sendEach(...) ». La forme indirecte — mettre le resultat
     dans une variable, puis appeler sendEach sur la variable — ne matchait
     pas : un nouveau fichier pouvait parler a Google sans que ce controle
     bouge. Mesure du 29/11 : avec cette forme-la posee dans un second
     fichier, le controle restait vert. Un caractere de moins au motif, et il
     attrape les deux formes. */
  let appelants = [];
  for (const f of fichiers) {
    const nu = sansCommentairesJs(await readFile(join(F, f), "utf8"));
    if (/getMessaging\s*\(\s*\)/.test(nu)) appelants.push(f);
  }
  ok("un seul fichier parle a Google : outils-admin.js",
     appelants.length === 1 && appelants[0] === "outils-admin.js",
     appelants.join(", ") + " — tout envoi doit passer par envoyerPush ou envoyerLot, qui elaguent les jetons morts");

  /* LA LECTURE D UN JETON UNIQUE NE DOIT PLUS EXISTER : c est elle qui ne
     servait que le dernier appareil ouvert. */
  let lecteursUniques = [];
  for (const f of fichiers) {
    const nu = sansCommentairesJs(await readFile(join(F, f), "utf8"));
    if (/\.data\(\)\s*\.token|\.data\(\)\s*\|\|\s*\{\}\)\.token|token:\s*t\.token/.test(nu)) lecteursUniques.push(f);
  }
  ok("plus personne ne lit un jeton unique par compte", !lecteursUniques.length, lecteursUniques.join(", "));

  /* ══ LA DIFFUSION DE ZONE, NOMMEMENT ════════════════════════════════════
     C est la fonction centrale de l app : « quelqu un cherche cette boisson
     pres de toi ». Elle ne passe pas par envoyerPush et aucun essai ne la
     regardait. On eprouve donc son texte livre. */
  const np = sansCommentairesJs(await readFile(join(F, "notifications-push.js"), "utf8"));
  const dz = np.slice(np.indexOf("const tokensSnap"), np.indexOf("console.log(\"Chasse"));
  ok("la diffusion de zone lit la carte d appareils, pas un jeton",
     /jetonsDuDoc\s*\(\s*t\s*\)/.test(dz) && !/t\.token/.test(dz),
     "c est ici que le telephone redeviendrait muet sans qu un seul controle bouge");
  ok("la diffusion de zone pousse un message par appareil",
     /for\s*\(\s*const _j of _tks\s*\)/.test(dz), "");
  ok("la diffusion de zone LIT la reponse de Google",
     /const envoi = await envoyerLot\(msgs\)/.test(dz) && /envoi\.acceptes/.test(np),
     "sendEach ne leve pas sur un echec par message : sans lire la reponse, aucun jeton mort n est elague et le journal compte des messages empiles");
  ok("la trace porte un etat d envoi explicite, pas deux nombres a interpreter",
     /envoi: String\(envoi \|\| "rien-tente"\)/.test(np) && /"rien-tente"/.test(np),
     "« jetons>0 et poussees=0 » faisait ecrire « envoi refuse par Google » alors que Google n avait jamais ete appele");
  ok("le second tour garde les appareils PAR PERSONNE",
     /secours\.push\(\{\s*uid:[^}]*jetons:/.test(dz),
     "sinon « 18 personnes prevenues dont 6 au second tour » : une phrase arithmetiquement impossible");
}

/* ── 8. LE CLIENT ECRIT UNE ENTREE PAR APPAREIL ──────────────────────────── */
{
  const html = texteApp(R);
  ok("le client nomme l appareil", /window\.magoNomAppareil\s*=/.test(html), "");
  ok("le client donne un identifiant stable a l appareil", /window\.magoIdAppareil\s*=/.test(html), "");
  /* LES DEUX CHEMINS. Le natif (Capacitor) et le web ecrivent chacun leur
     charge : en corriger un seul laissait l autre voler le jeton. */
  ok("les DEUX chemins d ecriture posent l entree d appareil",
     (html.match(/jetons:\s*_chargeAppareil\(/g) || []).length >= 2,
     `${(html.match(/jetons:\s*_chargeAppareil\(/g) || []).length} ecriture(s) (web, natif)`);
  ok("l extinction ne coupe QUE cet appareil",
     /fbDisablePush[\s\S]{0,1600}_vide\[window\.magoIdAppareil\(\)\] = deleteField\(\)/.test(html),
     "et elle RETIRE l entree : une entree vide n est jamais elaguee, elle prenait une place a vie");
}

/* ── 9. L ECRAN N AFFIRME PLUS CE QU IL NE SAIT PAS ──────────────────────── */
{
  const html = texteApp(R);
  /* ON RETIRE LES COMMENTAIRES : ils citent volontairement les phrases
     fautives pour expliquer pourquoi elles ont disparu. Quatrieme fois dans
     cette session qu un controle attrape l explication au lieu du defaut.

     ET ON VERIFIE QUE LE NETTOYAGE N A PAS MANGE L ECRAN. C etait le cas, et
     personne ne l a vu pendant trois commits : un simple replace de
     slash-etoile voyait un debut de commentaire dans accept="image/*"
     (index.html:808) et avalait 859 lignes d un coup — 33,4 % du fichier au
     total, dont la TOTALITE du panneau des notifications. Les quatre
     controles ci-dessous sont des controles d ABSENCE : moins le texte
     contient de code, plus ils passent. Preuve faite le 28/11 : les deux
     phrases interdites ont ete remises dans ce panneau, et les cinq controles
     du depot ont dit TOUT EST VERT.

     Un controle d absence qui ne prouve pas qu il regarde encore la bonne
     page ne mesure rien. C est ce que prouve la ligne suivante. */
  const nu = sansCommentairesHtml(html);
  const etat = nettoyageFiable(html, nu, REPERES_NOTIFS);
  ok("le nettoyage des commentaires n a PAS mange le panneau des notifications",
     !etat.perdus.length,
     etat.perdus.length ? "disparus du texte controle : " + etat.perdus.join(", ") : `${etat.part}% du fichier retire`);
  ok("l app ne dit plus « le blocage est dans les reglages de l appareil, pas dans l app »",
     !/blocage est dans les reglages de notification de l\\?.appareil, pas dans l/.test(nu),
     "elle l a dit le 28 novembre a 08h23, et c etait faux");
  ok("le journal ne dit plus « notification envoyee »",
     !/etat="notification envoy/.test(nu),
     "le serveur ne sait pas si une notification a ete affichee");
  ok("le verdict distingue MES appareils de ceux des autres",
     /r\.mesPoussees/.test(nu) && /r\.mesJetons/.test(nu), "");
  ok("le verdict dit explicitement que l acceptation n est pas une preuve d affichage",
     /PAS UNE PREUVE QUE TON TELEPHONE/.test(nu), "");

  /* ══ LES TROIS PHRASES QUE LA RELECTURE DU 28/11 A TROUVEES ══════════════
     Elles disaient toutes la meme chose sous trois formes : « ce n est pas
     chez nous, va voir ailleurs ». C est la faute d origine, pas une variante. */
  ok("le bouton de test ne renvoie plus vers « un autre appareil »",
     !/autre appareil l.a re\u00e7ue|autre appareil l'a re/.test(nu),
     "cet appareil-ci FAISAIT partie des acceptes : son silence ne s expliquait pas par un autre");
  ok("le verdict vert n accuse plus une fonction serveur qu il n a pas lue",
     !/c'est la fonction serveur \(notifyHuntNearby\)/.test(nu),
     "aucune ligne du diagnostic ne lit l etat de notifyHuntNearby");
  ok("le verdict vert ne delivre plus de certificat d innocence au telephone",
     !/Tout est bon c\u00f4t\u00e9 t\u00e9l\u00e9phone/.test(nu),
     "« granted » ne dit rien du mode Concentration ni de l economiseur de batterie");
  ok("plus aucune legende ne promet l arrivee d une notification",
     !/tu dois recevoir la notif/.test(nu),
     "elle legendait un bouton retire, et se lisait sous « Enregistrer ma position »");
  ok("et le bouton « Enregistrer ma position » dit ce qu il fait vraiment",
     /envoie aucune notification/.test(nu), "");
}

/* ── 10. AUCUNE ALERTE NE DEPEND D UN CHAMP QUE LES REGLES INTERDISENT ──────
   « Compte Google lie » exigeait « !before.email && after.email » sur
   users/{uid}. Or profilValide() porte « !('email' in d) » : aucun client ne
   peut poser ce champ, et aucune fonction ne l ecrit. L alerte ne pouvait donc
   PLUS JAMAIS partir, et le fondateur croyait etre prevenu. Le controle lit la
   liste des champs interdits DANS les regles — il n en garde pas sa propre
   copie — et verifie qu aucune condition d alerte ne s appuie dessus. */
{
  const regles = await readFile(join(F, "firestore.rules"), "utf8");
  /* INTERDIT, PAS FACULTATIF. Les regles emploient la MEME forme pour deux
     sens opposes : « !('x' in d) || <contrainte> » veut dire « ce champ est
     facultatif », alors que « !('x' in d) » tout seul veut dire « ce champ est
     interdit ». Premiere version de ce controle : elle prenait les deux pour
     des interdits, donc elle signalait « pseudo » — un champ parfaitement
     legitime — et le controle serait mort d'un faux positif le jour meme. */
  const interdits = Array.from(regles.matchAll(/!\('([A-Za-z0-9_]+)' in d\)(\s*\|\|)?/g))
    .filter((m) => !m[2]).map((m) => m[1]);
  ok("les regles declarent bien au moins un champ interdit",
     interdits.length > 0, interdits.join(", ") + " (si cette liste est vide, le controle suivant ne mesure rien)");

  const na = sansCommentairesJs(await readFile(join(F, "notif-admin.js"), "utf8"));
  const fautifs = interdits.filter((champ) => new RegExp("(before|after)\\." + champ + "\\b").test(na));
  ok("aucune alerte ne se declenche sur un champ que les regles interdisent",
     !fautifs.length,
     fautifs.length ? "notif-admin.js attend " + fautifs.join(", ") + " : cette alerte ne partira jamais" : "");
}

/* ══ LE SERVEUR ET LE JOURNAL PARLENT-ILS LA MEME LANGUE ? ════════════════
   CE QUE PERSONNE NE COMPARAIT. outils-admin.js ecrit un champ « envoi » qui
   nomme la panne, et l'ecran du journal (renderAlertes, dans index.html) a une
   phrase par valeur. Rien ne verifiait que les deux listes correspondent. Une
   valeur ajoutee au serveur sans sa phrase tombe dans le « sinon » final, qui
   dit « trace ecrite par une version du serveur anterieure au 28/11 » : faux,
   et exactement l'erreur que ce journal existe pour ne plus commettre. Une
   phrase sans sa valeur, a l'inverse, est du texte mort.
   On compare donc les deux ensembles, dans les deux sens. */
{
  const admin = sansCommentairesJs(await readFile(join(F, "outils-admin.js"), "utf8"));
  const html = sansCommentairesHtml(texteApp(R));
  /* ON LIT LA CASCADE, PAS TOUT LE FICHIER. Le champ « envoi » est ecrit a
     deux endroits : a la naissance de la trace (« en-cours »), et dans la mise
     a jour finale, sous forme d'une cascade de ternaires. On ancre donc sur le
     DERNIER « envoi: » et on s'arrete au champ suivant de l'objet, « fini: ».
     Un ancrage plus large ramassait les etats du secours par courriel
     (sans-cle, sans-adresse, refuse...) et le controle criait au loup. */
  const ecrits = new Set(Array.from(admin.matchAll(/envoi:\s*"([a-z-]+)"/g)).map((m) => m[1]));
  const d0 = admin.lastIndexOf("envoi:");
  const f0 = d0 === -1 ? -1 : admin.indexOf("fini:", d0);
  const cascade = (d0 !== -1 && f0 !== -1 && f0 > d0) ? admin.slice(d0, f0) : "";
  /* ON COMPTE LES ETATS, PAS LES CARACTERES : sansCommentairesJs BLANCHIT les
     commentaires au lieu de les retirer, pour garder les numeros de ligne, donc
     la longueur de la tranche depend de la taille des commentaires et ne dit
     rien. Le nombre d'etats trouves, lui, dit exactement si l'ancrage a pris
     la bonne tranche : trop peu, on a rate la cascade ; trop, on a debordé sur
     les etats du secours par courriel. */
  const dansCascade = Array.from(cascade.matchAll(/"([a-z-]+)"/g)).map((m) => m[1]);
  ok("la cascade du champ « envoi » du serveur a bien ete trouvee",
     dansCascade.length >= 5 && dansCascade.length <= 12,
     dansCascade.length + " etat(s) lu(s) : " + dansCascade.join(", ")
     + " (hors de [5, 12], les controles suivants ne mesurent pas ce qu'ils disent)");
  for (const e of dansCascade) ecrits.add(e);

  /* LES ETATS DISPARUS DU SERVEUR MAIS ENCORE DANS LA BASE. « rien-tente » a
     ete remplace par sans-appareil / sans-admin / appareils-illisibles, mais
     les lignes deja ecrites dans alertesAdmin le portent encore : leur phrase
     doit rester. Toute autre phrase sans etat correspondant est du texte mort,
     et cette liste doit etre tenue a la main — exprès. */
  const HISTORIQUES = ["rien-tente"];

  const lus = new Set(Array.from(html.matchAll(/a\.envoi\s*===\s*"([a-z-]+)"/g)).map((m) => m[1]));
  ok("le journal connait au moins cinq etats d'envoi",
     lus.size >= 5, Array.from(lus).sort().join(", "));
  const sansPhrase = Array.from(ecrits).filter((e) => !lus.has(e)).sort();
  ok("chaque etat que le SERVEUR ecrit a une phrase dans le journal",
     sansPhrase.length === 0,
     sansPhrase.length ? sansPhrase.join(", ") + " : le journal les classerait en « version anterieure au 28/11 », ce qui est faux"
                       : Array.from(ecrits).sort().join(", "));
  const sansEtat = Array.from(lus).filter((l) => !ecrits.has(l) && HISTORIQUES.indexOf(l) === -1).sort();
  ok("et chaque phrase du journal correspond a un etat ecrit, ou declare historique",
     sansEtat.length === 0,
     sansEtat.length ? sansEtat.join(", ") + " : du texte que personne ne verra jamais, ou un etat a ajouter a HISTORIQUES" : "");
}

/* ══ L'ARDOISE EST POSEE POUR UNE COUPURE, RETIREE POUR UN REFUS ═══════════
   CONTROLE DE TEXTE, ET C'EST ASSUME. Cette branche de fbDisablePush n'est
   executee par aucun garde-fou : le scenario de l'emulateur n'extrait pas
   fbDisablePush (elle exige une vraie session Firebase), et l'essai de
   navigateur la REMPLACE par une doublure pour eprouver les toasts. Un
   controle de texte est donc le seul qui puisse voir cette distinction
   disparaitre — et elle compte : si l'ardoise n'est pas posee sur une coupure
   reseau, l'extinction n'est jamais rejouee et la personne continue de recevoir
   ce qu'elle a coupe ; si elle est posee sur un refus de droits, elle est
   rejouee en vain a chaque demarrage, pour toujours.
   Mesure du 29/11 : cette branche ecrivait « reason: "refus" » en dur pour
   TOUTE cause, donc une coupure reseau retirait l'ardoise. */
{
  const html = sansCommentairesHtml(texteApp(R));
  const d0 = html.indexOf("window.fbDisablePush = async function()");
  const f0 = html.indexOf("window.magoRejouerExtinction", d0 === -1 ? 0 : d0);
  const corps = (d0 !== -1 && f0 > d0) ? html.slice(d0, f0) : "";
  ok("le corps de fbDisablePush a bien ete retrouve",
     corps.length > 400, corps.length + " caracteres (sous 400, les controles suivants ne mesurent rien)");
  if (corps.length > 400) {
    const iReseau = corps.indexOf('reason === "reseau"');
    ok("fbDisablePush distingue la coupure reseau du refus de droits",
       iReseau !== -1,
       iReseau === -1 ? "elle rend « refus » pour toute cause : une coupure reseau retirerait l'ardoise" : "");
    if (iReseau !== -1) {
      /* DEUX TRANCHES DISJOINTES, et la premiere version ne l'etait pas : elle
         allait du test de la cause jusqu'au retour « refus », donc elle
         englobait le removeItem de la branche refus et exigeait son absence.
         Elle rougissait sur du code correct. On s'arrete maintenant au retour
         de la branche reseau. */
      const finReseau = corps.indexOf('reason: "reseau"', iReseau);
      const iRefus = corps.indexOf('reason: "refus"', iReseau);
      const branche = (finReseau > iReseau) ? corps.slice(iReseau, finReseau) : "";
      const apres = (iRefus > finReseau && finReseau !== -1) ? corps.slice(finReseau, iRefus) : "";
      ok("les deux branches ont bien ete decoupees",
         branche.length > 40 && apres.length > 20,
         "reseau " + branche.length + " car., refus " + apres.length
         + " car. (si l'une est vide, le controle suivant ne mesure rien)");
      ok("la branche reseau POSE l'ardoise, pour que l'extinction soit rejouee",
         /setItem\(\s*"magoPushOffAFaire"/.test(branche)
         && !/removeItem\(\s*"magoPushOffAFaire"/.test(branche), "");
      ok("et la branche refus la RETIRE, pour ne rien promettre d'impossible",
         /removeItem\(\s*"magoPushOffAFaire"/.test(apres)
         && !/setItem\(\s*"magoPushOffAFaire"/.test(apres), "");
    }
  }
}

let ko = 0;
for (const [n, c, d] of v) { if (!c) ko++; console.log(`${c ? "  ok  " : "  KO  "} ${n}${d ? "   [" + d + "]" : ""}`); }
console.log(`\n${v.length - ko}/${v.length} controles passes`);
process.exit(ko ? 1 : 0);
