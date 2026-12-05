/* ══ RETIRER LES COMMENTAIRES SANS AMPUTER LE FICHIER ══════════════════════
   Un controle qui cherche une phrase interdite dans index.html doit d'abord
   retirer les commentaires : ce fichier en contient des milliers, et plusieurs
   CITENT volontairement la phrase fautive pour expliquer pourquoi elle a
   disparu. Sinon le controle echoue sur sa propre explication.

   LE PIEGE, ET IL A COUTE CHER. En HTML, « slash-etoile » n'est PAS un debut
   de commentaire : il ne l'est que dans le JavaScript et le CSS. index.html
   porte a la ligne 808 un attribut accept="image/*". Un simple
   replace(/slash-etoile ... etoile-slash/g, "") y voit un debut de commentaire
   et avale tout jusqu'au prochain etoile-slash REEL, c'est-a-dire 859 lignes.
   Mesure du 28/11/2026 : 1989 faux commentaires avalaient 8982 lignes, soit
   33,4 % du fichier — dont la totalite du panneau « Reglages des
   notifications », dont les boutons « Verifier mes notifications » et
   « Tester la notification ».

   Consequence : les quatre controles d'honnetete de l'ecran etaient des
   controles d'ABSENCE sur un texte qui ne contenait plus l'ecran. Preuve
   faite : les deux phrases interdites du 28 novembre ont ete remises dans ce
   panneau, et les cinq controles du depot ont affiche TOUT EST VERT.

   verifier-textes.mjs et inventaire-textes.mjs connaissaient le piege et le
   contournaient deja, chacun avec sa copie — et leurs copies avaient leur
   propre defaut : elles ignoraient les chaines de caracteres, donc les
   « accept="image/*" » ecrits DANS du JavaScript ouvraient un faux
   commentaire. Mesure du 29/11 : 8 430 caracteres de index.html effaces, et
   huit textes francais reellement visibles invisibles a l'inventaire des
   traductions, qui annoncait 102 au lieu de 110. Elles sont parties, ainsi que
   celle de essai-recalcul-scores.mjs, et outils/essai-nettoyeur.mjs rougit
   maintenant si une nouvelle copie apparait quelque part.

   Le remede vit donc ici, en un seul endroit, avec de quoi verifier qu'il a
   fonctionne : nettoyageFiable() rend les reperes disparus. Un controle qui ne
   verifie pas son propre nettoyage ne mesure rien.
   ────────────────────────────────────────────────────────────────────────── */

/* On remplace par des espaces et non par du vide : les numeros de ligne du
   fichier nettoye restent ceux du fichier d'origine, ce qui permet de citer
   une ligne juste dans un message d'echec. */
const blanc = (s) => s.replace(/[^\n]/g, " ");

/* ══ UN SEUL NETTOYEUR, ET C'EST LE BON ════════════════════════════════════
   CE FICHIER EN AVAIT UN AUTRE, A EXPRESSIONS REGULIERES, ET IL ETAIT AVEUGLE
   LA OU IL NE FAUT PAS. Il effacait tout « // » non precede d'un « : » ET LA
   FIN DE LA LIGNE AVEC — y compris a l'interieur d'une chaine de caracteres.
   Demonstration executee : une phrase interdite posee sur une ligne contenant
   par ailleurs « var _sep = "a // b"; » disparaissait du texte controle, le
   garde-fou affichait tout vert, et la phrase partait bel et bien en ligne. Le
   meme defaut, exactement, que celui que ce depot vient de corriger : un
   controle d'absence qui ne regarde pas le texte livre.

   ET alleger-site.mjs — celui qui fabrique le fichier REELLEMENT publie — en
   avait un troisieme, caractere par caractere, qui savait reconnaitre une
   chaine mais ne retirait un « // » que s'il etait seul sur sa ligne. Un
   commentaire en fin de ligne n'etait donc pas retire, et la premiere
   apostrophe francaise qui s'y trouvait (« ce n'est PAS msgs.length ») ouvrait
   une chaine que rien ne refermait : tout le reste du fichier passait pour du
   texte, et les commentaires suivants partaient en ligne. Mesure : 31,2 %
   retire par le garde-fou, 29,1 % par la production.

   CELUI-CI EST LE SEUL DES TROIS, ET IL PREND LE MEILLEUR DE CHACUN : il lit
   caractere par caractere (donc il sait ce qu'est une chaine), et il retire
   aussi les commentaires de fin de ligne (donc une apostrophe francaise ne
   l'aveugle plus). Les deux seules exceptions sont les cas ou « // » n'est pas
   un commentaire hors chaine : precede de « : » (une URL) ou de « \ » (les
   deux slashs echappes d'une expression rationnelle, comme /^https?:\/\//).

   DEUX MODES, UNE SEULE LOGIQUE. Les garde-fous BLANCHISSENT (les numeros de
   ligne sont conserves, pour pouvoir citer une ligne juste) ; la production
   RETIRE (c'est tout l'objet de l'allegement). alleger-site.mjs verifie en
   plus, pour chaque bloc, que le resultat se compile encore, et livre le bloc
   d'origine si ce n'est pas le cas. */
/* UNE EXPRESSION RATIONNELLE N'EST NI UNE CHAINE NI UNE DIVISION, et l'ignorer
   coutait cher. outils-admin.js:68 contient « .replace(/"/g, "&quot;") » : sans
   cette reconnaissance, le guillemet DANS l'expression ouvre une chaine que
   rien ne referme, et plus un seul commentaire du reste du fichier n'est
   retire. Mesure : le bloc qui cite l'ancien code de la diffusion de zone
   survivait, et le controle « une seule fonction parle a Google » comptait
   deux occurrences de getMessaging() au lieu d'une.

   Un « / » commence une expression rationnelle quand ce qui le precede ne peut
   pas terminer une valeur — apres « = », « ( », « , », « return »… — et une
   division sinon. C'est l'heuristique habituelle, et elle suffit ici. */
const AVANT_REGEX = "(,=:[!&|?{};+-*%~^<>\n";
const MOTS_AVANT_REGEX = ["return", "typeof", "case", "in", "of", "new",
  "delete", "void", "do", "else", "yield", "await", "instanceof"];
function debutDeRegex(out) {
  let k = out.length - 1;
  while (k >= 0 && /\s/.test(out[k])) k--;
  if (k < 0) return true;
  const c = out[k];
  /* « ++ » ET « -- » POSTFIXES TERMINENT UNE VALEUR, DONC « / » EST UNE
     DIVISION. CE QUE LA RELECTURE DU 29/11 A MESURE. « + » et « - » sont dans
     la liste ci-dessus, a juste titre : « a + /motif/.test(b) » est valide.
     Mais le DOUBLE est un operateur postfixe, qui rend une valeur — et
     « ++/motif/ » n'existe pas en JavaScript, on n'incremente pas une
     expression rationnelle. Donc le cas est tranche, pas devine.
     Sans cette ligne : « var part = vus++ / total; var u = "1 / 2 // deux"; »
     voyait une expression commencer au premier « / » et finir au second, la
     chaine etait tronquee, et le resultat NE COMPILAIT PLUS — y compris dans
     le bloc type="module", le seul que alleger-site.mjs ne peut pas verifier
     par compilation. Mesure : deux cas de outils/essai-nettoyeur.mjs. */
  if ((c === "+" || c === "-") && k >= 1 && out[k - 1] === c) return false;
  if (AVANT_REGEX.indexOf(c) !== -1) return true;
  if (/[A-Za-z0-9_$]/.test(c)) {
    let j = k;
    while (j >= 0 && /[A-Za-z0-9_$]/.test(out[j])) j--;
    return MOTS_AVANT_REGEX.indexOf(out.slice(j + 1, k + 1)) !== -1;
  }
  return false;
}
/* La fin de l'expression : le premier « / » non echappe et hors classe
   « [...] », ou un « / » n'a pas besoin d'etre echappe. */
function finDeRegex(js, i) {
  let k = i + 1, ech = false, classe = false;
  while (k < js.length) {
    const c = js[k];
    if (c === "\n") return -1;                  // pas une expression apres tout
    if (ech) { ech = false; k++; continue; }
    if (c === "\\") { ech = true; k++; continue; }
    if (classe) { if (c === "]") classe = false; k++; continue; }
    if (c === "[") { classe = true; k++; continue; }
    if (c === "/") return k;
    k++;
  }
  return -1;
}

function parcourir(js, surCommentaire) {
  let out = "", dans = null, ech = false, i = 0;
  while (i < js.length) {
    const c = js[i], d = js[i + 1];
    if (dans) {
      /* DANS UNE CHAINE : rien n'est un commentaire, meme « // ». */
      out += c;
      if (ech) ech = false;
      else if (c === "\\") ech = true;
      else if (dans === "`" && c === "`") dans = null;
      else if (dans !== "`" && c === dans) dans = null;
      i++; continue;
    }
    if (c === '"' || c === "'" || c === "`") { dans = c; out += c; i++; continue; }
    if (c === "/" && d === "*") {
      const f = js.indexOf("*/", i + 2);
      if (f === -1) { out += surCommentaire(js.slice(i), false); break; }
      out += surCommentaire(js.slice(i, f + 2), false);
      i = f + 2; continue;
    }
    if (c === "/" && d === "/") {
      const avant = i > 0 ? js[i - 1] : "\n";
      /* « : » = une URL hors chaine ; « \ » = le slash final d'une expression
         rationnelle qui suit un slash echappe. */
      if (avant !== ":" && avant !== "\\") {
        let f = js.indexOf("\n", i);
        if (f === -1) f = js.length;
        out += surCommentaire(js.slice(i, f), true);
        i = f; continue;
      }
    }
    if (c === "/" && debutDeRegex(out)) {
      const f = finDeRegex(js, i);
      if (f !== -1) { out += js.slice(i, f + 1); i = f + 1; continue; }
    }
    out += c; i++;
  }
  return out;
}

/* LES COMMENTAIRES D'UN FICHIER .js, BLANCHIS. Le piege HTML
   (« accept="image/*" ») est couvert sans regle speciale : cet asterisque est
   DANS une chaine, donc le scanner n'y voit aucun commentaire. */
export function sansCommentairesJs(src) {
  return parcourir(String(src), (txt) => blanc(txt));
}

/* LA MEME CHOSE POUR LA PRODUCTION : on RETIRE. Un espace pour un bloc, afin
   que « a/*x*\/b » reste « a b » et non « ab ». */
export function retirerCommentairesJs(src) {
  return parcourir(String(src), (txt, ligne) => (ligne ? "" : " "));
}

/* LES COMMENTAIRES D'UN index.html. On ne lit « slash-etoile » QUE dans le
   corps des <script> et des <style>, et « <!-- --> » partout. */
export function sansCommentairesHtml(html) {
  return String(html)
    .replace(/(<(script|style)\b[^>]*>)([\s\S]*?)(<\/\2>)/gi,
      (_, ouvre, nom, corps, ferme) => ouvre + sansCommentairesJs(corps) + ferme)
    .replace(/<!--[\s\S]*?-->/g, blanc);
}

/* LE NETTOYAGE A-T-IL AMPUTE LE FICHIER ? On donne des reperes — des morceaux
   de l'ecran qu'on s'apprete a controler — et on verifie qu'ils ont survecu.
   Rend la liste des disparus et la part de caracteres non blancs retiree. */
export function nettoyageFiable(brut, nu, reperes) {
  const dur = (s) => s.replace(/\s/g, "").length;
  const avant = dur(brut), apres = dur(nu);
  return {
    perdus: (reperes || []).filter((r) => brut.includes(r) && !nu.includes(r)),
    part: avant ? Math.round(((avant - apres) * 1000) / avant) / 10 : 0
  };
}

/* LES REPERES DU PANNEAU DES NOTIFICATIONS. C'est l'ecran d'ou part la panne
   du 28 novembre ; tout controle sur ses phrases doit d'abord prouver qu'il
   le voit encore. */
export const REPERES_NOTIFS = [
  "push-row", "notif-state", "notif-test-row",
  "Tester la notification", "Vérifier mes notifications"
];
