/* © 2026 Magofeed — Tous droits réservés / All rights reserved. */

/* ══ RENDRE L'APP EN UN SEUL MORCEAU, MEME QUAND ELLE EST EN PLUSIEURS ═════
   POURQUOI CE FICHIER EXISTE, ET CE QU'IL EVITE.

   index.html porte aujourd'hui un bloc <script> de 31 225 lignes (mesure du 05/12/2026). Une amie
   developpeuse a dit a Ilias ce que n'importe quel developpeur dirait : il
   faut le couper en plusieurs fichiers, sinon on ne suit plus les
   modifications et un defaut quelque part fait tout tomber. Elle a raison, et
   la coupe est techniquement sans danger : outils/coutures-index.mjs mesure
   1501 frontieres d'instruction sur 1503 ou l'on peut couper sans changer
   l'ordre d'execution d'un octet, parce qu'un <script src> classique
   s'execute exactement a l'endroit ou il est ecrit.

   LE DANGER N'EST PAS LA. MESURE DU 05/12/2026 : 52 outils du depot
   mentionnent index.html. QUINZE en lisent le TEXTE avec readFileSync, pour y
   chercher une fonction, une phrase francaise, un attribut, une forme
   interdite. Le jour ou du code sort de index.html, ces quinze-la cessent de
   le voir — et ils ne rougissent pas : ils comptent simplement MOINS. Deux
   d'entre eux sont verifier-textes.mjs et francais-restant.mjs, branches au
   portail de deploiement le 05/12 avec un cran chacun : un cran qui descend
   parce que l'outil est devenu aveugle, c'est exactement le defaut que ce
   depot passe son temps a retirer.

   CE QUE FAIT CE FICHIER. Il rend le texte de l'app RECONSTITUE : index.html
   tel quel, mais ou chaque balise « <script src="app/xxx.js"></script> » est
   remplacee, A SA PLACE EXACTE, par le contenu du fichier entoure de
   <script>...</script>. Les quinze lecteurs voient donc toujours un seul
   morceau, dans le bon ordre, quelle que soit la facon dont le code est
   reparti sur le disque. Une tranche de plus ne coute alors rien.

   AUJOURD'HUI, SANS AUCUNE TRANCHE, CETTE FONCTION REND index.html OCTET POUR
   OCTET. C'est une propriete qu'on peut eprouver tout de suite, et c'est ce
   qui rend l'etape 1 verifiable : aucun garde-fou ne doit changer de chiffre.

   CE FICHIER NE TOUCHE QUE app/. Les fichiers data/*.js sont charges par
   index.html depuis des annees et ne sont PAS reconstitues : les outils qui
   veulent les lire les lisent deja directement, et les melanger changerait
   leurs chiffres. */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { RACINE } from "./racine.mjs";

/* La forme exacte d'une balise de tranche. Volontairement etroite :
   - seulement le dossier app/, pour ne jamais avaler data/ ni un CDN ;
   - pas d'attribut entre « script » et « src », pour qu'un module
     (type="module") ou un script differe (defer) ne soit PAS reconstitue en
     silence — leur ordre d'execution n'est pas celui du texte, et les
     reconstituer mentirait sur ce que fait le navigateur. */
const BALISE = /<script\s+src="(app\/[A-Za-z0-9._-]+\.js)"\s*>\s*<\/script>/g;

/* La liste ordonnee des tranches que index.html charge, telle qu'elle est
   ecrite. Sert aux controles qui doivent comparer cette liste a celle de
   sw.js (APP_SHELL) et a celle de pages.yml (les « cp »). */
export function tranchesApp(racine = RACINE) {
  const html = readFileSync(join(racine, "index.html"), "utf8");
  const out = [];
  let m;
  BALISE.lastIndex = 0;
  while ((m = BALISE.exec(html)) !== null) out.push(m[1]);
  return out;
}

/* Les balises de tranche ECARTEES par la forme etroite ci-dessus : un
   type="module" ou un defer sur un fichier de app/. Un outil qui reconstitue
   doit savoir qu'il en existe, sinon il rend un texte incomplet en se croyant
   complet. */
const BALISE_LARGE = /<script\b[^>]*\bsrc="(app\/[^"]+)"[^>]*>/g;

export function tranchesNonReconstituables(racine = RACINE) {
  const html = readFileSync(join(racine, "index.html"), "utf8");
  const strictes = new Set(tranchesApp(racine));
  const out = [];
  let m;
  BALISE_LARGE.lastIndex = 0;
  while ((m = BALISE_LARGE.exec(html)) !== null) {
    if (!strictes.has(m[1])) out.push(m[1]);
  }
  return out;
}

/* LE RECONSTITUEUR.
   Rend { texte, tranches, manquantes }. « texte » est l'app en un seul
   morceau. S'il manque un fichier annonce par une balise, on LEVE : un
   garde-fou qui mesure un texte incomplet est pire qu'un garde-fou absent,
   et ce cas-la signifie de toute facon que la production est cassee (la
   balise ferait un 404 dans le navigateur). */
export function appReconstituee(racine = RACINE) {
  const chemin = join(racine, "index.html");
  const html = readFileSync(chemin, "utf8");

  const ecartees = tranchesNonReconstituables(racine);
  if (ecartees.length) {
    throw new Error(
      "source-app : " + ecartees.length + " balise(s) de app/ ne sont pas"
      + " reconstituables (module ou defer) : " + ecartees.join(", ")
      + ". Leur ordre d'execution n'est pas celui du texte ; un garde-fou qui"
      + " les recollerait mentirait. Voir outils/source-app.mjs.");
  }

  const tranches = [];
  const manquantes = [];
  BALISE.lastIndex = 0;
  const texte = html.replace(BALISE, (tout, rel) => {
    const f = join(racine, rel);
    if (!existsSync(f)) { manquantes.push(rel); return tout; }
    tranches.push(rel);
    /* On garde les balises <script> autour du contenu : les lecteurs qui
       decoupent index.html par <script> continuent de trouver des blocs, et
       sansCommentairesHtml continue de savoir ou commence le JavaScript. */
    return "<script>\n" + readFileSync(f, "utf8") + "\n</script>";
  });

  if (manquantes.length) {
    throw new Error(
      "source-app : index.html charge " + manquantes.length + " fichier(s)"
      + " de app/ qui n'existent pas sur le disque : " + manquantes.join(", ")
      + ". En production ce sont des 404 et l'app ne demarre pas.");
  }

  return { texte, tranches };
}

/* ══ D'OU VIENT CETTE LIGNE ? ══════════════════════════════════════════════
   Deux outils rapportent des NUMEROS DE LIGNE dans le texte de l'app :
   inventaire-textes.mjs (« index.html l. 23145 ») et francais-restant.mjs.
   Tant que l'app est un seul fichier, une ligne du texte reconstitue EST une
   ligne de index.html. Des la premiere tranche, ce n'est plus vrai : le
   contenu d'un app/*.js occupe plus de lignes que la balise d'une ligne
   qu'il remplace, et tout ce qui suit glisse. Un outil qui continuerait
   d'ecrire « index.html l. 23145 » enverrait quelqu'un lire une ligne qui ne
   parle pas du sujet — c'est-a-dire un garde-fou qui dit faux.

   Cette fonction rend { fichier, ligne } : le fichier reel et la ligne dans
   CE fichier. Elle est construite une fois et interrogee autant de fois qu'on
   veut. Sans aucune tranche, elle rend toujours index.html et la meme ligne,
   ce qui est verifiable. */
export function reperesApp(racine = RACINE) {
  const chemin = join(racine, "index.html");
  const html = readFileSync(chemin, "utf8");
  const ecartees = tranchesNonReconstituables(racine);
  if (ecartees.length) throw new Error("source-app : balise(s) non reconstituable(s) : " + ecartees.join(", "));

  /* Chaque segment : combien de lignes il occupe dans le texte reconstitue,
     de quel fichier il vient, et a quelle ligne il commence dans ce fichier. */
  const segments = [];
  let curseur = 0;      // position dans html
  let ligneSortie = 1;  // ligne courante dans le texte reconstitue
  const compte = (t) => t.split("\n").length - 1;

  BALISE.lastIndex = 0;
  let m;
  while ((m = BALISE.exec(html)) !== null) {
    const avant = html.slice(curseur, m.index);
    const ligneHtmlDebut = compte(html.slice(0, curseur)) + 1;
    if (avant.length) {
      segments.push({ depart: ligneSortie, lignes: compte(avant), fichier: "index.html", decalage: ligneHtmlDebut });
      ligneSortie += compte(avant);
    }
    const contenu = readFileSync(join(racine, m[1]), "utf8");
    /* Le remplacement est « <script>\n » + contenu + « \n</script> » : la
       premiere ligne de sortie porte la balise, la ligne suivante est la
       ligne 1 du fichier. */
    segments.push({ depart: ligneSortie, lignes: 1, fichier: "index.html", decalage: ligneHtmlDebut + compte(avant) });
    ligneSortie += 1;
    segments.push({ depart: ligneSortie, lignes: compte(contenu) + 1, fichier: m[1], decalage: 1 });
    ligneSortie += compte(contenu) + 1;
    curseur = m.index + m[0].length;
  }
  const reste = html.slice(curseur);
  if (reste.length) {
    segments.push({ depart: ligneSortie, lignes: compte(reste) + 1, fichier: "index.html", decalage: compte(html.slice(0, curseur)) + 1 });
  }

  return function ou(ligne) {
    let choisi = segments[0] || { fichier: "index.html", depart: 1, decalage: 1 };
    for (const s of segments) { if (s.depart <= ligne) choisi = s; else break; }
    return { fichier: choisi.fichier, ligne: ligne - choisi.depart + choisi.decalage };
  };
}

/* Le raccourci que les dix lecteurs utilisent : le texte, rien d'autre. */
export function texteApp(racine = RACINE) {
  return appReconstituee(racine).texte;
}

export default texteApp;
