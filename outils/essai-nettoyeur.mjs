/* ══ LE NETTOYEUR DE COMMENTAIRES, EPROUVE DIRECTEMENT ═════════════════════
   POURQUOI CE FICHIER EXISTE. outils/sans-commentaires.mjs est le seul code du
   depot qui REECRIT le fichier publie : alleger-site.mjs lui passe chaque bloc
   de script d'index.html, et ce qui en sort est ce que les 169 personnes
   telechargent. Il sert aussi de lecture a la plupart des garde-fous, qui
   cherchent des phrases interdites dans le texte qu'il rend. Une erreur ici a
   donc deux effets a la fois : elle casse le site, ET elle aveugle les
   controles qui devraient le dire.

   Rien ne l'eprouvait directement. Il n'etait mesure qu'indirectement, a
   travers les fichiers reels du depot — c'est-a-dire uniquement sur les formes
   qu'ils contiennent aujourd'hui. Les formes qu'Ilias pourrait ecrire demain
   n'etaient couvertes par rien.

   CHAQUE CAS DIT CE QU'IL ATTEND ET POURQUOI. Et les LIMITES CONNUES sont
   ecrites ici comme des limites, pas cachees : une heuristique sans analyseur
   syntaxique complet ne peut pas tout trancher, et il vaut mieux que la ligne
   soit lisible dans un essai que decouverte un jour de panne.

   node outils/essai-nettoyeur.mjs
   ────────────────────────────────────────────────────────────────────────── */
import { sansCommentairesJs, retirerCommentairesJs, sansCommentairesHtml } from "./sans-commentaires.mjs";

const v = [];
const ok = (n, c, d) => v.push([n, !!c, d || ""]);

/* Un cas passe si le code SURVIT : apres blanchiment comme apres retrait, il
   doit encore se compiler, et le code hors commentaire doit etre intact. */
function cas(nom, src, attenduNet, pourquoi) {
  const blanchi = sansCommentairesJs(src);
  const retire = retirerCommentairesJs(src);
  let compileBlanchi = true, compileRetire = true;
  try { new Function(blanchi); } catch (e) { compileBlanchi = false; }
  try { new Function(retire); } catch (e) { compileRetire = false; }
  /* Le blanchiment conserve la longueur, c'est son contrat : on peut citer un
     numero de ligne et une colonne. */
  const memeTaille = blanchi.length === src.length;
  const netOk = attenduNet === null
    || retire.replace(/\s+/g, " ").trim() === attenduNet.replace(/\s+/g, " ").trim();
  ok(nom, compileBlanchi && compileRetire && memeTaille && netOk,
     (compileBlanchi ? "" : "le texte BLANCHI ne compile plus. ")
     + (compileRetire ? "" : "le texte RETIRE ne compile plus. ")
     + (memeTaille ? "" : "le blanchiment a change la longueur (" + src.length + " -> " + blanchi.length + "). ")
     + (netOk ? (pourquoi || "") : "attendu « " + attenduNet + " », obtenu « " + retire.trim() + " »"));
}

/* ── 1. LE CAS QUI A COUTE UNE JOURNEE : UN GUILLEMET DANS UNE EXPRESSION ── */
cas("une expression rationnelle contenant un guillemet",
  `var s = t.replace(/"/g, "&quot;");  // fin de ligne\nvar u = 1;`,
  `var s = t.replace(/"/g, "&quot;"); var u = 1;`,
  "outils-admin.js:68 : sans la reconnaissance des expressions, ce guillemet ouvrait une chaine que rien ne refermait, et plus aucun commentaire du fichier n'etait retire");

/* ── 2. LE CAS DE LA RELECTURE DU 29/11 : « ++ » PUIS UNE DIVISION ───────── */
cas("un « ++ » postfixe suivi d'une division, avec un second « / » sur la ligne",
  `var part = vus++ / total; var unite = "1 / 2 // deux";\nvar x = 1;`,
  `var part = vus++ / total; var unite = "1 / 2 // deux"; var x = 1;`,
  "« ++ » TERMINE une valeur : le « / » qui suit est une division, pas le debut d'une expression. Sans cela la chaine etait tronquee DANS LE FICHIER PUBLIE");
cas("et un « -- » postfixe de meme",
  `var p = n-- / d; var s = "a / b // c";\nvar y = 2;`,
  `var p = n-- / d; var s = "a / b // c"; var y = 2;`,
  "meme raison que « ++ »");
cas("mais « = » precede toujours une expression rationnelle",
  `var re = /a\\/b/; var s = "x // y";\nvar z = 3;`,
  `var re = /a\\/b/; var s = "x // y"; var z = 3;`,
  "le « / » apres « = » ne peut pas etre une division : rien ne le precede a diviser");

/* ── 3. LES CHAINES, SOUS TOUTES LEURS FORMES ───────────────────────────── */
cas("un « // » dans une chaine a guillemets doubles",
  `var a = "http://exemple.be"; // vrai commentaire\nvar b = 1;`,
  `var a = "http://exemple.be"; var b = 1;`, "");
cas("un « /* » dans une chaine a apostrophes",
  `var a = 'accept="image/*"'; var b = 2;`,
  `var a = 'accept="image/*"'; var b = 2;`,
  "le piege HTML : cet asterisque est DANS une chaine");
cas("un « // » dans un gabarit",
  "var a = `voir //ici`; var b = 3;",
  "var a = `voir //ici`; var b = 3;", "");
cas("un gabarit avec une substitution",
  "var a = `n=${1 + 2} //x`; var b = 4;",
  "var a = `n=${1 + 2} //x`; var b = 4;", "");
cas("une apostrophe echappee dans une chaine",
  `var a = 'l\\'ami // pas un commentaire'; var b = 5;`,
  `var a = 'l\\'ami // pas un commentaire'; var b = 5;`, "");

/* ── 4. LES COMMENTAIRES EUX-MEMES ──────────────────────────────────────── */
cas("un bloc sur plusieurs lignes",
  `var a = 1;\n/* ligne une\n   ligne deux */\nvar b = 2;`, null, "");
cas("deux blocs sur la meme ligne",
  `var a = 1; /* un */ var b = 2; /* deux */ var c = 3;`,
  `var a = 1; var b = 2; var c = 3;`, "");
cas("un « /* » DANS un commentaire de fin de ligne",
  `var a = 1; // ceci /* n'ouvre rien\nvar b = 2;`,
  `var a = 1; var b = 2;`, "");
cas("une adresse « http:// » n'est pas un commentaire",
  `fetch("https://exemple.be/x"); var b = 6;`,
  `fetch("https://exemple.be/x"); var b = 6;`,
  "le « // » est precede de « : », qui est dans la liste des caracteres pouvant preceder une expression — d'ou la garde explicite");

/* ── 5. CE QUE LE RETRAIT NE DOIT PAS COLLER ────────────────────────────── */
{
  const r = retirerCommentairesJs("var a = b/* x */c;");
  ok("un bloc retire laisse un espace, il ne colle pas deux mots",
     /b\s+c/.test(r), "obtenu « " + r + " » — « bc » serait un autre identifiant");
}

/* ── 6. LE HTML, ET LE BLOC type=module ─────────────────────────────────── */
{
  const html = `<!-- commentaire HTML -->\n<div data-x="a/*b"></div>\n`
    + `<script>var a = 1; // x\n</script>\n`
    + `<script type="module">var b = 2; /* y */\nimport "./z.js";</script>\n`;
  const net = sansCommentairesHtml(html);
  ok("le commentaire HTML part, l'attribut qui ressemble a un bloc reste",
     !/commentaire HTML/.test(net) && /a\/\*b/.test(net), "");
  ok("les commentaires des DEUX blocs de script partent, module compris",
     !/\/\/ x/.test(net) && !/\/\* y \*\//.test(net), "");
  ok("et le code des deux blocs est intact",
     /var a = 1;/.test(net) && /var b = 2;/.test(net) && /import "\.\/z\.js";/.test(net), "");
}

/* ── 7. LES LIMITES CONNUES, ECRITES COMME TELLES ───────────────────────── */
/* Une heuristique sans analyseur syntaxique ne peut pas trancher « } » : il
   termine un litteral d'objet (donc « / » est une division) ET un bloc (donc
   « / » peut ouvrir une expression). Le depot choisit l'expression, parce que
   « } /motif/.test(x) » est la forme courante. Cette limite est ECRITE ici :
   si quelqu'un la corrige un jour, ce controle le lui dira, au lieu de laisser
   croire que le cas etait couvert.
   CE QUI RATTRAPE : alleger-site.mjs compile chaque bloc non-module et livre
   l'original si le resultat ne compile plus ; et outils/essai-site-allege.mjs
   analyse le fichier PUBLIE, module compris, et bloque le deploiement. */
{
  const src = `var x = {a:1} / 2; var s = "1 / 2 // deux";\nvar y = 1;`;
  const retire = retirerCommentairesJs(src);
  let compile = true;
  try { new Function(retire); } catch (e) { compile = false; }
  ok("LIMITE CONNUE : « } » suivi d'une division tronque encore la ligne",
     !compile,
     "si ce controle devient rouge, c'est que la limite a ete LEVEE : c'est une bonne nouvelle, "
     + "mets ce cas dans la liste des cas qui doivent passer (section 2) et retire-le d'ici");
}
/* ── 8. ET IL N'Y A VRAIMENT QU'UN SEUL NETTOYEUR ──────────────────────────
   LA PHRASE ETAIT ECRITE, PAS MESUREE. Trois fichiers du depot annoncaient
   « il n'y a plus qu'un nettoyeur » alors que quatre copies naives
   survivaient : inventaire-textes.mjs, verifier-textes.mjs,
   essai-recalcul-scores.mjs et la passe de blocs de inventaire-textes. Chacune
   ignorait les chaines de caracteres, donc voyait un fichier DIFFERENT de
   celui que la production publie — et c'est exactement ce qui rend un
   garde-fou aveugle a une phrase livree en ligne.
   Ce controle-ci rend la phrase mesurable. Un retrait de commentaires GENERAL
   se reconnait a deux marques : le drapeau « g » (toutes les occurrences) et
   l'absence d'ancrage « ^ » au debut. Retirer la banniere en tete d'un fichier
   de donnees — « .replace(/^\/\*[\s\S]*?\*\//, "") », sans « g », ancre a la
   position zero — n'en est pas un, et reste autorise. */
{
  const { readdirSync, readFileSync: lire } = await import("node:fs");
  const { join: j } = await import("node:path");
  const { RACINE } = await import("./racine.mjs");
  const dossiers = ["outils", "functions-a-deployer", "growth"];
  const coupables = [];
  for (const d of dossiers) {
    let noms = [];
    try { noms = readdirSync(j(RACINE, d)); } catch (e) { continue; }
    for (const n of noms) {
      if (!/\.(mjs|js|cjs)$/.test(n)) continue;
      if (n === "sans-commentaires.mjs") continue;
      let t = "";
      try { t = lire(j(RACINE, d, n), "utf8"); } catch (e) { continue; }
      /* On ne lit que le CODE : un motif cite dans un commentaire d'explication
         — et ce depot en cite beaucoup — n'est pas un nettoyeur. */
      const code = retirerCommentairesJs(t);
      /* ON LIT LE LITTERAL EN ENTIER, pas « jusqu'au premier / ». Premiere
         version de ce controle : « /replace\(\s*\/([^\n]{0,40}?)\/(...)/ »,
         paresseuse, qui s'arretait au « / » ECHAPPE d'un « \/\* » et lisait
         donc un motif d'un seul caractere. Elle ne voyait aucun nettoyeur, et
         la contre-epreuve l'a montre : copie naive injectee, 19/19 vert.
         Ici on consomme les echappements et les classes [...] avant de
         chercher le « / » de fin. */
      const LITTERAL = /replace\(\s*\/((?:\\.|\[[^\]]*\]|[^/\\\n])+)\/([gimsuy]*)/g;
      for (const m of code.matchAll(LITTERAL)) {
        const motif = m[1], drapeaux = m[2];
        const general = drapeaux.includes("g") && !motif.startsWith("^");
        const retireUnBloc = /\\\/\\\*/.test(motif) && /\\\*\\\//.test(motif);
        const retireUneLigne = /\\\/\\\//.test(motif) && /\[\^\\n\]|\.\*/.test(motif);
        if (general && (retireUnBloc || retireUneLigne)) coupables.push(d + "/" + n + " : /" + motif + "/" + drapeaux);
      }
    }
  }
  ok("aucun autre fichier ne retire des commentaires lui-meme",
     coupables.length === 0,
     coupables.length ? coupables.join(" ; ") + " — passe par sans-commentaires.mjs, sinon ce fichier-la voit un autre texte que la production"
                      : dossiers.join(", ") + " balayes");
}

let ko = 0;
for (const [n, c, d] of v) {
  console.log("  " + (c ? "ok  " : "KO  ") + " " + n + (d ? "   [" + d + "]" : ""));
  if (!c) ko++;
}
console.log("");
console.log((v.length - ko) + "/" + v.length + " controles passes");
process.exit(ko ? 1 : 0);
