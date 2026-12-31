/* ══ LA MESURE DES CIBLES TROP PETITES POUR UN DOIGT (T-024) ══════════════
   POURQUOI UN FICHIER A PART. essai-parcours-base comptait, depuis T-011,
   « les elements cliquables dont la BOITE fait moins de 44 px ». Cette mesure
   se trompait dans les deux sens :
     - elle comptait des FAUX cas : le champ de recherche de l'accueil (18 px)
       est en lecture seule DANS une boite plus grande qui recoit l'appui ;
       les liens « Leaflet / OpenStreetMap » sont le credit de la carte,
       dessine par Leaflet, pas un bouton de l'app ;
     - et elle ne pouvait pas voir le VRAI correctif : une zone de toucher
       elargie par un ::before transparent ne change pas la boite de
       l'element. Le bouton aurait ete agrandi, l'essai serait reste rouge.
   Donc on ne mesure plus la boite : on mesure ce qu'un doigt ATTEINT. Depuis
   le centre de chaque cible, on demande au navigateur (elementFromPoint), pixel
   par pixel, vers le haut, le bas, la gauche et la droite, « qui recoit un
   appui ici ? ». La zone de toucher est la longueur d'affilee qui revient a
   cette cible. Ce que ca attrape en plus, gratuitement :
     - une zone rognee par un parent qui defile (overflow) : rognee = perdue ;
     - une zone mangee par une voisine posee par-dessus ;
     - une cible recouverte a son propre centre (« couverte »).
   QUI « RECOIT » L'APPUI. Le point appartient a la cible si l'element
   cliquable le plus proche du point (closest) est la cible elle-meme. Pour un
   champ de saisie, son <label> compte aussi : un appui sur le label donne le
   curseur au champ (comportement du navigateur), sauf la ou une autre cible
   cliquable est posee dans ce label (la croix « Effacer »).
   HORS MESURE, ET DIT : le credit de la carte, et ce qui est POSE SUR la carte
   (pins, bande d'information). Les pins sont serres par nature : leur zone ne
   peut pas grandir sans manger celle du voisin, c'est une question de carte et
   pas de bouton. Ils sont comptes a part (« carte »), jamais caches.
   LA CARTE D'EXPLORATION (#explore-map-host) s'ouvre par-dessus l'ecran de
   recherche mais vit hors de lui : un essai qui passe « #s-search » ne la
   voit pas. Elle se mesure en lui passant « #explore-map-host » (T-044,
   outils/essai-cibles-carte.mjs).
   LA BANDE D'INFORMATION (.map-barre) est rangee « a part » avec les pins,
   sauf si l'on passe { ou, carte: true } : elle est alors mesuree comme le
   reste (T-044). Les pins, eux, restent toujours a part.
   Cette fonction est passee telle quelle a page.evaluate : elle ne doit rien
   utiliser hors d'elle-meme. */
export function mesurerCibles(arg) {
  /* { sauf } : un selecteur dont les cibles sont laissees a une autre mesure
     (la liste repliee sous la carte, coupee par le bord de l'ecran, se mesure
     ouverte). */
  const ou = typeof arg === "string" ? arg : (arg && arg.ou), avecBande = !!(arg && arg.carte), sauf = (arg && arg.sauf) || "";
  const SEL = "button,a[href],[role=button],[onclick],input,select";
  const racine = document.querySelector(ou) || document.body;
  const vus = [], carte = [], couvertes = [];
  const nom = el => (el.getAttribute("aria-label") || el.innerText || el.id || el.className || el.tagName).replace(/\s+/g, " ").trim().slice(0, 30);
  /* Le defilement est remis exactement ou il etait : la mesure ne doit pas
     changer l'ecran que l'essai joue ensuite. */
  const defile = [];
  for (let o = racine; o; o = o.parentElement) defile.push([o, o.scrollLeft, o.scrollTop]);
  racine.querySelectorAll("*").forEach(o => { if (o.scrollLeft || o.scrollTop) defile.push([o, o.scrollLeft, o.scrollTop]); });
  const sx = scrollX, sy = scrollY;
  const candidates = [];
  racine.querySelectorAll(SEL).forEach(el => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight || getComputedStyle(el).visibility === "hidden") return;
    /* Un champ en lecture seule DANS une cible plus grande : il n'a pas
       d'action a lui, l'appui remonte a la grande, qui est mesuree. */
    if (el.matches("input[readonly]") && el.parentElement && el.parentElement.closest(SEL)) return;
    if (el.closest(".leaflet-control-attribution")) return;
    if (sauf && el.closest(sauf)) return;
    if (el.closest(avecBande ? ".leaflet-marker-icon" : ".leaflet-marker-icon,.map-barre")) { carte.push(nom(el) + " (" + Math.round(Math.min(r.width, r.height)) + " px)"); return; }
    candidates.push(el);
  });
  const recoit = (el, x, y) => {
    const t = document.elementFromPoint(x, y);
    if (!t) return false;
    let c = t.closest(SEL);
    /* Un champ en lecture seule laisse remonter l'appui a la cible qui le
       contient (voir plus haut) : c'est elle qui le recoit. */
    while (c && c.matches("input[readonly]") && c.parentElement) c = c.parentElement.closest(SEL);
    if (c === el) return true;
    if (el.labels) for (const l of el.labels) if (l.contains(t) && !(c && l.contains(c))) return true;
    return false;
  };
  for (const el of candidates) {
    /* La cible est amenee au milieu de l'ecran (une rangee qui defile en
       cache la moitie ; la barre du bas, fixe, couvre ce qui est tout en
       bas) : la mesure se fait la ou un doigt la toucherait. */
    try { el.scrollIntoView({ block: "center", inline: "center" }); } catch (e) { /* vieux navigateur */ }
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx < 0 || cx > innerWidth || cy < 0 || cy > innerHeight) continue;
    if (!recoit(el, cx, cy)) { const t = document.elementFromPoint(cx, cy); couvertes.push(nom(el) + " sous " + (t ? (t.id || String(t.className).split(" ")[0] || t.tagName.toLowerCase()) : "rien")); continue; }
    /* Pas d'un demi-pixel decale : une zone de 44 px pile, centree, compte
       22 + 22. On s'arrete a 30 de chaque cote : au-dela, c'est assez. */
    /* Ce qui arrete le bras le plus court est dit : c'est le nom du coupable
       (une rangee qui rogne, une voisine posee par-dessus). */
    const bord = [];
    const bras = (dx, dy) => { let n = 0; while (n < 30 && recoit(el, cx + dx * (n + 0.5), cy + dy * (n + 0.5))) n++;
      if (n < 22) { const t = document.elementFromPoint(cx + dx * (n + 0.5), cy + dy * (n + 0.5)); bord.push(t ? (t.id || String(t.className).split(" ")[0] || t.tagName.toLowerCase()) : "bord de l'ecran"); }
      return n; };
    const l = bras(-1, 0) + bras(1, 0), h = bras(0, -1) + bras(0, 1);
    if (l < 44 || h < 44) vus.push([Math.min(l, h), nom(el) + " (" + l + "×" + h + " px" + (bord.length ? ", arretee par " + bord.join(", ") : "") + ")"]);
  }
  for (const [o, x, y] of defile) { o.scrollLeft = x; o.scrollTop = y; }
  scrollTo(sx, sy);
  vus.sort((a, b) => a[0] - b[0]);
  return { n: vus.length + couvertes.length, mesurees: candidates.length, noms: candidates.map(nom), tous: vus.map(x => x[1]), pires: vus.slice(0, 5).map(x => x[1]), couvertes, carte };
}
