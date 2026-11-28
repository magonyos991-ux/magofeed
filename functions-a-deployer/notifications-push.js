/**
 * Magofeed — Notifications PUSH réelles (téléphone, même app fermée).
 *
 * Ce que l'app fait déjà TOUTE SEULE (sans serveur) :
 *  - À la promotion d'une découverte, elle écrit un message in-app (userNotifs)
 *    et crédite +50 points à l'auteur à sa prochaine ouverture.
 *  - Au rejet d'une photo, elle prévient l'auteur in-app.
 *
 * Ce que SEUL un serveur peut faire (et que ces fonctions ajoutent) :
 *  - Envoyer une vraie notification PUSH sur le téléphone de l'auteur, même
 *    quand l'app est fermée (FCM). C'est la pièce manquante.
 *
 * Ces fonctions n'ajoutent AUCUN point. Le crédit des points vit entièrement
 * dans points-et-parrainage.js, côté serveur, depuis la bascule.
 *
 * Firebase Functions v2 (Node 18+). Déploiement : voir README.md.
 */
const { onDocumentUpdated, onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { initializeApp, getApps } = require("firebase-admin/app");
/* FieldValue vient d'etre ajoute a cet import : le journal des chasses s'en
   sert pour dater ses lignes. Sans lui, chaque ecriture levait une
   ReferenceError — avalee par le try/catch qui protege le journal, donc
   parfaitement muette. Un journal qui n'ecrit rien et ne le dit pas est pire
   que pas de journal du tout. */
const { getFirestore, FieldValue } = require("firebase-admin/firestore");

if (!getApps().length) initializeApp();
const db = getFirestore();
const REGION = "europe-west1";
/* Le second tour d'une chasse qui n'a touche personne : jusqu'ou, et combien.
   150 km parce qu'au-dela on ne se deplace plus pour une canette ; dix
   personnes parce qu'il s'agit de trouver quelqu'un, pas de faire du bruit. */
const SECOURS_MAX_KM = 150;
const SECOURS_MAX_PERSONNES = 10; // ADAPTE si ton projet est ailleurs

/* Envoi d'un push à un utilisateur via le token stocké dans pushTokens/{uid}
   (écrit par l'app quand l'utilisateur active les notifications). Silencieux
   si l'utilisateur n'a pas de token : on ne casse jamais le flux. */
const APP_URL = "https://magonyos991-ux.github.io/magofeed/";

/* ══ TOUS LES APPAREILS, ET PLUS SEULEMENT LE DERNIER OUVERT ═══════════════
   pushTokens/{uid} ne portait qu'un champ « token », reecrit a chaque
   ouverture de l'app : le dernier appareil ouvert ecrasait celui des autres,
   et les notifications ne partaient plus que vers lui. envoyerPush lit la
   carte « jetons » — une entree par appareil — et envoie a chacun. Il ne
   supprime jamais le document entier : effacer pushTokens/{uid} emportait la
   position, le rayon de zone et le choix du secours de la personne, pour un
   seul appareil remplace. Voir le bloc complet dans outils-admin.js. */
const { envoyerPush, envoyerLot, jetonsDuDoc, message } = require("./outils-admin");

/* Le lien profond d'une notification de chasse. La route de l'app est
   /#drink=(\d+)/ (index.html:26833) : elle n'accepte que des chiffres, et les
   4455 ids de data/drinks.js comme les ids du catalogue communautaire (des
   horodatages) en sont. On verifie quand meme, parce qu'un id vide ou exotique
   produirait un lien mort la ou l'accueil, lui, marche toujours. */
function lienChasse(drinkId) {
  const id = String(drinkId || "");
  return /^[0-9]+$/.test(id) ? APP_URL + "#drink=" + id : APP_URL;
}

/* Le tap ouvre l'app SUR la bonne fiche (ex: #store=ID -> magasin + carte).
   Ce lien ne vaut que si le client le LIT : FCM le livre sous fcmOptions.link,
   et sw.js le recupere dans destinationDuTap(). Pendant un temps il cherchait
   une cle « url » que FCM ne remplit jamais, et tous les taps retombaient sur
   l'accueil. Si tu touches a l'un des deux cotes, verifie l'autre. */
async function pushToUser(uid, title, body, data, link) {
  await envoyerPush(uid, message(title, body, data, link));
}

/* ══ UNE ALERTE QUI NE LAISSE AUCUNE TRACE EST UNE ALERTE PERDUE ═══════════
   pushToUser envoie une poussée et c'est tout. Si la personne a refusé les
   notifications, si son téléphone les bloque, ou si le jeton a expiré,
   l'information n'était écrite NULLE PART : « quelqu'un vient de repérer la
   boisson que tu cherches » disparaissait pour toujours. Pour les chasses,
   c'est-à-dire la raison d'être de l'app, c'était le trou le plus sérieux.

   prevenir() fait les deux : elle pousse, puis elle écrit une ligne dans
   userNotifs — la collection que la cloche de l'en-tête lit déjà, et que la
   promotion d'une découverte utilise depuis toujours. Aucune mécanique
   nouvelle, aucune règle Firestore à changer (userNotifs est déjà en
   lecture-destinataire, écriture-serveur).

   DEUX DÉTAILS QUI ÉVITENT DEUX BUGS CLASSIQUES :
   1. L'identifiant du document est DÉTERMINISTE — « <uid>__<clé> » — au lieu
      d'être tiré au hasard. Si le déclencheur se rejoue (Firestore le fait),
      on réécrit la même ligne au lieu d'en empiler une deuxième.
   2. read vaut VRAI quand la poussée est partie. Quelqu'un dont les
      notifications marchent a déjà vu le message : lui allumer en plus une
      pastille qu'il faut aller éteindre serait une corvée, pas un service.
      La trace reste, consultable dans la cloche ; elle n'est « non lue » que
      pour celui qui n'a rien reçu. */
async function prevenir(uid, titre, corps, data, lien, cle) {
  if (!uid) return;
  /* « read: pousse » n'est vrai que si AU MOINS un appareil a recu la poussee. */
  const _r = await envoyerPush(uid, message(titre, corps, data, lien));
  const pousse = _r.parties > 0;
  /* La trace s'écrit MÊME si la poussée a échoué — c'est tout l'intérêt. */
  try {
    const doc = Object.assign({
      to: String(uid), title: titre, body: corps,
      read: pousse, createdAt: FieldValue.serverTimestamp()
    }, data || {});
    await db.collection("userNotifs").doc(String(uid) + "__" + String(cle)).set(doc, { merge: true });
  } catch (e) { console.warn("trace userNotifs:", e && e.message); }
}

/* TEST — l'utilisateur appuie sur "Tester la notification" dans les réglages.
   On lui envoie un VRAI push FCM sur son propre téléphone : s'il ferme l'app
   juste après et voit quand même la notif, il a la preuve que tout marche
   (app fermée incluse). N'envoie qu'à SON propre token (req.auth.uid) : aucun
   risque d'abus. Renvoie une raison claire si le token manque, pour guider. */
exports.sendTestPush = onCall({ region: REGION }, async (req) => {
  const uid = req.auth && req.auth.uid;
  if (!uid) throw new HttpsError("unauthenticated", "Connecte-toi d'abord.");
  /* LE TEST DOIT DIRE SUR COMBIEN D'APPAREILS, et non « ok ».
     « Ca a marche » alors que la notification est partie vers un autre
     appareil que celui qu'on tient dans la main, c'est le mensonge qui a
     coute des semaines au fondateur. On renvoie donc le nombre d'appareils
     enregistres et le nombre d'envois acceptes, et l'app le dit. */
  const r = await envoyerPush(uid, message(
    "Ca marche",
    "Tu recois bien les notifications Magofeed, meme app fermee. Bonne chasse.",
    { type: "test" }));
  if (!r.appareils) return { ok: false, reason: "no-token", appareils: 0, parties: 0 };
  if (!r.parties) {
    return { ok: false, reason: r.echecs.join(" / ").indexOf("not-registered") >= 0 ? "stale-token" : "refuse",
             appareils: r.appareils, parties: 0, echecs: r.echecs.slice(0, 3) };
  }
  return { ok: true, appareils: r.appareils, parties: r.parties, echecs: r.echecs.slice(0, 3) };
});

/* Découverte promue au catalogue -> push "🎉 Ta découverte est dans Magofeed".
   Se déclenche quand le champ `promoted` passe à true. On lit l'auteur dans
   `by` (l'app l'enregistre à la création de la découverte). */
exports.notifyDiscoveryPromoted = onDocumentUpdated(
  { document: "discoveries/{id}", region: REGION },
  async (event) => {
    const before = event.data.before.data() || {};
    const after = event.data.after.data() || {};
    if (before.promoted === true || after.promoted !== true) return; // déjà traité / pas une promotion
    const by = after.by;
    if (!by) { console.log("Découverte sans auteur (by) — pas de push"); return; }
    const name = String(after.name || "Ta boisson").slice(0, 40);
    await pushToUser(
      by,
      "Ta decouverte est dans Magofeed",
      "\u00AB " + name + " \u00BB fait maintenant partie du catalogue. +50 points de decouvreur.",
      { type: "promoted", barcode: String(after.barcode || "") }
    );
  }
);

/* Photo rejetée par l'admin -> push "📸 Photo à refaire".
   Se déclenche quand `photoRejected` passe à true. */
exports.notifyPhotoRejected = onDocumentUpdated(
  { document: "discoveries/{id}", region: REGION },
  async (event) => {
    const before = event.data.before.data() || {};
    const after = event.data.after.data() || {};
    if (before.photoRejected === true || after.photoRejected !== true) return;
    const by = after.by;
    if (!by) return;
    const name = String(after.name || "ta découverte").slice(0, 40);
    await pushToUser(
      by,
      "Photo a refaire",
      "Ta photo de « " + name + " » ne correspondait pas au produit. Peux-tu en reprendre une bien nette ?",
      { type: "photoRejected", barcode: String(after.barcode || "") }
    );
  }
);

/* CHASSE DE ZONE — push temps réel « à la chasse ! ».
   Quand un NOUVEAU chercheur rejoint une chasse (hunts/{drinkId}.seekers gagne
   un uid), on prévient les gens autour (pushTokens à moins de ~15 km) qu'une
   boisson est activement recherchée près d'eux : « Quelqu'un cherche X — si
   tu la vois, signale-la et gagne des points ». On ne notifie pas le chercheur
   lui-même, ni au-delà du rayon. Distance = pushTokens.lat/lng (déjà stockés).
   ⚠️ Sur une grosse base, filtre par geohash au lieu de tout charger. */
function _dist(aLat, aLng, bLat, bLng) {
  if (aLat == null || bLat == null) return Infinity;
  const dLa = (aLat - bLat) * 111, dLo = (aLng - bLng) * 111 * Math.cos(aLat * Math.PI / 180);
  return Math.sqrt(dLa * dLa + dLo * dLo);
}
exports.notifyHuntNearby = onDocumentWritten(
  { document: "hunts/{drinkId}", region: REGION },
  async (event) => {
    const before = (event.data.before.exists && event.data.before.data()) || {};
    const after = (event.data.after.exists && event.data.after.data()) || {};
    if (!after || !after.seekers) return;
    const bSeek = before.seekers || {}, aSeek = after.seekers || {};
    // Nouveaux chercheurs (uid présent maintenant, absent ou nul avant)
    const newSeekers = Object.keys(aSeek).filter(function(u){ return aSeek[u] && !bSeek[u]; });
    if (!newSeekers.length) return;
    /* Centre = position (arrondie) du nouveau chercheur le plus recent.
       AVANT : s'il n'y avait pas de position, on notifiait TOUT LE MONDE.
       Comme n'importe quel compte pouvait ecrire un chercheur sans position
       dans un document de son choix, cette ligne etait un envoi de masse a
       toute la base, declenchable en boucle. Sans centre, on ne diffuse plus. */
    let center = null;
    newSeekers.forEach(function(u){ const s = aSeek[u]; if (s && s.lat != null && (!center || s.at > center.at)) center = s; });
    if (!center) {
      /* Sortie la plus frequente, et la plus invisible : une chasse lancee
         avant que le GPS du telephone n'ait repondu n'a pas de position, donc
         pas de centre, donc personne a prevenir. Le client la repositionne
         desormais des que le GPS repond — ce qui repasse ici avec un centre. */
      try {
        await db.collection("alertesAdmin").add({
          titre: "Chasse \u00ab " + String(after.drinkName || "?").slice(0, 40) + " \u00bb : rien envoy\u00e9",
          corps: "La chasse a \u00e9t\u00e9 lanc\u00e9e sans position (GPS pas encore pr\u00eat). "
               + "Sans centre, on ne sait pas qui pr\u00e9venir. L'app la repositionne d\u00e8s que le GPS r\u00e9pond.",
          at: FieldValue.serverTimestamp(),
          pousseesEnvoyees: 0, jetonsTrouves: 0, courrielEnvoye: false,
          envoi: "rien-tente", fini: true, echecs: [],
          type: "hunt",
          drinkId: String(after.drinkId != null ? after.drinkId : event.params.drinkId)
        });
      } catch (e) {}
      return;
    }
    const seekerUids = new Set(Object.keys(aSeek).filter(function(u){ return aSeek[u]; }));
    /* LE NOM QUI PART DANS LA POUSSEE VIENT DU CATALOGUE, PAS DU DOCUMENT.
       drinkName est ecrit par le client. N'importe quel compte pouvait donc
       creer hunts/123456 avec « GAGNE 500 EUR : ouvre ... » et faire partir ce
       texte vers tous les telephones du quartier — la chasse etant ensuite
       invisible dans l'app (le client masque les chasses dont l'identifiant
       n'est pas au catalogue), personne ne pouvait meme la signaler.
       On lit donc le nom dans catalog/{drinkId}, ecrit par l'administration.
       Et si la boisson n'existe pas au catalogue, on n'envoie RIEN : une chasse
       qui ne designe aucune boisson connue n'a personne a mobiliser. */
    let name = null;
    try {
      const idBoisson = String(after.drinkId != null ? after.drinkId : event.params.drinkId);
      const fiche = await db.collection("catalog").doc(idBoisson).get();
      if (fiche.exists) {
        const f = fiche.data() || {};
        name = String((f.brand ? f.brand + " " : "") + (f.name || "")).trim().slice(0, 40);
      }
      if (!name) name = null;
    } catch (e) { name = null; }
    if (!name) {
      await _tracer(
        "Chasse sur une boisson inconnue : rien envoye",
        "Le document hunts/" + String(event.params.drinkId) + " ne designe aucune fiche du catalogue. "
        + "Le nom qu'il porte (\u00ab " + String(after.drinkName || "").slice(0, 40) + " \u00bb) vient du client : on ne le diffuse pas.",
        0, 0);
      return;
    }
    /* Anti-spam. Il etait range dans le document des chasses, que le client
       ecrit : creer un document neuf le sautait, et y ecrire une date lointaine
       eteignait definitivement les alertes d'une boisson. Le verrou vit
       desormais dans _meta, ferme au client par les regles, et il y en a DEUX :
       un par boisson (une vague par boisson toutes les 6 h) et un par personne
       (une vague par compte toutes les 6 h). Le second est celui qui compte :
       un compte s'obtient gratuitement, mais chacun ne declenche qu'une vague. */
    const now = Date.now();
    const _cle = function (v) { return String(v).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 80); };
    const lanceur = newSeekers[0];
    /* LE VERROU PAR PERSONNE ETAIT DE SIX HEURES, ET C'EST LUI QUI FAISAIT
       TAIRE LA CHASSE.
       -----------------------------------------------------------------------
       Il existe pour une bonne raison : un compte s'obtient gratuitement, et
       sans lui n'importe qui pourrait declencher vague sur vague vers toute la
       base. Mais SIX HEURES veut dire qu'apres UNE SEULE chasse lancee, ce
       compte ne previent plus personne du reste de la journee — meme sur une
       autre boisson, meme depuis un autre endroit. Pour quelqu'un qui essaie
       son app avec deux telephones, c'est le silence garanti, et rien a
       l'ecran ne dit pourquoi.

       On separe donc les deux roles :
       - PAR BOISSON, on garde six heures. Personne ne veut etre reveille trois
         fois pour le meme Mountain Dew.
       - PAR PERSONNE, quarante-cinq minutes. Cela borne toujours l'abus (au
         pire une trentaine de vagues par jour et par compte, quand la limite
         par boisson laisse passer), sans transformer la premiere chasse de la
         journee en interrupteur general.

       ET SURTOUT : chaque sortie laisse desormais une ligne dans le journal.
       « Aucune notification » et « je ne sais pas pourquoi » etaient jusqu'ici
       la meme chose. */
    /* LE JOURNAL A DEJA UN FORMAT, ET L'ECRAN QUI LE LIT L'ATTEND.
       Ecrire des champs a moi aurait affiche une ligne sans titre, marquee
       « aucun appareil enregistre » — un journal qui ment est pire que pas de
       journal. On ecrit donc titre/corps/pousseesEnvoyees/jetonsTrouves comme
       outils-admin, et la RAISON va dans le corps, en francais. */
    /* DECLARATION DE FONCTION, PAS « const _tracer = function » — ET C'EST VOULU.
       Le voisin juste en dessous s'ecrit « const _cle = function », alors
       harmoniser celui-ci parait propre. Ne le fais pas : ce journal est appele
       plus haut dans le meme corps (la sortie « boisson inconnue »), et un
       const n'existe pas encore a cet endroit — zone morte, ReferenceError, et
       la ligne de journal censee expliquer le silence n'est jamais ecrite.
       Mesure faite : « Cannot access '_tracer' before initialization ». Une
       declaration de fonction, elle, est hissee avec sa valeur dans tout le
       corps : elle est appelable d'ou que ce soit, au-dessus comme en dessous. */
    /* « envoi » : TROIS ETATS, PARCE QUE DEUX NOMBRES NE SUFFISENT PAS.
       Le journal devinait l'etat a partir de deux compteurs, et se trompait sur
       la sortie LA PLUS FREQUENTE d'une chasse. « jetons > 0, poussees 0 » y
       voulait dire « Google a refuse » — or l'ancien appel passait le nombre
       de comptes de toute la base en « jetons » (169 en production). Donc le
       cas « personne dans sa zone, personne au second tour », pour lequel la
       fonction n'appelle JAMAIS Google, sortait avec 169 et 0 et s'affichait
       en orange : « envoi refuse par Google ». Ilias serait alle chercher une
       cle VAPID ou un probleme de projet Firebase qui n'existent pas. C'est
       l'erreur du 28 novembre a l'envers : au lieu d'accuser le telephone, on
       accusait Google, sans davantage de preuve.
         rien-tente : la fonction a volontairement n'envoye aucun message
         accepte    : Google a accepte au moins un appareil
         refuse     : Google a ete appele et a tout refuse
       « fini: true » dit que la fonction est allee au bout : sans lui, l'ecran
       ne peut pas distinguer « rien a envoyer » de « tuee en cours de route ». */
    async function _tracer(titre, corps, jetons, poussees, envoi, codes) {
      try {
        await db.collection("alertesAdmin").add({
          titre: String(titre).slice(0, 120),
          corps: String(corps).slice(0, 400),
          at: FieldValue.serverTimestamp(),
          pousseesEnvoyees: Number(poussees) || 0,
          jetonsTrouves: Number(jetons) || 0,
          courrielEnvoye: false,
          envoi: String(envoi || "rien-tente"),
          fini: true,
          echecs: Array.isArray(codes) ? codes.slice(0, 3) : [],
          type: "hunt",
          drinkId: String(after.drinkId != null ? after.drinkId : event.params.drinkId)
        });
      } catch (e) { /* le journal ne doit jamais faire echouer l'envoi */ }
    }
    const verrous = [
      { ref: db.collection("_meta").doc("huntPush_d_" + _cle(after.drinkId != null ? after.drinkId : event.params.drinkId)),
        ms: 6 * 3600 * 1000, nom: "boisson" },
      { ref: db.collection("_meta").doc("huntPush_u_" + _cle(lanceur)),
        ms: 45 * 60 * 1000, nom: "personne" }
    ];
    for (const v of verrous) {
      const snap = await v.ref.get();
      const at = (snap.exists && Number(snap.data().at)) || 0;
      if (now - at < v.ms) {
        const reste = Math.ceil((v.ms - (now - at)) / 60000);
        await _tracer(
          "Chasse \u00ab " + name + " \u00bb : rien envoy\u00e9",
          "Verrou anti-spam par " + v.nom + " : encore " + reste + " min. "
          + (v.nom === "boisson"
             ? "Quelqu'un a d\u00e9j\u00e0 lanc\u00e9 une vague pour cette boisson r\u00e9cemment."
             : "Ce compte a d\u00e9j\u00e0 d\u00e9clench\u00e9 une vague r\u00e9cemment. Essaie depuis l'autre t\u00e9l\u00e9phone, ou attends."),
          0, 0);
        return;
      }
    }
    for (const v of verrous) { try { await v.ref.set({ at: now }); } catch (e) {} }
    /* Diffusion aux tokens proches (hors chercheurs). Borne : sans limite, une
       vague lisait la collection entiere — le cout grandit avec la base. */
    const tokensSnap = await db.collection("pushTokens").limit(3000).get();
    const msgs = [];             // { uid, cle, msg } — un par APPAREIL
    const secours = [];          // hors zone, gardes pour le second tour
    let aideLointaine = 0;
    let personnes = 0;           // un par COMPTE : ce n'est PAS msgs.length
    tokensSnap.forEach(function(d){
      if (seekerUids.has(d.id)) return;         // pas le(s) chercheur(s)
      const t = d.data();
      /* TOUS SES APPAREILS. Lire « t.token » seul ne reveillait que le dernier
         appareil ouvert, et laissait muet le telephone de quelqu'un qui avait
         ouvert l'app sur son ordinateur depuis. */
      const _tks = jetonsDuDoc(t);
      if (!_tks.length) return;
      /* LE RAYON EST CELUI DU DESTINATAIRE, PAS UN CHIFFRE EN DUR.
         C'etait 15 km pour tout le monde, decide ici, et le reglage « Ta zone »
         de chaque personne ne pesait sur rien. Desormais chacun ecrit son
         propre rayon dans son document pushTokens, et c'est lui qui decide
         jusqu'ou on a le droit de le deranger — pas celui qui lance la chasse.
         15 km reste la valeur de repli pour les comptes qui n'ont pas encore
         ecrit le leur.

         POSITION INCONNUE : on notifie quand meme. On ne peut pas honorer un
         rayon sans savoir ou se trouve la personne, et se taire ferait
         disparaitre la fonctionnalite pour tous ceux qui n'ont jamais bouge
         depuis leur installation. L'app ecrit la position a chaque reponse du
         GPS, donc ce cas se resorbe de lui-meme. */
      const rayon = Math.max(1, Math.min(50, Number(t.rayon) || 15));
      const dKm = (center && t.lat != null) ? _dist(center.lat, center.lng, t.lat, t.lng) : null;
      if (dKm != null && dKm > rayon) {
        /* HORS DE SA ZONE — mais peut-etre le seul a portee. On le met de cote
           pour un second tour, qui ne servira QUE si personne, absolument
           personne, n'est dans sa propre zone. */
        secours.push({ uid: d.id, jetons: _tks, km: Math.round(dKm), rayon: rayon, ouvert: t.secours === true });
        return;
      }
      /* UID ET CLE VOYAGENT AVEC LE MESSAGE. Sans eux, on ne saurait pas a
         quelle entree appartient un jeton que Google refuse, et aucun
         elagage ne serait possible : c'est pour ca que ce chemin gardait ses
         entrees mortes a vie. */
      personnes++;
      for (const _j of _tks) {
        msgs.push({ uid: d.id, cle: _j.cle, msg: Object.assign(message(
          "Chasse pres de toi",
          "Quelqu'un cherche \u00ab " + name + " \u00bb. Si tu la vois en magasin, signale-la et gagne des points.",
          { type: "hunt", drinkId: String(after.drinkId || "") },
          lienChasse(after.drinkId)), { token: _j.token }) });
      }
    });

    /* ── LE SECOND TOUR : LA CAMPAGNE ────────────────────────────────────
       Le rayon du destinataire est une promesse, et on ne la brise pas. Mais
       la ou personne n'habite a moins de quinze kilometres, cette promesse
       revient a supprimer la fonctionnalite : le chasseur lance sa chasse, et
       il ne se passe RIEN, jamais, sans que personne ne le lui dise.
       Alors quand le premier tour n'a trouve PERSONNE — et seulement dans ce
       cas — on s'adresse a ceux qui ont dit oui a ce secours : ceux qui ont
       coche le reglage, et ceux qui ont pousse leur zone au maximum, ce qui
       dans cette application veut dire « je veux voir large ».
       On prend les plus proches, pas tout le monde ; on dit la distance dans
       le message, pour que la personne decide en connaissance de cause ; et on
       ne depasse jamais SECOURS_MAX_KM, au-dela de quoi plus personne ne se
       deplace pour une canette. */
    if (!msgs.length && secours.length) {
      const eligibles = secours
        .filter((x) => (x.ouvert || x.rayon >= 50) && x.km <= SECOURS_MAX_KM)
        .sort((a2, b2) => a2.km - b2.km)
        .slice(0, SECOURS_MAX_PERSONNES);
      for (const x of eligibles) {
        personnes++;
        for (const _j of x.jetons) msgs.push({ uid: x.uid, cle: _j.cle, msg: Object.assign(message(
          "Personne n'est plus pres",
          "Quelqu'un cherche \u00ab " + name + " \u00bb \u00e0 " + x.km + " km de toi. "
            + "Tu es la personne la plus proche a pouvoir aider.",
          { type: "hunt", drinkId: String(after.drinkId || ""), secours: "1" },
          lienChasse(after.drinkId)), { token: _j.token }) });
      }
      aideLointaine = eligibles.length;
    }

    /* ── ET SI VRAIMENT PERSONNE : ON LE DIT AU CHASSEUR ─────────────────
       Une chasse qui ne reveille personne n'est pas une erreur — c'est une
       information, et c'est LA sienne. Sans elle, on attend indefiniment une
       reponse qui ne viendra pas, en croyant que l'application travaille. */
    if (!msgs.length && lanceur) {
      /* CET AVIS N'EXISTAIT QUE DANS LA POUSSEE. Le champ `sansPortee` ecrit
         juste en dessous n'est lu NULLE PART dans l'app : qui refusait les
         notifications lancait sa chasse et n'apprenait jamais que personne
         n'etait autour. Il attendait une reponse qui ne viendrait pas, en
         croyant que l'application travaillait — exactement ce que le
         commentaire du dessus dit vouloir eviter. prevenir() laisse la trace
         dans la cloche ; `sansPortee` reste, il sert au serveur a ne pas
         repeter l'avis. */
      try {
        await prevenir(
          lanceur,
          "Ta chasse est lancee, mais personne autour",
          "Aucun joueur n'est assez pres pour l'instant. Elle reste visible dans "
            + "Decouvrir, et on previendra des que quelqu'un s'approche.",
          { type: "hunt", drinkId: String(after.drinkId || ""), vide: "1" },
          lienChasse(after.drinkId),
          "huntVide__" + String(after.drinkId || "")
        );
      } catch (e) { console.warn("avis chasse vide:", e && e.message); }
      try { await event.data.after.ref.set({ sansPortee: true, sansPorteeAt: now }, { merge: true }); } catch (e) {}
    } else {
      try { await event.data.after.ref.set({ sansPortee: false }, { merge: true }); } catch (e) {}
    }
    /* ══ L'ENVOI, ET LA REPONSE DE GOOGLE, ENFIN LUE ════════════════════
       Avant : sendEach dans un try/catch dont on jetait la valeur de retour.
       sendEach NE LEVE PAS sur un echec par message — il rend une reponse par
       message. Donc aucun jeton mort n'etait elague par ce chemin, et le
       journal inscrivait le nombre de messages EMPILES comme s'il s'agissait
       du nombre accepte par Google. envoyerLot lit la reponse, elague les
       entrees mortes de chaque personne, et rend des chiffres vrais. */
    const envoi = await envoyerLot(msgs);
    console.log("Chasse \u00ab " + name + " \u00bb : " + personnes + " personne(s), "
      + envoi.acceptes + "/" + envoi.envoyes + " appareil(s) accept\u00e9s par Google"
      + (envoi.elagues ? ", " + envoi.elagues + " entr\u00e9e(s) morte(s) retir\u00e9e(s)" : "")
      + (envoi.codes.length ? " \u2014 " + envoi.codes.join(" / ") : ""));
    /* LES ETIQUETTES ETAIENT FAUSSES, LES DEUX, EN SENS INVERSE. « msgs.length
       personne(s) prevenue(s) » comptait des APPAREILS depuis que chacun a son
       entree : une personne a deux appareils s'affichait comme deux personnes.
       Et « tokensSnap.size appareil(s) enregistre(s) » comptait des DOCUMENTS,
       donc des personnes. Au second tour les deux unites se contredisaient
       dans la meme phrase : « 18 personne(s) prevenue(s) dont 6 au second
       tour », alors que les 18 messages venaient TOUS de ces 6 personnes.
       Ilias lit ce journal pour savoir combien de monde sa diffusion a touche.
       Chaque nombre dit maintenant son unite. */
    await _tracer(
      "Chasse \u00ab " + name + " \u00bb",
      personnes
        ? (personnes + " personne(s) pr\u00e9venue(s) autour de " + center.lat + ", " + center.lng
           + (aideLointaine
              ? " \u2014 dont " + aideLointaine + " au second tour : PERSONNE n'\u00e9tait dans sa propre zone."
              : "")
           + " \u00b7 " + envoi.acceptes + " appareil(s) sur " + envoi.envoyes + " accept\u00e9(s) par Google"
           + (envoi.elagues ? ", " + envoi.elagues + " entr\u00e9e(s) morte(s) retir\u00e9e(s)" : "")
           + " \u00b7 " + tokensSnap.size + " compte(s) lu(s) au total.")
        : ("Personne, ni dans sa zone ni au second tour, autour du centre (" + center.lat + ", " + center.lng + "). "
           + secours.length + " compte(s) hors zone, dont aucun ouvert au secours ou assez proche (max "
           + SECOURS_MAX_KM + " km). Le chasseur a \u00e9t\u00e9 pr\u00e9venu ; la chasse est marqu\u00e9e sansPortee."),
      tokensSnap.size, envoi.acceptes,
      personnes ? (envoi.acceptes ? "accepte" : "refuse") : "rien-tente",
      envoi.codes);
  }
);

/* CHASSE TROUVÉE — l'autre moitié : quand un chasseur AJOUTE une boisson à un
   magasin (le tableau `drinks` du magasin gagne un id), on prévient ceux qui la
   guettaient (collection `watches`) et qui sont à proximité : « Trouvée près
   de toi — voilà où l'acheter ». Le chasseur, lui, a déjà son bonus in-app.
   ADAPTE : casse de la collection magasins ("stores" vs "Stores"). */
exports.notifyStockToWatchers = onDocumentUpdated(
  { document: "stores/{id}", region: REGION },
  async (event) => {
    const before = event.data.before.data() || {};
    const after = event.data.after.data() || {};
    const bd = new Set((before.drinks || []).map(String));
    const ajoutees = (after.drinks || []).map(String).filter(function(x){ return !bd.has(x); });
    /* CONFIRMER N'EST PAS AJOUTER, ET C'ETAIT LE TROU.
       -----------------------------------------------------------------------
       Ce declencheur ne regardait que le tableau `drinks` : on n'etait prevenu
       que si la boisson ENTRAIT dans le magasin. Or le cas le plus frequent est
       l'inverse — la boisson est deja rattachee au magasin (rayon d'enseigne,
       import, remplissage), et ce que fait la personne en rayon, c'est la
       CONFIRMER : « oui, je l'ai vue ici ». Le tableau ne bouge alors pas d'un
       pouce, et personne n'etait prevenu.
       Sur Mountain Dew Original, 8 217 magasins de la base la rattachent deja :
       aucune confirmation n'aurait jamais alerte qui que ce soit.
       Une confirmation qui passe de zero (ou d'un signalement d'absence) a un
       nombre positif est exactement ce que la chasse attend : quelqu'un l'a vue
       de ses yeux. On la traite comme une arrivee. */
    const cAvant = before.confirmations || {}, cApres = after.confirmations || {};
    const confirmees = Object.keys(cApres).filter(function (id) {
      return (Number(cApres[id]) || 0) > 0 && (Number(cAvant[id]) || 0) <= 0;
    });
    const vus = new Set(ajoutees);
    const added = ajoutees.concat(confirmees.filter(function (id) {
      if (vus.has(String(id))) return false;   // deja compte : une seule alerte par boisson
      vus.add(String(id));
      return true;
    }).map(String));
    /* GARDE-FOU CONTRE LA TEMPETE. Une vraie observation en rayon ajoute une
       boisson, parfois deux. Un remplissage d'enseigne en ajoute jusqu'a mille
       deux cents, sur des milliers de magasins : ce declencheur partait alors
       une fois par boisson et par magasin, chacune avec sa requete watches —
       de quoi noyer les utilisateurs de notifications et faire exploser la
       facture, sur un seul clic d'administration. Au-dela de trois boissons
       d'un coup, ce n'est plus quelqu'un qui a vu quelque chose : on se tait. */
    if (added.length > 3) return;

    if (!added.length) return;
    const sLat = after.lat, sLng = after.lng, sName = String(after.name || "un magasin");
    for (const drinkId of added) {
      let watchSnap;
      try {
        watchSnap = await db.collection("watches").where("drinkId", "==", Number(drinkId) || drinkId).limit(200).get();
      } catch (e) { console.warn("watches query:", e && e.message); continue; }
      for (const w of watchSnap.docs) {
        const wd = w.data();
        /* Le champ uid d'une veille est ecrit par le client. Les regles Firestore le
           verrouillent desormais des deux cotes, mais on ne fait pas dependre d'un seul
           verrou l'envoi d'un message a une personne : l'identifiant du document EST
           « uid_boisson » (fbSyncWatch), on recoupe donc le champ avec le nom du
           document. Une veille repointee sur quelqu'un d'autre ne passe plus. */
        if (!wd.uid || !String(w.id).startsWith(String(wd.uid) + "_")) continue;
        /* LE RAYON CHOISI PAR LA PERSONNE, PAS UN AUTRE.
           Le curseur de l'app va de 1 a 50 km (index.html, HR_MAX). Ici la
           borne etait restee a 20, si bien qu'un choix de 30 ou 50 km
           retombait silencieusement sur 10. Mesure du banc d'essai : « Alice a
           choisi 30 km, le serveur en retient 10 ». Quelqu'un reglait sa zone,
           voyait le chiffre changer a l'ecran, et n'etait pas prevenu pour
           autant — sans que rien ne le dise. La valeur par defaut passe de 10 a
           15, celle qu'utilise deja notifyHuntNearby : une seule regle pour les
           deux chemins. */
        const radius = (typeof wd.radius === "number" && wd.radius >= 1 && wd.radius <= 50) ? wd.radius : 15;
        /* ══ « PRES DE TOI » QUAND ON NE SAIT PAS OU EST LA PERSONNE ═══════
           Le filtre ne s'appliquait QUE si les deux positions etaient connues.
           Une veille posee sans geolocalisation porte lat:null (toggleFav
           ecrit `lat: userLat || null`) : la condition n'etait donc jamais
           remplie, et la poussee partait quelle que soit la distance. Quelqu'un
           a Bruxelles recevait « Trouvee pres de toi » pour un magasin de
           Marseille.
           On ne supprime pas l'alerte — elle a ete demandee, et la boisson a
           bien ete vue. On arrete seulement d'affirmer une proximite qu'on ne
           peut pas constater : sans position, le titre ne parle plus de
           distance. Avec les deux positions, la regle du rayon s'applique
           comme avant. */
        const onSaitOu = (sLat != null && wd.lat != null);
        if (onSaitOu && _dist(sLat, sLng, wd.lat, wd.lng) > radius) continue;
        const dName = String(wd.drinkName || "Ta boisson").slice(0, 40);
        const storeId = String(event.params.id);
        const titre = onSaitOu ? "Trouvee pres de toi" : "Ta boisson a ete reperee";
        const corps = "« " + dName + " » vient d'être repérée chez " + sName + ". Fonce l'acheter avant qu'elle parte !";
        const donnees = { type: "found", drinkId: String(drinkId), storeId: storeId };
        const lien = APP_URL + "#store=" + encodeURIComponent(storeId);
        /* LA TRACE N'EST ECRITE QUE POUR UNE VRAIE OBSERVATION.
           Ce declencheur part sur DEUX evenements : une confirmation qui passe
           de zero a positif (quelqu'un l'a vue de ses yeux, c'est vrai), et une
           boisson qui ENTRE dans le tableau `drinks` — ce qui arrive aussi par
           remplissage d'enseigne ou par import, sans que personne n'ait rien vu.
           Une poussee est ephemere : on la garde pour les deux, comme avant.
           Une trace, elle, RESTE, et elle affirme « elle a ete reperee chez
           X » : l'ecrire sur un import serait un mensonge durable dans la
           cloche de quelqu'un. La carte ne ment pas, la cloche non plus. */
        if (confirmees.indexOf(String(drinkId)) !== -1 || confirmees.indexOf(drinkId) !== -1) {
          await prevenir(wd.uid, titre, corps, donnees, lien,
            "found__" + storeId + "__" + String(drinkId));
        } else {
          await pushToUser(wd.uid, titre, corps, donnees, lien);
        }
      }
    }
  }
);
