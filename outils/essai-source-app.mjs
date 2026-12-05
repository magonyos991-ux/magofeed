/* © 2026 Magofeed — Tous droits réservés / All rights reserved. */

/* ══ LE RECONSTITUEUR, EPROUVE SUR DE VRAIES TRANCHES ══════════════════════
   outils/source-app.mjs rend l'app en un seul morceau meme quand son code est
   reparti sur plusieurs fichiers. Aujourd'hui index.html ne charge AUCUN
   fichier de app/, donc le reconstitueur ne fait rien, et « il rend index.html
   octet pour octet » ne prouve pas qu'il saurait recoller quoi que ce soit.

   Cet essai lui donne de vraies tranches, dans un dossier jetable, et verifie
   quatre choses :
     - une app coupee en trois se recolle a l'identique du fichier d'origine ;
     - l'ordre est celui des balises, pas celui du disque ni de l'alphabet ;
     - une balise qui pointe vers un fichier ABSENT leve, au lieu de rendre un
       texte amoindri (c'est le defaut que ce depot retire partout : un
       garde-fou qui compte moins sans le dire) ;
     - une balise type="module" ou defer leve aussi, parce que son ordre
       d'execution n'est pas celui du texte et que la recoller mentirait.

   Il n'ouvre aucun navigateur, ne touche a rien du depot et dure quelques
   millisecondes. */

import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { RACINE } from "./racine.mjs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const etapes = [];
const dit = (nom, ok, info) => etapes.push([nom, !!ok, info || ""]);

/* Un dossier jetable qui ressemble au depot : index.html plus un dossier app/.
   process.env.MAGO_RACINE est ce que racine.mjs lit en priorite, donc le
   reconstitueur travaillera la-dedans et nulle part ailleurs. */
const bac = mkdtempSync(join(tmpdir(), "magofeed-source-app-"));
mkdirSync(join(bac, "app"), { recursive: true });

function pose(indexHtml, fichiers) {
  writeFileSync(join(bac, "index.html"), indexHtml);
  for (const [nom, contenu] of Object.entries(fichiers || {})) {
    writeFileSync(join(bac, "app", nom), contenu);
  }
}

/* On importe le module avec un parametre explicite plutot que par la variable
   d'environnement : racine.mjs est evalue une seule fois par processus, et un
   essai qui dependrait de l'ordre des imports serait fragile. */
const M = await import("./source-app.mjs");

let ko = 0;
try {
  /* ── 1. TROIS TRANCHES SE RECOLLENT A L'IDENTIQUE ───────────────────── */
  const monolithe =
    '<!doctype html>\n<html>\n<body>\n<script>\nvar a = 1;\n</script>\n'
    + '<script>\nvar b = 2;\nfunction deux() { return b; }\n</script>\n'
    + '<script>\nvar c = 3;\n</script>\n</body>\n</html>\n';
  pose(
    '<!doctype html>\n<html>\n<body>\n<script src="app/01-un.js"></script>\n'
    + '<script src="app/02-deux.js"></script>\n'
    + '<script src="app/03-trois.js"></script>\n</body>\n</html>\n',
    {
      "01-un.js": "var a = 1;",
      "02-deux.js": "var b = 2;\nfunction deux() { return b; }",
      "03-trois.js": "var c = 3;",
    });
  const r1 = M.appReconstituee(bac);
  dit("trois tranches se recollent a l'identique du monolithe",
      r1.texte === monolithe,
      r1.texte === monolithe ? "" : "attendu " + monolithe.length
        + " octets, obtenu " + r1.texte.length);
  dit("les trois tranches sont vues", r1.tranches.length === 3,
      r1.tranches.length + " vue(s)");

  /* ── 2. L'ORDRE EST CELUI DES BALISES ───────────────────────────────── */
  /* Les fichiers sont nommes a l'envers de leur ordre de chargement : si le
     reconstitueur triait par nom, ou lisait le dossier, le resultat serait
     « c b a ». La question n'est pas theorique : un <script src> s'execute la
     ou il est ecrit, et c'est toute la raison pour laquelle la coupe est
     sans danger. */
  pose(
    '<script src="app/zzz.js"></script>\n<script src="app/aaa.js"></script>\n',
    { "zzz.js": "PREMIER", "aaa.js": "SECOND" });
  const r2 = M.appReconstituee(bac);
  const ordre = r2.texte.indexOf("PREMIER") < r2.texte.indexOf("SECOND");
  dit("l'ordre suit les balises, pas l'alphabet ni le disque", ordre,
      ordre ? "zzz avant aaa, comme ecrit" : "l'ordre a ete inverse");
  dit("la liste rendue est dans l'ordre des balises",
      r2.tranches.join(",") === "app/zzz.js,app/aaa.js", r2.tranches.join(","));
  dit("tranchesApp rend la meme liste",
      M.tranchesApp(bac).join(",") === "app/zzz.js,app/aaa.js",
      M.tranchesApp(bac).join(","));

  /* ── 3. UN FICHIER ABSENT DOIT LEVER, PAS AMOINDRIR ─────────────────── */
  pose('<script src="app/present.js"></script>\n<script src="app/fantome.js"></script>\n',
       { "present.js": "var ok = 1;" });
  let leve = "";
  try { M.appReconstituee(bac); } catch (e) { leve = e.message; }
  dit("une tranche absente leve au lieu de rendre un texte amoindri",
      leve.includes("fantome.js"),
      leve ? "message : " + leve.slice(0, 60) + "..." : "RIEN N'A ETE LEVE");
  dit("et le message dit que c'est un 404 en production",
      leve.includes("404"), leve.includes("404") ? "" : "le message n'explique pas");

  /* ── 4. UN MODULE OU UN defer DOIT LEVER AUSSI ──────────────────────── */
  for (const [forme, balise] of [
    ["type=\"module\"", '<script type="module" src="app/m.js"></script>'],
    ["defer", '<script src="app/m.js" defer></script>'],
    ["async", '<script src="app/m.js" async></script>'],
  ]) {
    pose(balise + "\n", { "m.js": "var m = 1;" });
    let l2 = "";
    try { M.appReconstituee(bac); } catch (e) { l2 = e.message; }
    dit("une balise " + forme + " leve (son ordre n'est pas celui du texte)",
        l2.includes("app/m.js"),
        l2 ? "" : "RIEN N'A ETE LEVE — le texte aurait ete recolle a tort");
  }

  /* ── 5. UNE APP SANS TRANCHE EST RENDUE TELLE QUELLE ────────────────── */
  const tel = '<!doctype html>\n<script>\nvar seul = 1;\n</script>\n';
  pose(tel, {});
  const r5 = M.appReconstituee(bac);
  dit("une app sans tranche est rendue octet pour octet", r5.texte === tel,
      r5.texte === tel ? "" : "le texte a ete modifie sans raison");

  /* ── 6. data/ NE DOIT PAS ETRE TOUCHE ───────────────────────────────── */
  /* Les fichiers data/*.js sont charges depuis des annees et plusieurs outils
     les lisent separement. Les recoller changerait leurs chiffres. */
  const avecData = '<script src="data/drinks.js"></script>\n<script src="app/a.js"></script>\n';
  pose(avecData, { "a.js": "var a = 1;" });
  const r6 = M.appReconstituee(bac);
  dit("la balise data/ est laissee intacte",
      r6.texte.includes('<script src="data/drinks.js"></script>'),
      r6.texte.includes('<script src="data/drinks.js"></script>') ? "" : "data/ a ete avale");
  /* ── 7. LES NUMEROS DE LIGNE DOIVENT RESTER VRAIS ───────────────────── */
  /* inventaire-textes et francais-restant ecrivent « index.html l. 23145 ».
     Des la premiere tranche, une ligne du texte reconstitue n'est plus une
     ligne de index.html : le contenu d'un app/*.js occupe plus de lignes que
     la balise d'une ligne qu'il remplace, et tout ce qui suit glisse. Sans
     reperesApp, ces outils enverraient quelqu'un lire une ligne qui ne parle
     pas du sujet. Voici le cas, calcule a la main. */
  pose(
    '<!doctype html>\n'                         // sortie l. 1  -> index.html l. 1
    + '<script src="app/a.js"></script>\n'      // sortie l. 2  -> index.html l. 2
    + '<script>\n'                              // sortie l. 6  -> index.html l. 3
    + 'var x = 1;\n'                            // sortie l. 7  -> index.html l. 4
    + '</script>\n',                            // sortie l. 8  -> index.html l. 5
    { "a.js": "PREMIERE\nDEUXIEME" });          // sortie l. 3 et 4 -> a.js l. 1 et 2
  const ou = M.reperesApp(bac);
  const lignes = M.appReconstituee(bac).texte.split("\n");
  const attendu = [
    [1, "index.html", 1, "<!doctype html>"],
    [2, "index.html", 2, "<script>"],
    [3, "app/a.js", 1, "PREMIERE"],
    [4, "app/a.js", 2, "DEUXIEME"],
    [6, "index.html", 3, "<script>"],
    [7, "index.html", 4, "var x = 1;"],
  ];
  for (const [sortie, fic, lig, texteAttendu] of attendu) {
    const r = ou(sortie);
    const vu = lignes[sortie - 1];
    dit("ligne " + sortie + " du texte recolle -> " + fic + " l. " + lig,
        r.fichier === fic && r.ligne === lig && vu === texteAttendu,
        (r.fichier === fic && r.ligne === lig)
          ? (vu === texteAttendu ? "" : "la ligne lue est « " + vu + " » et non « " + texteAttendu + " »")
          : "obtenu " + r.fichier + " l. " + r.ligne);
  }
  /* ET LA CONTRE-EPREUVE : sans reperesApp, un outil qui ecrirait « index.html
     l. 3 » pour la premiere ligne de la tranche se tromperait de deux lignes.
     On le mesure, pour que ce controle ne soit pas une affirmation. */
  dit("sans correspondance, « index.html l. 3 » serait faux",
      lignes[2] === "PREMIERE" && '<!doctype html>\n<script src="app/a.js"></script>\n<script>\nvar x = 1;\n</script>\n'.split("\n")[2] !== "PREMIERE",
      "index.html l. 3 porte « <script> », la ligne recollee porte « PREMIERE »");

  /* ── 8. L'OUTIL QUI DIT « OU COUPER » DOIT REFUSER UNE NON-FRONTIERE ──
     MESURE DU 05/12/2026, et c'etait un defaut de ma main. La branche
     « --ligne N » de outils/coutures-index.mjs recalait la cible sur la
     frontiere d'instruction SUIVANTE, evaluait CELLE-LA, puis concluait
     « CETTE COUPE TIENT » et sortait en code 0. Elle repondait donc a une
     autre question que celle posee : quelqu'un qui demande la ligne 30782,
     lit « CETTE COUPE TIENT » et coupe la casse les DEUX moities — le reste
     finit sur une accolade ouverte (« Unexpected end of input ») et la
     tranche commence sur une accolade fermante (« Unexpected token } »).
     Trois relectures independantes ont mesure que, sur 56 lignes annoncees
     par des plans de decoupe, 19 tombaient DANS une instruction.
     Ce controle le verifie sans dependre d'un numero de ligne precis, qui
     bougerait a chaque commit : une ligne tres au-dela du bloc n'est jamais
     une frontiere, et l'outil doit la refuser. */
  /* Le refus SORT EN CODE 1, et c'est voulu : execFileSync leve alors, et
     c'est dans l'erreur qu'on lit la sortie. Un essai qui ne l'attraperait pas
     prendrait le bon comportement pour une panne. */
  let horsBloc = "", codeHorsBloc = 0;
  try {
    horsBloc = execFileSync("node",
      [join(RACINE, "outils/coutures-index.mjs"), "--ligne", "9999999"],
      { cwd: RACINE, encoding: "utf8", maxBuffer: 1 << 24 }).toString();
  } catch (e) {
    horsBloc = String((e && e.stdout) || "");
    codeHorsBloc = (e && e.status) || 0;
  }
  const refuse = horsBloc.indexOf("N'EST PAS UNE FRONTIERE") !== -1;
  /* UN CODE 2 N'EST PAS UN REFUS : c'est coutures-index qui dit qu'il ne peut
     PAS mesurer, et la cause la plus probable est qu'acorn n'est pas installe.
     Mesure du 05/12, run 47557721229 : cet essai avait ete branche dans
     pages.yml AVANT tout « npm install » racine, et il a fait echouer le
     deploiement avec « code 2, sortie : (vide) » — un message qui n'aidait
     personne. Il nomme maintenant la cause. */
  const raison = codeHorsBloc === 2
    ? "code 2 : coutures-index n'a pas pu MESURER (acorn est-il installe ? « npm ci » a la racine)"
    : "code " + codeHorsBloc + ", sortie : " + (horsBloc.replace(/\s+/g, " ").trim() || "(vide)").slice(0, 110);
  dit("coutures-index refuse une ligne qui n'est pas une frontiere", refuse && codeHorsBloc === 1,
      refuse && codeHorsBloc === 1 ? "code 1, et il nomme les frontieres voisines" : raison);
} finally {
  rmSync(bac, { recursive: true, force: true });
}

console.log("\n  LE RECONSTITUEUR DE L'APP\n");
for (const [nom, ok, info] of etapes) {
  if (!ok) ko++;
  console.log("  " + (ok ? "ok   " : "ECHEC") + " | " + nom + (info ? "   " + info : ""));
}
/* UN ESSAI QUI N'A RIEN FAIT DOIT LE DIRE. */
if (etapes.length < 20) {
  console.log("\n  ARRET : " + etapes.length + " controles seulement — cet essai n'a pas tourne en entier\n");
  process.exit(2);
}
console.log("\n  " + (ko ? ko + " ECHEC(S)" : "les " + etapes.length + " controles tiennent") + "\n");
process.exit(ko ? 1 : 0);
