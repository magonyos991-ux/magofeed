/**
 * Magofeed — petit outil partage : prevenir les administrateurs.
 *
 * CE FICHIER N'EST PAS UNE CLOUD FUNCTION et ne doit JAMAIS etre branche dans
 * index.js. Il ne contient qu'une fonction utilitaire, utilisee par
 * notif-admin.js et catalogue-ia.js. Le brancher ferait croire a Firebase
 * qu'il y a une fonction a deployer ici.
 *
 * Origine : recupere le 4 septembre 2026 depuis le code deploye d'une
 * fonction ecrite en juillet, dont la source n'existait plus nulle part.
 */
/* API MODULAIRE UNIQUEMENT. L'ancienne forme namespacee — require("firebase-admin")
   puis admin.firestore() / admin.messaging() — a ete retiree des versions
   recentes du SDK : la propriete n'y est plus une fonction. Le fichier plantait
   alors des le chargement, et « firebase deploy » echouait sur « User code
   failed to load », sans jamais nommer le vrai coupable. */
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
const { getAuth } = require("firebase-admin/auth");
if (!getApps().length) initializeApp();
const db = getFirestore();

const EXPEDITEUR = { name: "Magofeed", email: "magofeed@outlook.com" };

/* SECOURS PAR COURRIEL. Une notification poussee dependant d'un jeton FCM, et
   un jeton FCM meurt sans prevenir : navigateur reinstalle, donnees effacees,
   simple rotation. Pire, sendToAdmins EFFACE le jeton que Google rejette — a
   raison, sinon la liste se remplit de morts — et plus rien n'arrive ensuite,
   sans le moindre signe. C'est exactement ce qu'a vecu le fondateur : « avant
   ca marchait, maintenant ca ne marche plus ». Une adresse e-mail, elle, ne
   tourne pas. On ne l'utilise QUE si aucune poussee n'est partie : le but est
   de ne jamais rater un evenement, pas de doubler chaque alerte. */
/* LA CLE EST-ELLE LA ? On ne rend JAMAIS sa valeur — seulement presente ou
   absente. Sans ce renseignement, « le secours n'est pas parti » se confondait
   avec « cet administrateur n'a pas d'adresse », et les deux se reparent
   autrement. Rappel : un secret n'arrive dans process.env que si la fonction
   qui s'en sert le DECLARE (secrets: [BREVO_API_KEY]). */
function cleBrevoPresente() {
  return !!process.env.BREVO_API_KEY;
}

async function envoyerCourriel(a, sujet, texte) {
  const cle = process.env.BREVO_API_KEY;
  if (!cle || !a) return false;
  const html = '<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;' +
    'max-width:520px;margin:0 auto;padding:24px;color:#1a1a1a">' +
    '<div style="font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#8a8a8a">Magofeed</div>' +
    '<h1 style="font-size:19px;margin:8px 0 10px">' + echapper(sujet) + '</h1>' +
    '<p style="font-size:15px;line-height:1.5;margin:0">' + echapper(texte) + '</p>' +
    '<p style="font-size:12px;color:#8a8a8a;margin-top:22px;line-height:1.5">' +
    'Tu recois ce message parce que la notification sur ton telephone n\'est pas partie. ' +
    'Ouvre Reglages puis « Verifier mes notifications » dans l\'app pour reactiver le jeton.</p></div>';
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cle, "content-type": "application/json", "accept": "application/json" },
      body: JSON.stringify({ sender: EXPEDITEUR, to: [{ email: a }], subject: "Magofeed — " + sujet,
                             htmlContent: html, tags: ["magofeed", "alerte-admin"] })
    });
    if (!res.ok) { console.warn("Brevo " + res.status); return false; }
    return true;
  } catch (e) { console.warn("courriel admin:", e && e.message); return false; }
}
function echapper(t) {
  return String(t == null ? "" : t)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
async function adresseAdmin(uid) {
  try { const u = await getAuth().getUser(String(uid)); return String((u && u.email) || "").trim(); }
  catch (e) { return ""; }
}

const APP_URL = "https://magonyos991-ux.github.io/magofeed/";

/* ══ UN JETON PAR APPAREIL, ET NON UN JETON PAR PERSONNE ═══════════════════
   LA PANNE QUE CE BLOC REPARE, en entier, parce qu'elle a coute des semaines.
   pushTokens/{uid} ne portait QU'UN champ « token ». L'app reecrit ce champ a
   chaque ouverture ou la permission est deja accordee (index.html, restauration
   silencieuse du jeton) : le DERNIER appareil ouvert ecrasait donc le jeton de
   tous les autres. Le fondateur ouvrait Magofeed sur son PC pour consulter le
   journal des alertes ; a cet instant precis le jeton de son iPhone disparaissait
   du serveur, et toutes les alertes suivantes partaient vers le PC. FCM les
   acceptait, « poussees » valait 1, le journal ecrivait « notification envoyee »,
   et l'iPhone ne sonnait plus jamais. Rien, nulle part, ne disait a quel appareil
   le jeton appartenait.

   Desormais chaque appareil ecrit SA propre entree dans la carte « jetons », et
   on envoie a tous. Le champ « token » historique reste ecrit et reste lu : les
   comptes qui n'ont pas encore rouvert l'app continuent de recevoir leurs
   notifications sans rien faire.

   ET ON N'EFFACE PLUS LE DOCUMENT ENTIER quand un jeton meurt. Cette suppression
   emportait avec elle la position, le rayon de zone et le choix du secours : un
   seul appareil remplace, et les notifications « pres de toi » de la personne
   devenaient muettes pour une raison qui n'avait aucun rapport. On retire
   maintenant l'appareil mort, et lui seul. */
/* ══ LE PLAFOND, ET POURQUOI IL EXISTE ════════════════════════════════════
   L'app cree un compte anonyme pour CHAQUE visiteur, sans inscription. Les
   regles Firestore ne verifiaient rien du contenu de pushTokens/{uid} : mesure
   faite le 28/11/2026 contre l'emulateur, n'importe qui pouvait poser 4648
   entrees inventees dans SON document, le seul plafond etant la limite
   physique de 1 Mio d'un document. Comme envoyerPush fait un appel FCM par
   entree, l'un apres l'autre, c'etait 4648 appels pour UNE notification — et
   la diffusion de zone lit jusqu'a 3000 documents.

   LES REGLES PLAFONNENT MAINTENANT A 12 ENTREES, mais une regle ne protege que
   les ecritures FUTURES. Un document deja gonfle avant le deploiement garderait
   ses 4648 entrees, et c'est le serveur qui les lirait. Le plafond vit donc
   AUSSI ici, a la lecture. Les deux chiffres doivent rester egaux.

   LE FILTRE DE VRAISEMBLANCE, ET POURQUOI IL EST LARGE. Les regles ne savent
   pas boucler sur les entrees d'une carte : la taille de CHAQUE jeton ne peut
   pas y etre verifiee. On ecarte donc a la lecture ce qui ne peut pas etre un
   jeton du tout. Mais on reste DELIBEREMENT large : un filtre trop serre qui
   se tromperait sur le format exact d'un vrai jeton FCM ferait taire le
   telephone d'une personne reelle, sans rien pour le lui dire — exactement la
   panne qu'on vient de reparer. Le cout de l'abus est borne par le PLAFOND,
   pas par ce filtre ; celui-ci n'economise que des appels inutiles a Google et
   des « envoi refuse » dans le journal pour du charabia. */
const MAX_APPAREILS = 12;
const JETON_MIN = 20, JETON_MAX = 4096;

function jetonPlausible(t) {
  return typeof t === "string"
    && t.length >= JETON_MIN && t.length <= JETON_MAX
    && !/\s/.test(t);
}

function jetonsDuDoc(d) {
  const data = d || {};
  const vus = new Set();
  const liste = [];
  /* Le champ historique d'abord : c'est l'appareil ouvert le plus recemment. */
  if (jetonPlausible(data.token)) {
    vus.add(data.token);
    liste.push({ cle: "token", token: data.token, appareil: String(data.appareil || "") });
  }
  const carte = (data.jetons && typeof data.jetons === "object") ? data.jetons : {};
  /* ORDRE STABLE : sans tri, l'ordre des cles d'un objet JSON decide quels
     appareils tiennent sous le plafond. Les cles sont triees, donc le meme
     document rend toujours les memes douze appareils — un silence qui change
     d'appareil a chaque envoi serait introuvable. */
  for (const cle of Object.keys(carte).sort()) {
    if (liste.length >= MAX_APPAREILS) break;
    const e = carte[cle] || {};
    /* MEME JETON DANS LES DEUX ENDROITS : c'est le cas NORMAL pour l'appareil
       qui vient d'ecrire. Sans ce garde-fou, il recevrait deux notifications
       identiques pour chaque alerte. */
    if (jetonPlausible(e.token) && !vus.has(e.token)) {
      vus.add(e.token);
      liste.push({ cle: "jetons." + cle, token: e.token, appareil: String(e.appareil || "") });
    }
  }
  return liste;
}

/* ══ « JE N'AI RIEN TROUVE » N'EST PAS « JE N'AI PAS PU REGARDER » ═════════
   CE QUE LA RELECTURE DU 29/11 A MESURE. jetonsDe avale son echec de lecture
   et rend une liste vide : du point de vue de l'appelant, un document
   illisible et un compte sans appareil sont IDENTIQUES. La trace sortait donc
   « sans-appareil » — « aucun administrateur n'a d'appareil enregistre » —
   apres une panne de lecture, et l'ecran prescrivait d'aller rallumer des
   notifications sur un telephone qui n'avait peut-etre rien. C'est le
   symptome du 28 novembre par une autre porte : affirmer une cause qu'on n'a
   pas mesuree.
   Le CONTRAT de jetonsDe ne change pas — elle rend toujours un tableau, et
   aucun appelant n'a a changer. C'est un compteur qui porte l'information :
   sendToAdmins le releve avant et apres sa boucle, et n'affirme « personne
   n'a d'appareil » que si aucune lecture n'a echoue entre-temps. */
let echecsLectureJetons = 0;
function compteurLectureJetons() { return echecsLectureJetons; }

async function jetonsDe(uid) {
  try {
    const snap = await db.collection("pushTokens").doc(String(uid)).get();
    return snap.exists ? jetonsDuDoc(snap.data()) : [];
  } catch (e) {
    echecsLectureJetons++;
    console.warn("jetonsDe:", e && e.message);
    return [];
  }
}

/* oublierJeton A ETE RETIREE. Elle effacait une entree sans savoir si le reste
   du lot etait passe, et elle etait exportee : n'importe quel fichier pouvait
   elaguer sans le garde-fou du lot sain. Il n'existe plus qu'UN seul endroit
   qui retire une entree, dans envoyerLot, apres avoir verifie qu'au moins un
   envoi du meme lot a ete accepte. */

/* ══ QUAND FAUT-IL OUBLIER UN JETON ? ═════════════════════════════════════
   Il n'y avait que DEUX codes ici, et c'etait trop peu : une entree que
   Google refuse pour une autre raison n'etait JAMAIS elaguee, donc retentee a
   chaque notification, pour toujours.

   PUIS LA LISTE A ETE ELARGIE, ET C'ETAIT PIRE. « mismatched-credential » y
   avait ete range parmi les codes CERTAINS, avec en commentaire « jeton d'un
   AUTRE projet Firebase ». C'est une des deux causes seulement. Le SDK
   firebase-admin traduit le statut PERMISSION_DENIED en
   « messaging/mismatched-credential » — et PERMISSION_DENIED est ce que Google
   repond quand c'est NOTRE cote qui n'a pas le droit d'envoyer : API de
   messagerie desactivee sur le projet, compte de service sans le role
   necessaire, deploiement sur le mauvais projet. Dans ce cas-la, TOUS les
   envois echouent avec ce code, et une liste « certaine » effacait les
   appareils des 169 comptes en une seule diffusion. Mesure faite en rejouant
   la table de correspondance du SDK : un refus de droits donne bien ce code.
   Le meme raisonnement vaut pour NOT_FOUND, que le SDK traduit en
   « registration-token-not-registered » : un identifiant de projet errone
   ferait repondre NOT_FOUND a CHAQUE envoi.

   D'OU LA SEULE REGLE QU'ON GARDE, ET ELLE NE DEPEND PLUS DU CODE : on
   n'elague que si au moins un envoi du MEME lot a ete ACCEPTE (« lotSain »).
   Un seul succes prouve que nos identifiants sont bons, que l'API est
   activee, que le projet est le bon et que le message est bien forme — donc
   que le refus vient du jeton. Si rien n'est passe, la documentation du SDK
   dit elle-meme qu'un lot entierement en echec signale un echec TOTAL : on ne
   touche a rien.

   CE QUE CETTE PRUDENCE COUTE, dit franchement : une personne dont le seul
   appareil est mort garde son entree morte. Elle ne recoit rien de toute
   facon, et sa prochaine ouverture de l'app REMPLACE cette entree (meme cle
   d'appareil). Le cout est donc une place sur douze, pas un silence. Le cout
   de l'inverse etait l'extinction de tout le monde d'un coup, sans retour. */
const CODES_JETON_MORT = [
  "messaging/registration-token-not-registered",  // l'abonnement n'existe plus
  "messaging/invalid-registration-token",         // ce n'est pas un jeton
  "messaging/invalid-recipient",
  "messaging/mismatched-credential",              // jeton d'un autre projet, OU refus de droits
  "messaging/invalid-argument"                    // le jeton, ou le message
];
function jetonMort(e, lotSain) {
  /* PREMIER VERROU : sans lot sain, aucun code ne vaut elagage. Il est ici
     parce que c'est ici que tout appelant demande l'avis. */
  if (lotSain !== true) return false;
  if (!e) return false;
  return CODES_JETON_MORT.indexOf(String(e.code || "")) !== -1;
}

/* ══ LA DEUXIEME PORTE DE SORTIE : L'ENVOI EN MASSE ═══════════════════════
   LE DEFAUT QU'ELLE REPARE. La diffusion de zone — « quelqu'un cherche cette
   boisson pres de toi », la fonction centrale de l'app — faisait :

       try { await getMessaging().sendEach(msgs.slice(i, i + 500)); }
       catch (e) { console.warn(...); }

   sendEach NE LEVE PAS quand un message echoue : il rend un BatchResponse avec
   successCount, failureCount et une reponse par message. Cette valeur de
   retour n'etait jamais lue. Trois consequences, toutes mesurees :
   1. aucun jeton mort n'etait jamais elague par ce chemin, donc une personne
      qui ne recoit que des alertes de chasse gardait ses entrees mortes a vie ;
   2. le journal du fondateur inscrivait « msgs.length poussees envoyees », soit
      le nombre de messages EMPILES, jamais le nombre accepte — 4648 refus de
      Google s'y lisaient comme 4648 poussees parties ;
   3. l'ecran annoncait ensuite « Google a accepte le message » sur ce chiffre.
      C'est exactement l'affirmation sans preuve que ce depot a passe trois
      commits a retirer, laissee intacte dans le chemin le plus volumineux.

   envoyerLot lit donc la reponse, rend des chiffres vrais, et elague.
   envois : [{ uid, cle, msg }] — uid et cle disent a QUI appartient le jeton,
   sans quoi on ne saurait pas quelle entree retirer. */
async function envoyerLot(envois) {
  const liste = Array.isArray(envois) ? envois : [];
  let acceptes = 0, refuses = 0;
  const codes = new Map();
  const morts = [];
  for (let i = 0; i < liste.length; i += 500) {
    const tranche = liste.slice(i, i + 500);
    let rep = null;
    try {
      rep = await getMessaging().sendEach(tranche.map((e) => e.msg));
    } catch (e) {
      /* LA TRANCHE ENTIERE A ECHOUE. Ce n'est pas un jeton mort : c'est une
         panne de notre cote — reseau, identifiants de service, quota. On
         n'elague RIEN. Effacer cinq cents appareils sur une panne passagere
         rendrait cinq cents personnes muettes pour toujours, et personne ne
         saurait pourquoi. */
      refuses += tranche.length;
      const c = String((e && e.code) || (e && e.message) || e).slice(0, 80);
      codes.set(c, (codes.get(c) || 0) + tranche.length);
      continue;
    }
    const reponses = (rep && rep.responses) || [];
    /* UNE REPONSE PAR MESSAGE, SINON ON NE COMPREND PAS CE QU'ON LIT. Si le
       compte ne tombe pas, la reponse n'est pas celle qu'on croit : on compte
       tout en refus et on n'elague rien. */
    const formeOk = reponses.length === tranche.length;
    const lotSain = formeOk && reponses.some(function (r) { return r && r.success; });
    for (let k = 0; k < tranche.length; k++) {
      const r = formeOk ? reponses[k] : null;
      if (r && r.success) { acceptes++; continue; }
      refuses++;
      const err = r && r.error;
      const c = formeOk
        ? String((err && err.code) || (err && err.message) || "inconnu").slice(0, 80)
        : "reponse de Google illisible";
      codes.set(c, (codes.get(c) || 0) + 1);
      /* SECOND VERROU, le meme que dans jetonMort, ecrit deux fois expres :
         celui-ci protege meme si quelqu'un desserre l'autre un jour. Toute la
         tranche en echec = panne de notre cote, on n'elague RIEN. */
      if (!lotSain) continue;
      if (jetonMort(err, lotSain) && tranche[k].uid && tranche[k].cle) {
        morts.push({ uid: String(tranche[k].uid), cle: tranche[k].cle });
      }
    }
  }
  /* L'ELAGAGE, GROUPE PAR PERSONNE : une ecriture par compte, pas une par
     appareil mort. Et JAMAIS le document entier — il porte aussi la position,
     le rayon de zone et le choix du secours. */
  const parCompte = new Map();
  for (const m of morts) {
    if (!parCompte.has(m.uid)) parCompte.set(m.uid, []);
    parCompte.get(m.uid).push(m.cle);
  }
  let elagues = 0;
  for (const [uid, cles] of parCompte) {
    const maj = {};
    for (const c of cles) maj[c] = FieldValue.delete();
    try { await db.collection("pushTokens").doc(uid).update(maj); elagues += cles.length; }
    catch (e) { console.warn("elagage:", e && e.message); }
  }
  return {
    envoyes: liste.length,
    acceptes: acceptes,
    refuses: refuses,
    elagues: elagues,
    codes: Array.from(codes.entries()).sort(function (a, b) { return b[1] - a[1]; })
      .slice(0, 3).map(function (e) { return e[0] + (e[1] > 1 ? " x" + e[1] : ""); })
  };
}

/* LA SEULE PORTE DE SORTIE DES POUSSEES. Tout envoi a une personne passe par
   ici : un seul endroit decide de la forme du message, de la liste des
   appareils et du sort d'un jeton mort. Avant, neuf endroits en decidaient
   chacun pour soi, et c'est ainsi qu'un seul d'entre eux a pu partir des mois
   avec une forme que le telephone n'affichait pas.

   LE TITRE ET LE CORPS RESTENT AU PREMIER NIVEAU. FCM aplatit le bloc
   « webpush » : ce qui est livre au navigateur ne contient jamais de cle
   « webpush », seulement « notification », « data » et « fcmOptions ». Le
   service worker officiel de Google lit lui-meme « notification » au premier
   niveau. Donc webpush.notification sert a AJOUTER l'icone et le badge, jamais
   a porter le titre tout seul. */
async function envoyerPush(uid, msg) {
  if (!uid) return { appareils: 0, parties: 0, echecs: [] };
  const liste = await jetonsDe(uid);
  /* ENVOI PAR LE MEME CHEMIN QUE LA DIFFUSION DE ZONE, ET CE N'EST PAS UN
     DETAIL. Cette fonction envoyait elle-meme, appareil par appareil, et
     decidait elle-meme d'oublier un jeton sans savoir si le reste du lot
     etait passe. Elle effacait donc les appareils d'une personne sur une
     panne de droits de NOTRE cote, exactement comme la diffusion de zone le
     faisait. En passant par envoyerLot, les appareils d'une meme personne
     forment un lot : si l'un recoit, les autres refus sont bien des jetons
     morts ; si aucun ne recoit, on ne touche a rien. Et il ne reste qu'UNE
     fonction dans tout le depot qui parle a Google. */
  const r = await envoyerLot(liste.map(function (j) {
    return { uid: String(uid), cle: j.cle, msg: Object.assign({}, msg, { token: j.token }) };
  }));
  return { appareils: liste.length, parties: r.acceptes, echecs: r.codes };
}

/* La forme commune d'une notification Magofeed. Un seul endroit a modifier le
   jour ou cette forme doit changer. */
function message(titre, corps, data, lien, tag) {
  const w = { icon: "icons/icon-192.png", badge: "icons/icon-192.png" };
  if (tag) w.tag = String(tag);
  return {
    notification: { title: titre, body: corps },
    data: data || {},
    webpush: { notification: w, fcmOptions: { link: lien || APP_URL } }
  };
}

/* Envoie une push a chaque administrateur, SUR CHACUN DE SES APPAREILS.
   uidAppelant, quand il est fourni, permet de repondre honnetement a la seule
   question qui compte pour la personne qui clique « tester » : est-ce que MON
   telephone a recu quelque chose ? Repondre « 1 poussee partie » sans dire a
   qui est l'appareil, c'est ce qui l'a envoyee fouiller ses reglages iOS
   pendant que la panne etait ailleurs. */
async function sendToAdmins(title, body, uidAppelant) {
  /* TRACE DURABLE, ECRITE AVANT TOUT ENVOI. Une alerte perdue etait perdue pour
     toujours : rien ne disait si l'evenement avait eu lieu, si la poussee etait
     partie, ni pourquoi elle avait echoue. Le document est ecrit d'abord, pour
     qu'il survive meme si tout le reste rate ensuite. */
  let trace = null;
  try {
    trace = await db.collection("alertesAdmin").add({
      titre: String(title || "").slice(0, 120),
      corps: String(body || "").slice(0, 400),
      at: FieldValue.serverTimestamp(),
      pousseesEnvoyees: 0,
      jetonsTrouves: 0,
      courrielEnvoye: false,
      /* ELLE NAIT AVEC SON ETAT, et ce n'est pas un detail. Elle naissait sans
         champ « envoi » ni champ « fini » : une fonction tuee en cours de route
         — delai depasse, memoire, ou un jet dans la boucle du secours, qui est
         hors du try — laissait donc ce document tel quel, et le journal
         affichait « trace ecrite par une version du serveur anterieure au
         28/11 ». Faux de bout en bout : la trace venait de la version neuve,
         quelques minutes plus tot. Ilias lisait une note de version et classait
         la ligne sans suite, alors que c'etait le SEUL signe qu'une fonction
         etait morte en plein travail. */
      envoi: "en-cours",
      fini: false
    });
  } catch (e) { console.warn("trace alerte:", e && e.message); }

  let jetons = 0, parties = 0;
  const sansPoussee = [];     // administrateurs qui n'ont RIEN recu
  const echecs = [];
  const moi = { appareils: 0, parties: 0, courriel: false };
  /* ══ A-T-ON SEULEMENT PU LIRE LA LISTE ? ═════════════════════════════════
     Le try/catch avalait l'echec de db.collection("admins").get() avec un
     simple console.warn. Donc quand Firestore etait indisponible, ou que le
     compte de service perdait son droit de lecture : jetons restait a 0,
     sansPoussee restait VIDE — donc la boucle du secours ne tournait sur
     personne et AUCUN courriel ne partait — puis la trace etait marquee
     « fini: true », et le journal concluait « aucun appareil enregistre ».
     Une affirmation que la fonction n'avait aucun moyen de faire, puisqu'elle
     n'avait pas pu regarder. Le fondateur serait alle reactiver des
     notifications sur un telephone qui n'avait jamais eu de probleme : c'est
     exactement le symptome du 28 novembre, par une autre porte.
     testerAlerteAdmin portait DEJA ce drapeau, et l'ecran le disait
     honnetement — mais seulement quand on appuyait sur le bouton de test. Le
     chemin d'un vrai arrivant etait aveugle a la panne que le chemin de test
     savait nommer. */
  let lectureAdmins = false;
  /* ET LA LECTURE DES APPAREILS, SEPAREMENT. CE QUE LA RELECTURE DU 29/11 A
     MESURE. « lectureAdmins » passait a true des que la LISTE des
     administrateurs etait lue. Mais la boucle qui lit les appareils de chacun
     est dans le MEME try : si elle jetait — Firestore indisponible le temps
     d'un document, un droit perdu en cours de route — le catch l'avalait,
     « lectureAdmins » restait true, et la trace sortait « sans-appareil ».
     C'est-a-dire : « aucun administrateur n'a d'appareil enregistre », une
     affirmation que la fonction n'avait aucun moyen de faire, puisqu'elle
     n'avait pas fini de regarder. Et l'ecran prescrivait alors de rallumer
     des notifications qui n'avaient peut-etre rien. Ce drapeau-ci n'est pose
     qu'une fois la liste ET tous les appareils lus. */
  let lectureAppareils = false;
  const echecsAvant = compteurLectureJetons();
  let nbAdmins = 0;
  try {
    const admins = await db.collection("admins").get();
    lectureAdmins = true;
    nbAdmins = admins.size;
    if (!admins.empty) {
      for (const a of admins.docs) {
          /* TOUT REFUS OUVRE LE SECOURS, pas seulement le jeton mort : une
             mauvaise cle VAPID, un compte de service sans droit ou une panne
             passagere chez Google ne produisaient NI poussee NI courriel.
             envoyerPush remonte chaque code, et n'efface que le jeton mort. */
          const r = await envoyerPush(a.id, message(title, body, { type: "admin" }));
          jetons += r.appareils;
          parties += r.parties;
          for (const c of r.echecs) echecs.push(c);
          if (!r.parties) sansPoussee.push(a.id);
          if (uidAppelant && a.id === String(uidAppelant)) {
            moi.appareils = r.appareils;
            moi.parties = r.parties;
          }
      }
    }
    /* DEUX CONDITIONS, PAS UNE. On n'arrive a cette ligne que si la liste et
       la boucle sont passees sans jet — mais jetonsDe avale ses propres
       echecs de lecture, donc la boucle peut tres bien aller au bout sans
       avoir rien pu lire. Le compteur tranche. Une liste vide compte comme
       lue : il n'y avait rien a regarder. */
    lectureAppareils = (compteurLectureJetons() === echecsAvant);
  } catch (e) { console.warn("sendToAdmins:", e && e.message); }

  /* LE SECOURS PART POUR CHAQUE ADMINISTRATEUR QUI N'A RIEN RECU, ET NON
     SEULEMENT QUAND PERSONNE N'A RIEN RECU.
     Avant : « if (!parties) ». Donc des qu'UN administrateur recevait la
     poussee, tous les autres perdaient leur alerte en silence — et le cas
     vecu le 28 novembre est exactement celui-la : Google accepte, parties
     vaut 1, et le seul filet existant ne se declenche jamais. Le but est que
     personne ne rate l'evenement, pas de ne sonner qu'une fois en tout.
     On ne double pas pour autant : seul celui dont AUCUN appareil n'a recu
     la poussee recoit le courriel. Borne a trois envois par alerte, pour que
     la facture d'une rafale reste bornee elle aussi. */
  let courriel = false;
  let courriels = 0;
  /* sans-objet : personne n'avait besoin du secours. sans-cle : BREVO_API_KEY
     n'est pas dans l'environnement de cette fonction. sans-adresse : cet
     administrateur n'a pas d'e-mail dans Firebase Auth. refuse : Brevo a dit
     non. envoye : parti. */
  let secoursEtat = sansPoussee.length ? "a-faire" : "sans-objet";
  if (!cleBrevoPresente() && sansPoussee.length) secoursEtat = "sans-cle";
  for (const uid of sansPoussee.slice(0, 3)) {
    const a = await adresseAdmin(uid);
    if (!a) { if (secoursEtat === "a-faire") secoursEtat = "sans-adresse"; continue; }
    if (await envoyerCourriel(a, title, body)) {
      courriel = true;
      courriels++;
      secoursEtat = "envoye";
      /* ON NE REVELE JAMAIS L'ADRESSE D'UN AUTRE ADMINISTRATEUR a celui qui
         clique. On dit seulement a l'appelant si SON courriel est parti. */
      if (uidAppelant && uid === String(uidAppelant)) moi.courriel = true;
    } else if (secoursEtat === "a-faire") { secoursEtat = "refuse"; }
  }

  if (trace) {
    try {
      await trace.update({ pousseesEnvoyees: parties, jetonsTrouves: jetons, courrielEnvoye: courriel,
                           /* L'ETAT, DIT ET NON DEVINE. Le journal le deduisait de
                              deux compteurs, et « 0 appareil » se confondait avec
                              « liste illisible » et avec « rien a envoyer ». */
                           envoi: !lectureAdmins ? "illisible"
                                : parties ? "accepte"
                                : jetons ? "refuse"
                                /* AVANT de conclure « personne n'a
                                   d'appareil », il faut avoir fini de
                                   regarder. Sinon on prescrit un geste qui ne
                                   repare rien. */
                                : !lectureAppareils ? "appareils-illisibles"
                                /* « RIEN-TENTE » RECOUVRAIT DEUX PANNES
                                   INCOMPARABLES, et le journal renvoyait « la
                                   raison est dans la ligne au-dessus » — ou il
                                   n'y a aucune raison, puisque c'est le corps
                                   de l'alerte. C'est pourtant LA panne du
                                   28 novembre : aucun administrateur n'a
                                   d'appareil enregistre. Avant, cette ligne
                                   disait « aucun appareil enregistre » en
                                   rouge : la verite, et le geste a faire. Deux
                                   etats, donc, et chacun son geste : rallumer
                                   ses notifications, ou se remettre dans la
                                   collection admins. */
                                : nbAdmins ? "sans-appareil"
                                : "sans-admin",
                           admins: nbAdmins,
                           /* POURQUOI LE SECOURS N'EST PAS PARTI : deux pannes
                              differentes donnaient la meme ligne a l'ecran. Sans cle
                              Brevo, ca se repare avec « firebase functions:secrets:set » ;
                              sans adresse dans Firebase Auth, en ajoutant une adresse au
                              compte. Ce n'est pas la meme journee de travail, et c'est
                              l'argument que ce fichier se fait a lui-meme pour les codes
                              d'erreur de Google. Aucune adresse n'est jamais ecrite ici,
                              seulement « presente » ou « absente ». */
                           secours: secoursEtat,
                           /* « FINI » SEPARE DEUX PANNES QUI S'AFFICHAIENT PAREIL.
                              La trace est ecrite AVANT tout envoi, a 0/0/false, puis
                              mise a jour a la fin. Si la fonction depasse son delai ou
                              si l'instance est tuee entre les deux, elle reste a zero —
                              et le journal affichait « aucun appareil enregistre », une
                              conclusion qu'il n'avait aucun moyen de tirer. Ce drapeau
                              dit si la ligne a ete terminee. */
                           fini: true,
                           /* LE CODE D'ERREUR EXACT. « Envoi refuse » ne dit pas quoi reparer :
                              un jeton mort se reactive en deux gestes, une cle VAPID fausse
                              demande d'aller dans la console Firebase. Ce n'est pas la meme
                              journee de travail, et c'etait invisible. */
                           echecs: echecs.slice(0, 5) });
    } catch (e) { /* la trace vaut mieux qu'aucune trace, meme incomplete */ }
  }
  return { parties: parties, jetons: jetons, courriel: courriel, courriels: courriels,
           lectureAdmins: lectureAdmins, admins: nbAdmins, secours: secoursEtat,
           echecs: echecs.slice(0, 5), moi: moi };
}

/* Une push a UNE personne. Copiee de notifications-push.js, qui ne l'exporte
   pas : la dupliquer ici evite de faire dependre le credit des points du
   fichier des notifications, et un jeton perime est efface des deux cotes de
   la meme facon. */
async function pushToUser(uid, title, body, data, link) {
  await envoyerPush(uid, message(title, body, data, link));
}

/* ══ PREVENIR : POUSSER, ET LAISSER UNE TRACE ══════════════════════════════
   pushToUser envoie une poussée et rien d'autre. Si la personne a refusé les
   notifications ou si son jeton a expiré, le message est perdu pour toujours.
   Un remerciement perdu, c'est le seul retour qu'on avait pour celui qui a
   rendu service — et il ne le saura jamais.

   prevenir() pousse, PUIS écrit une ligne dans userNotifs : la collection que
   la cloche de l'en-tête lit déjà. Même mécanique que la promotion d'une
   découverte, aucune règle Firestore à changer.

   L'identifiant du document est DÉTERMINISTE (« <uid>__<clé> ») : si le
   déclencheur se rejoue — Firestore le fait — on réécrit la même ligne au lieu
   d'en empiler une seconde. Et read vaut vrai quand la poussée est partie :
   celui qui a déjà vu la notification n'a pas en plus une pastille à éteindre. */
async function prevenir(uid, titre, corps, data, lien, cle) {
  if (!uid) return;
  /* « read: pousse » n'est vrai que si AU MOINS un appareil a recu la poussee :
     la pastille de la cloche reste allumee pour qui n'a rien vu passer. */
  const r = await envoyerPush(uid, message(titre, corps, data, lien));
  const pousse = r.parties > 0;
  try {
    const ligne = Object.assign({
      to: String(uid), title: titre, body: corps,
      read: pousse, createdAt: FieldValue.serverTimestamp()
    }, data || {});
    await db.collection("userNotifs").doc(String(uid) + "__" + String(cle)).set(ligne, { merge: true });
  } catch (e) { console.warn("trace userNotifs:", e && e.message); }
}

module.exports = { sendToAdmins, pushToUser, prevenir,
                   /* LA PORTE DE SORTIE PARTAGEE. Tout fichier qui envoie une
                      poussee passe par envoyerPush : c'est ce qui garantit
                      qu'une personne recoit ses notifications sur TOUS ses
                      appareils, et qu'un jeton mort n'emporte pas sa position
                      ni son rayon de zone. jetonsDuDoc sert aux envois en lot,
                      qui lisent la collection entiere en une fois. */
                   envoyerPush, envoyerLot, jetonsDe, jetonsDuDoc, message, jetonMort, APP_URL,
                   /* Exporte pour que le banc d'essai puisse verifier qu'un
                      document illisible n'est pas pris pour un compte sans
                      appareil. Rien d'autre ne l'appelle. */
                   compteurLectureJetons };
