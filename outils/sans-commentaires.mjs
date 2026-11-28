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
   contournaient deja, chacun avec sa copie. Le remede vit donc ici, en un
   seul endroit, avec de quoi verifier qu'il a fonctionne : nettoyageFiable()
   rend les reperes disparus. Un controle qui ne verifie pas son propre
   nettoyage ne mesure rien.
   ────────────────────────────────────────────────────────────────────────── */

/* On remplace par des espaces et non par du vide : les numeros de ligne du
   fichier nettoye restent ceux du fichier d'origine, ce qui permet de citer
   une ligne juste dans un message d'echec. */
const blanc = (s) => s.replace(/[^\n]/g, " ");

/* LES COMMENTAIRES D'UN FICHIER .js. Pas de piege HTML ici, mais le meme
   piege peut venir d'une chaine de caracteres ou d'une expression
   rationnelle. On n'ouvre donc un commentaire que si le caractere non blanc
   qui le precede ne peut pas terminer une expression : ni lettre, ni chiffre,
   ni guillemet, ni parenthese fermante. « accept="image/* » est precede d'un
   « e », « catch (e) { /* » d'une accolade. */
export function sansCommentairesJs(src) {
  let dedans = String(src);
  dedans = dedans.replace(/\/\*[\s\S]*?\*\//g, (bloc, i, tout) => {
    let j = i - 1;
    while (j >= 0 && /[ \t]/.test(tout[j])) j--;
    const avant = j < 0 ? "\n" : tout[j];
    if (/[A-Za-z0-9_$"'`)\]]/.test(avant)) return bloc;   // pas un commentaire
    return blanc(bloc);
  });
  return dedans.replace(/(^|[^:])\/\/[^\n]*/g, (m, p) => p + blanc(m.slice(p.length)));
}

/* LES COMMENTAIRES D'UN index.html. On ne retire « slash-etoile » QUE dans le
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
