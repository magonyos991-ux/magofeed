/* © 2026 Magofeed — Tous droits réservés / All rights reserved.
   Titulaire des droits (mention légale) : Ilias Benabdellah.
   Marqueur de propriété intellectuelle — ne pas retirer. */

/* ══ LA PREMIERE TRANCHE DE index.html ═════════════════════════════════════
   CE FICHIER N'EST PAS UN MODULE, et c'est tout le point. index.html le
   charge par un <script src> CLASSIQUE, a l'endroit exact ou ces lignes se
   trouvaient : un script classique s'execute la ou il est ecrit et partage
   l'espace global avec le reste de l'application. Rien n'est isole, rien
   n'est importe, rien n'est compile. C'est ce qu'Ilias a choisi : « par
   tranches, sans build ».

   NE PAS y mettre type="module" ni defer : les deux changeraient le MOMENT
   de l'execution, et outils/source-app.mjs refuse de recoller une tranche qui
   en porte un, precisement pour que personne ne le fasse par mégarde.

   CE QUE C'EST : le try{...} qui demarre l'application — la langue et le
   theme relus dans le telephone, le premier chargement, le filet de secours
   a 20 secondes. UNE seule instruction de premier niveau, la DERNIERE du
   bloc. Mesures du 05/12/2026, toutes refaites sur le fichier du jour :
     - « node outils/coutures-index.mjs --ligne 30792 » : CETTE COUPE TIENT,
       hissage ET syntaxe verifies sur les deux moities ;
     - aucun nom declare ici au premier niveau n'est cite dans le reste du
       bloc : cette tranche lit beaucoup et n'alimente personne ;
     - et SI ELLE NE SE CHARGE PAS, LA PANNE EST VISIBLE. Deux sites
       construits dans un dossier jetable, l'un complet, l'autre avec un 404
       simule sur ce fichier : avec, __MAGO_BOOTED__ vaut true et l'accueil
       s'affiche ; sans, il vaut false, le panneau « l'appli n'a pas reussi a
       demarrer » apparait a 20 s, la langue retombe au francais et
       l'introduction reapparait. Zero erreur JavaScript dans les deux cas.
       outils/essai-tranche-absente.mjs refait cette mesure a chaque
       deploiement : sans lui, « la panne est visible » ne serait qu'une
       affirmation.

   SI TU AJOUTES UNE TRANCHE : elle doit figurer dans CINQ listes qui ne se
   deduisent pas l'une de l'autre — la balise ici dans index.html, APP_SHELL
   dans sw.js (avec EXACTEMENT deux espaces d'indentation), les « cp » de
   pages.yml, les dossiers de scripts/assembler-www.mjs pour l'app installee,
   et le bloc app/ de eslint.config.mjs. outils/controle-deploiement.mjs
   compare les cinq et refuse le deploiement si l'une manque. */

try{
  var savedMode=localStorage.getItem("magomode");
  var savedLang=localStorage.getItem("magolang");
  setMode(savedMode||"light");
  setLang(savedLang||langueDuTelephone());
  initSoundToggle();
  try{peindreVerres();}catch(e){}
  initSettingsPseudo();
  renderCats("cats-home");renderCats("cats-search");renderBrandsRail();
  var dl=document.getElementById("disc-list");
  if(dl)dl.addEventListener("click",function(ev){
    var t=ev.target.closest?ev.target.closest(".disc-locate"):null;
    if(t){ev.stopPropagation();discLocate(t.getAttribute("data-disc"));}
  });
  if(dl)dl.addEventListener("keydown",function(ev){
    if(ev.key!=="Enter")return;
    var t=ev.target.closest?ev.target.closest(".disc-locate"):null;
    if(t){ev.stopPropagation();discLocate(t.getAttribute("data-disc"));}
  });
  renderTrends();renderRecents();renderList();
  try{renderDeals();}catch(e){}
  // Cartes de l'accueil rendues DES le démarrage (avant, elles n'apparaissaient
  // qu'après être allé sur un autre onglet puis revenu à l'accueil).
  try{updateGreeting();}catch(e){}
  try{renderMissions();}catch(e){}
  /* LA BOISSON DU JOUR TOURNAIT DEJA, ET PERSONNE NE LA VOYAIT JAMAIS.
     renderWantedDrink() n'etait appelee que par show("home") — donc pas au
     demarrage, c'est-a-dire pas sur l'ecran qu'on ouvre. Le seul bloc
     reellement quotidien de l'accueil etait absent de l'accueil. */
  try{renderWantedDrink();}catch(e){}
  try{checkWatches();renderAlertsCard();}catch(e){}
  try{renderChasse();}catch(e){}
  /* Le badge de l'onglet Decouvrir se calcule dans _peindreChasse, qui n'est
     appelee que par renderChasse. Sans cet appel au demarrage, le badge ne
     s'allumerait qu'apres etre alle voir l'onglet — donc jamais pour ce qu'il
     doit annoncer. Les conteneurs de l'onglet existent dans le document meme
     quand il n'est pas affiche, la peinture est donc sans effet visible. */
  try{renderChasse();}catch(e){}
  try{peindreAideDiscrete();}catch(e){}
  try{refreshBell();}catch(e){}
  try{if(window.fbMessagerie&&window.fbMessagerie.rows)window.dispatchEvent(new CustomEvent("fbConversations",{detail:window.fbMessagerie}));}catch(e){}
  renderLangGrid();renderDiscoveries();
  /* Les fusions de la table STATIQUE s'appliquent aux favoris et aux veilles
     ici, avant le premier rendu : sans cet appel, un favori pose sur une fiche
     fusionnee disparaissait de la liste sans un mot. Celles du serveur
     repassent par la meme fonction depuis fbLoadDrinkMerges. */
  try{ if(window.appliquerFusionsAuPerso)window.appliquerFusionsAuPerso(); }catch(e){}
  renderFavs();
  renderBadges();
  applyAvatarEverywhere();
  /* GPS demande des le lancement — MAIS PAS PENDANT L'INTRO.
     Deux appels se marchaient dessus : celui-ci au demarrage, et celui du
     dernier ecran d'intro. Sur iPhone, la fenetre du premier s'ouvrait
     DERRIERE l'intro : on tapait « Suivant », on la balayait sans la lire, et
     iOS enregistrait un refus. Ensuite plus aucune fenetre n'apparaissait
     jamais — d'ou « il ne me demande meme pas la localisation ».
     Desormais : intro pas finie -> on laisse le tap final la demander (un
     geste utilisateur, le seul chemin fiable sur iOS). */
  try{
    if(localStorage.getItem("magoob")==="1"){
      // Deja refusee : reessayer echoue en silence. On affiche l'etat honnete
      // dans les reglages plutot que de faire semblant de chercher.
      geoEtat(function(etat){
        if(etat==="denied"){try{renderGeoRow();}catch(e){}return;}
        initGPS();
      });
    }
  }catch(e){ initGPS(); }
  initPullToRefresh();
  initSplash();
  // Exposer au module Firebase
  window.renderStoreList = renderStoreList;
  // Écouter le chargement Firebase et mettre à jour STORES
  window.addEventListener("fbStoresLoaded", function(e) {
    // L'app a vraiment demarre (le module Firebase s'execute APRES ce script) :
    // le filet de securite passe en veille ici, pas avant.
    try{window.__magoBootOK();}catch(_e){}
    /* Liste vide SANS passer par applyStores = echec du serveur (reseau
       coupe), pas « zone vide ». Les magasins gardes sur le telephone sont
       deja a l'ecran (lireMagasinsGardes, T-021) : on les garde au lieu de
       tout effacer. Une vraie reponse vide passe par applyStores, qui pose
       _fbStoresLoaded sur cette meme liste : elle, on l'applique. */
    var echecServeur=!(e.detail&&e.detail.length)&&window._fbStoresLoaded!==e.detail;
    if(!(echecServeur&&offlineDataApplied&&STORES&&STORES.length)) STORES = e.detail;
    if(curSel) renderStoreList();
    /* Scan fait AVANT l'arrivée des magasins (mesuré sur WebKit le 23/12/2026 :
       magasins à 9 s, scan à 8 s) : « Où l'as-tu trouvé ? » n'avait que
       « Autre magasin… ». On le redessine avec les magasins proches, sauf
       pendant une relecture (la liste bougerait sous le doigt). */
    try{
      var _sw=document.getElementById("scan-where");
      if(lastScanContext&&_sw&&_sw.style.display!=="none"&&!window._rattachEnCours&&!/C'est ici/.test(_sw.textContent))renderWhereFound(lastScanContext);
    }catch(err){}
    try{renderDeals();}catch(err){}
    try{renderNearby();}catch(err){}
    // Les magasins viennent d'arriver : ce qui semblait introuvable ne l'est
    // peut-etre plus. On redessine si on est sur l'onglet.
    try{var _dv=document.getElementById("s-discover");if(_dv&&_dv.classList.contains("on"))renderChasse();}catch(err){}
  });
  // Compte + points persistants Firebase
  window.addEventListener("fbUserStatsLoaded", function(e) {
    var d=e.detail||{};
    /* Le score vient du SERVEUR et de lui seul : les regles Firestore
       interdisent desormais au client de l'ecrire. On l'adopte tel quel, sans
       Math.max — exactement comme penalty juste en dessous, et pour la meme
       raison : un score qui ne peut que monter n'est plus un score. Il doit
       pouvoir baisser quand une sanction tombe ou qu'une contribution est
       annulee. Le repli sur la valeur locale ne sert que le temps que la
       bascule serveur soit faite. */
    userStats.pts=(typeof d.points==="number")?d.points:userStats.pts;
    userStats.signals=Math.max(userStats.signals,d.signals||0);
    userStats.confirms=Math.max(userStats.confirms,d.confirms||0);
    userStats.discAccepted=Math.max(userStats.discAccepted||0,d.discAccepted||0);
    /* penalty vient du SERVEUR et de lui seul : les regles Firestore
       interdisent au client de l'ecrire. On l'adopte tel quel (pas de max :
       une sanction peut etre levee par un admin, elle doit pouvoir baisser). */
    userStats.penalty=Number(d.penalty)||0;
    /* pointsPreuves vient du serveur et de lui seul : c'est ce qui ouvre le
       scan de frigo aux contributeurs. Le serveur retranche de toute facon ;
       ici on ne decide que d'afficher ou non le bouton. */
    userStats.pointsPreuves=Number(d.pointsPreuves)||0;
    try{majBoutonFrigoContrib();}catch(e){}
    /* Le serveur a-t-il deja deduit la sanction du champ points ? Il l'a fait
       si le profil porte pointsHerites (ecrit une seule fois, a la bascule). */
    userStats.penaliteDejaDeduite=(d.pointsHerites!==undefined);
    try{annoncerSanction(userStats.penalty);}catch(err){}
    // Le pseudo du compte Firestore fait foi : on l'adopte localement pour que
    // le pseudo genere sur ce nouvel appareil n'ecrase pas celui du compte
    /* pseudoPropre (index.html, pose a cote de nomPropre) retire les chevrons
       avant de couper a 24. Le pseudo qui revient de la base peut etre sale :
       il y a ete ecrit avant que les quatre sources soient bornees, le
       06/12/2026. Cette tranche s'execute APRES le bloc principal (sa balise
       est la derniere de index.html), donc la fonction est la. */
    var incomingPseudo=d.pseudo?pseudoPropre(d.pseudo):null;
    if(!incomingPseudo)incomingPseudo=null;
    if(incomingPseudo==="Magonyos"&&localStorage.getItem("magoFounder")!=="1"){incomingPseudo=null;window._pseudoEnAttente="Magonyos";} // heritage de l'ancien defaut : on n'adopte pas
    if(incomingPseudo&&incomingPseudo!==userPseudo){
      userPseudo=incomingPseudo;
      try{localStorage.setItem("magopseudo",userPseudo);}catch(err){}
      applyPseudoDisplays();
    }
    // Consentement e-mails (opt-in RGPD) charge avec le profil.
    window._emailOptIn=!!d.emailOptIn;
    /* La couleur du verre vient du compte ; la copie locale ne sert qu'au
       splash, qui s'affiche avant Firebase. Le compte fait foi ; s'il n'en a
       pas encore et que cet appareil en a une, on la lui envoie. */
    try{
      var vLocal=localStorage.getItem("magoVerre");
      if(typeof d.verre==="string"&&window.MAGO_VERRES&&window.MAGO_VERRES[d.verre]){
        if(d.verre!==vLocal){localStorage.setItem("magoVerre",d.verre);try{peindreVerres();}catch(err){}}
      }else if(vLocal&&vLocal!=="or"&&window.MAGO_VERRES&&window.MAGO_VERRES[vLocal]&&window.fbVerreTeinte){
        window.fbVerreTeinte(vLocal).catch(function(){});
      }
    }catch(err){}
    try{renderEmailOptInRow();}catch(err){}
    // Les vrais points sont maintenant chargés : la détection de niveau peut se
    // fier à eux (fête un niveau gagné pendant que l'app était fermée).
    window._statsReady=true;
    updateProfileStats();
    try{rattraperDecouvertes();}catch(err){}
  });
  window.addEventListener("fbAuthChanged", function(e) {
    updateAccountUI(e.detail);
  });
  // Notifications in-app : decouverte promue (fete + confettis), photo a refaire, etc.
  window.addEventListener("fbNotifsReady", function(e) {
    var unread=e.detail||[];
    if(!unread.length)return;
    // La plus marquante d'abord (une promotion se fete), le reste en toasts.
    var promoted=unread.filter(function(n){return n.type==="promoted";});
    var rest=unread.filter(function(n){return n.type!=="promoted";});
    // RECOMPENSE : quand TA decouverte entre au catalogue, tu gagnes gros.
    // On credite ici car l'auteur n'est pas celui qui clique "promouvoir"
    // (c'est l'admin). Verrou awardOnce par notif -> jamais double-credite.
    var earned=0;
    promoted.forEach(function(n){
      if(awardOnce("promo:"+(n.docId||n.drinkId||n.barcode||n.title),FOREVER)){
        userStats.pts+=PROMO_REWARD;
        /* Deja comptee sur la liste elle-meme ? Alors la notification n'ajoute rien. */
        var acc=decouvertesAcceptees();
        userStats.discAccepted=acc>=0?Math.max(userStats.discAccepted||0,acc):(userStats.discAccepted||0)+1;
        earned+=PROMO_REWARD;
      }
    });
    if(earned){
      try{flyPts(earned);}catch(err){}
      updateProfileStats();
      if(window.fbSyncUserStats)window.fbSyncUserStats(userStats);
    }
    if(promoted.length){
      showPromotedBanner(promoted[0],earned?PROMO_REWARD:0);
      promoted.slice(1).forEach(function(n){setTimeout(function(){toast(""+(n.title||"Découverte promue"));},600);});
    }
    /* DEUX TOASTS, PAS DOUZE. Cette ligne en lancait un toutes les 1,8 s pour
       CHAQUE trace non lue : douze traces faisaient vingt secondes de bandeaux
       qui se succedent, pendant lesquelles on ne peut rien faire d'autre que
       regarder. Tant que le serveur n'ecrivait presque rien, ca ne se voyait
       pas ; des qu'il ecrit les alertes de chasse, ca devient une taxe a
       l'ouverture. Les deux plus recentes passent, le reste attend dans la
       cloche — dont la pastille dit deja combien il y en a. */
    rest.slice(0,2).forEach(function(n,i){setTimeout(function(){toast((n.title?n.title+" · ":"")+(n.body||""));},400+i*1800);});
    if(rest.length>2){
      setTimeout(function(){toast(trh("{n} autres nouvelles dans la cloche",{n:rest.length-2}));},400+2*1800);
    }
    // Journal d'activité (cloche) : ces événements restent consultables ensuite.
    unread.forEach(function(n){
      var act=null;
      if(n.type==="promoted"&&n.drinkId!=null)act={kind:"drink",drinkId:n.drinkId};
      else if(n.type==="found"&&n.storeId!=null)act={kind:"store",storeId:n.storeId,drinkId:n.drinkId};
      else if((n.type==="shopCertified"||n.type==="shopRejected"||n.type==="ruptureChezToi"||n.type==="stockChezToi")&&n.storeId!=null)act={kind:"store",storeId:n.storeId,drinkId:(n.drinkId!=null?n.drinkId:undefined)};
      pushActivity({type:n.type||"info",title:n.title||"",body:n.body||"",action:act,key:"notif:"+(n.docId||n.title||n.type)});
    });
    // Marque tout comme lu (une seule fois)
    unread.forEach(function(n){if(n.docId&&window.fbMarkNotifRead)window.fbMarkNotifRead(n.docId);});
  });
  // Données communautaires partagées (découvertes, tendances, notes) chargées depuis Firestore
  window.addEventListener("fbDiscoveriesLoaded", function(e) {
    /* On FUSIONNE au lieu de remplacer : sinon une trouvaille ajoutee il y a
       trente secondes disparait de l'ecran des que le serveur repond. */
    if(e.detail && e.detail.length) DISCOVERIES=fusionnerDecouvertes(e.detail);
    window._decouvertesLues=true;
    try{rattraperDecouvertes();}catch(err){}
    renderDiscoveries();
  });
  window.addEventListener("fbScanCountsLoaded", function(e) {
    /* LA LIGNE QUI FAISAIT LE DEGAT. Elle deversait le compteur de la
       communaute dans le compteur personnel : le profil d'un nouvel arrivant
       affichait les 84 boissons scannees par tout le monde comme si c'etaient
       les siennes, et son premier scan gravait la confusion dans son stockage
       local. Les deux vivent desormais separement. */
    scanCountsGlobal=e.detail||{};
    renderTopScanned();
    try{ renderTrends(); }catch(err){}
  });
  window.addEventListener("fbDrinkDemandLoaded", function(e) {
    window.drinkDemandAgg=e.detail||{};
    try{ if(curSel)renderStoreList(); }catch(err){}
  });
  window.addEventListener("fbDrinkRatingsLoaded", function(e) {
    var agg=e.detail||{};
    drinkRatingsAgg=agg;
    DRINKS.forEach(function(d){
      var a=agg[d.id];
      if(a && a.count>0) d.stars=Math.round((a.sum/a.count)*10)/10;
    });
    renderTrends();
    if(curSel){var starsEl=document.getElementById("res-stars");if(starsEl)starsEl.textContent=noteEnTete(curSel);}
  });
  window.addEventListener("fbDrinkRecsLoaded", function(e) {
    drinkRecsAgg=e.detail||{};
  });
  // Classement des contributeurs (top 10 par points)
  window.addEventListener("fbLeaderboardLoaded", function(e) {
    leaderboardRows=e.detail||[];
    renderLeaderboard();
  });
  // Photos verifiees partagees par la communaute (carte meta/drinkImages)
  window.addEventListener("fbDrinkImagesLoaded", function(e) {
    var map=e.detail||{};
    var applied=0;
    Object.keys(map).forEach(function(k){
      var url=map[k];
      if(typeof url!=="string"||url.indexOf("https://images.openfoodfacts.org/")!==0)return;
      if(!imgCache[k]||!imgCache[k].url){imgCache[k]={url:url,ts:Date.now()};applied++;}
    });
    if(applied){
      sauverImgCache();
      /* Le lot de photos communautaires vient d'arriver : on REPEINT la
         vitrine, on ne la retire pas. La selection du jour ne depend plus du
         cache d'images (voir _aPhotoFiche) : la remettre a zero ici ferait
         sauter les cartes sous les yeux sans rien changer au choix. */
      renderTrends();
      var sEl=document.getElementById("s-search");
      if(sEl&&sEl.classList.contains("on"))renderList();
      if(curSel)refreshDrinkVisual(curSel);
    }
  });
  // Catalogue vivant : fusion des boissons promues par la communaute
  window.addEventListener("fbCatalogLoaded", function(e) {
    var rows=e.detail||[];
    /* « Charge » seulement si on a VRAIMENT lu quelque chose : des fiches, ou
       un zero venu du serveur. Un tableau vide servi par le cache memoire du
       SDK (hors reseau) posait ce drapeau et bloquait du meme coup le repli
       IndexedDB catalog:last ET le rechargement au retour du reseau : les
       boissons de la communaute disparaissaient jusqu'au prochain lancement. */
    if(rows.length||window._fbCatalogDepuisServeur===true)communityCatalogLoaded=true;
    var n=mergeCatalog(rows);
    // Les fiches communautaires viennent d'etre ajoutees a DRINKS : on (re)applique
    // les renommages admin (meta/drinkNames), sinon un nom corrige sur une fiche
    // communautaire est perdu (fbLoadDrinkNames a pu resoudre AVANT ce catalogue,
    // quand la fiche n'existait pas encore -> override ignore).
    if(window.applyDrinkNames)window.applyDrinkNames();
    if(rows.length)idbSet("catalog:last",{ts:Date.now(),rows:rows});
    /* Un visiteur arrive par un lien partage vers une boisson de la
       communaute a deja traverse handleDeepLink AVANT ce catalogue : la
       boisson n'existait pas encore en memoire. On rejoue le lien maintenant
       qu'elle est la (le verrou _deepLink* evite toute double ouverture). */
    try{handleDeepLink();}catch(e){}
  });
  // Retour de connexion : relancer les chargements clés. Sans ça, une app
  // démarrée hors-ligne (sans cache) ne se remplissait jamais seule au retour
  // du réseau — l'utilisateur devait recharger la page à la main.
  window.addEventListener("online", function() {
    try {
      if(typeof userLat==="number"&&typeof userLng==="number"&&window.fbLoadNearbyStores){
        window.fbLoadNearbyStores(userLat,userLng,10);
      }
      if(!communityCatalogLoaded&&window.fbLoadCatalog)window.fbLoadCatalog();
    } catch(e){}
  });
  // Acces admin : la securite reelle est dans firestore.rules (collection admins),
  // ceci ne fait qu'afficher ou cacher le menu
  window.addEventListener("fbAdminChecked", function(e) {
    isAdmin=e.detail===true;
    try{if(typeof majBoutonFrigoContrib==="function")majBoutonFrigoContrib();}catch(err){}
    var row=document.getElementById("admin-row");
    if(row)row.style.display=isAdmin?"flex":"none";
    var sec=document.getElementById("admin-section");
    if(sec)sec.style.display=isAdmin?"block":"none";
    if(!isAdmin&&document.getElementById("s-admin").classList.contains("on"))navTo("settings");
    // Migration des pseudos herites : les appareils d'avant le correctif ont
    // encore "Magonyos" (ancien defaut) en memoire -> chaque visiteur passait
    // pour le fondateur dans les notifs et le classement. Le fondateur (admin)
    // recoit un marqueur et garde son pseudo ; les autres sont regeneres.
    try{
      /* Le fondateur, sur un telephone neuf : son profil arrive souvent AVANT ce
         verdict, « Magonyos » etait alors refuse et le pseudo tire au sort
         prenait sa place dans son propre compte. */
      if(isAdmin&&window._pseudoEnAttente){userPseudo=window._pseudoEnAttente;localStorage.setItem("magopseudo",userPseudo);applyPseudoDisplays();}
      window._pseudoEnAttente=null;
      if(isAdmin){localStorage.setItem("magoFounder","1");setTimeout(maybeFounderRecap,3500);}
      else if(userPseudo==="Magonyos"&&localStorage.getItem("magoFounder")!=="1"){
        userPseudo=generatePseudo();
        localStorage.setItem("magopseudo",userPseudo);
        applyPseudoDisplays();
        userStats.pseudoMigrated=true;
        if(window.fbSyncUserStats)window.fbSyncUserStats(userStats);
        toast(trh("Ton pseudo : {p} (modifiable dans Profil)",{p:userPseudo}));
      }
    }catch(e2){}
  });
  // Mode hors-ligne : photographier les donnees recues dans IndexedDB
  /* Avant : ~3,8 Mo copies et ~22 ms de blocage a CHAQUE evenement, pendant le
     demarrage. Maintenant : une seule fois, 8 s apres, et seulement les 300
     magasins LES PLUS PROCHES (list.slice() d'abord : trier list en place
     trierait window.STORES, qui est le MEME tableau). */
  var _idbStoresSnapped=false;
  window.addEventListener("fbStoresLoaded", function(e) {
    var list=e.detail||[];
    if(!list.length||_idbStoresSnapped)return;
    _idbStoresSnapped=true;
    var snap=list.slice().sort(function(a,b){return (a.dist==null?9e9:a.dist)-(b.dist==null?9e9:b.dist);}).slice(0,300);
    setTimeout(function(){ idbSet("stores:last",{ts:Date.now(),stores:snap}); },8000);
  });
  window.addEventListener("fbDiscoveriesLoaded", function(e) {
    var list=e.detail||[];
    if(list.length)idbSet("discoveries:last",{ts:Date.now(),list:list});
  });
  /* Les magasins gardes (IndexedDB) sont lus TOUT DE SUITE (T-021 : avant,
     6 s d'attente sans reseau). Le reste du repli hors ligne (annonce,
     catalogue, decouvertes) attend 6 s que le serveur ait eu sa chance. */
  lireMagasinsGardes();
  setTimeout(offlineFallbackCheck,6000);
  // Lien profond de partage (#drink=... / #store=...)
  handleDeepLink();
  // PWA : installation + service worker offline
  updateInstallUI();
  window.addEventListener("beforeinstallprompt", function(e){
    e.preventDefault();
    deferredInstallPrompt=e;
    updateInstallUI();
  });
  window.addEventListener("appinstalled", function(){
    deferredInstallPrompt=null;
    updateInstallUI();
    toast("Magofeed installé !");
  });
  registerServiceWorker();
  /* Retour d'une page de don, et etat du soutien cote serveur. HORS de
     registerServiceWorker : celle-ci abandonne des la premiere ligne quand
     le navigateur n'a pas de service worker, et le merci ne serait jamais
     dit. Le delai laisse le temps a l'authentification de s'etablir, sinon
     fbEstSoutien n'a personne a regarder. */
  setTimeout(function(){try{donRetour();}catch(e){}},3000);
  enhanceA11y();
  /* L'app a demarre : le filet du premier script n'a plus rien a dire (il
     attendait fbStoresLoaded ou 15 s, et recouvrait entre-temps un accueil
     qui marchait), et la serie d'erreurs de demarrage consecutives, qui
     decide de ce que la recuperation a le droit de jeter, repart de zero. */
  try{window.__magoBootOK();}catch(_e){}
  try{localStorage.removeItem("magoBootErreurs");}catch(_e){}
  // Le reset dev de l'onboarding (removeItem magoob/magotuto a chaque ouverture) a ete retire :
  // en production il relançait l'onboarding a chaque visite. Pour le revoir en dev,
  // utiliser le bouton "Revoir l'introduction" dans les parametres (resetOnboarding).
}catch(e){
  try{console.error("[Magofeed] erreur de démarrage:",e);}catch(_){}
  /* Au journal d'abord : c'est la seule trace qui survit au rechargement. */
  try{window.magoJournal&&window.magoJournal("boot",(e&&(e.message||String(e)))||String(e),e&&e.stack);}catch(_){}
  // Plutôt qu'un mur de texte rouge (illisible et effrayant pour un utilisateur),
  // on affiche un écran doux et on tente UNE récupération automatique.
  // Verrou de session -> jamais de boucle de rechargement.
  var _triedRecover=false;try{_triedRecover=sessionStorage.getItem("mago_boot_recover")==="1";}catch(_){}
  /* Erreurs de demarrage CONSECUTIVES (remis a zero des que l'app demarre) :
     c'est ce compteur qui decide de ce que la recuperation a le droit de
     jeter. La premiere fois, rien ; la deuxieme, nos caches de code. */
  var _nbErr=0;try{_nbErr=Number(localStorage.getItem("magoBootErreurs")||0)||0;}catch(_){}
  _nbErr++;try{localStorage.setItem("magoBootErreurs",String(_nbErr));}catch(_){}
  /* Le texte de l'erreur reste a l'ecran, en gris : avant, le panneau du
     premier script etait efface par cet ecran, et il ne restait que « un
     petit souci » a se mettre sous la dent. */
  var _diag="";try{_diag=String((e&&(e.stack||e.message))||e).slice(0,600);}catch(_){}
  var _ico="";try{_ico=icoTarget(44);}catch(_){}
  document.body.innerHTML='<div style="position:fixed;inset:0;background:#151210;color:#f4f0e9;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:28px;font-family:system-ui,-apple-system,BlinkMacSystemFont,sans-serif;z-index:99999;overflow:auto">'+
    '<div style="margin-bottom:14px;color:var(--s1);display:flex;justify-content:center">'+_ico+'</div>'+
    '<div style="font-size:18px;font-weight:800;margin-bottom:8px">Un instant…</div>'+
    '<div style="font-size:14px;color:#9a8f80;max-width:300px;line-height:1.5;margin-bottom:24px">Magofeed a rencontré un petit souci au démarrage. On repart proprement, tes données sont en sécurité.</div>'+
    '<button id="mago-recover" style="background:#f4f0e9;color:#151210;border:none;border-radius:14px;padding:13px 28px;font-size:15px;font-weight:800;cursor:pointer">Recharger l\'app</button>'+
    /* Deuxieme passage dans la meme session : recharger n'a pas suffi. On
       offre alors de repartir des donnees locales — sans que ce soit le
       premier geste propose, parce qu'il coute les points et favoris
       locaux non synchronises. */
    (_triedRecover?'<button id="mago-reset" style="margin-top:12px;background:transparent;color:#9a8f80;border:1.5px solid #3a332c;border-radius:14px;padding:11px 22px;font-size:13px;font-weight:700;cursor:pointer">Réinitialiser les données locales</button>':'')+
    '<pre id="mago-diag" style="margin-top:22px;max-width:320px;text-align:left;white-space:pre-wrap;word-break:break-word;font-size:10px;line-height:1.4;color:#6f675c"></pre></div>';
  try{document.getElementById("mago-diag").textContent=_diag;}catch(_){}
  var _doRecover=function(){
    try{sessionStorage.setItem("mago_boot_recover","1");}catch(_){}
    /* Hors ligne, les caches du service worker sont la SEULE copie de l'app :
       les vider, c'etait la page d'erreur du navigateur (« site inaccessible »)
       a la place d'une app qui demarrait tres bien avec eux. On recharge, et
       rien d'autre. */
    var enLigne=true;try{enLigne=navigator.onLine!==false;}catch(_){}
    if(!enLigne||!window.caches||!caches.keys){location.reload();return;}
    var fini=false;function go(){if(fini)return;fini=true;location.reload();}
    setTimeout(go,4000);
    /* Premiere erreur : le code en cache est peut-etre simplement perime. On
       demande au service worker de se mettre a jour, puis on recharge. */
    if(_nbErr<2){
      var p=Promise.resolve();
      try{if(navigator.serviceWorker&&navigator.serviceWorker.getRegistration)p=navigator.serviceWorker.getRegistration().then(function(r){return r&&r.update();});}catch(_){}
      p.catch(function(){}).then(go);
      return;
    }
    /* Deuxieme erreur consecutive : on jette nos caches de CODE (magofeed-*),
       jamais les vignettes (magofeed-img-v1 : ~1 Mo a retelecharger, et
       elles n'ont rien a voir avec un plantage), ni ceux d'un autre site.
       Et seulement si le serveur REPOND : le navigateur se dit « en ligne »
       des que le wifi est accroche, meme sans internet derriere (sous-sol,
       portail captif), et jeter le code sans pouvoir le retelecharger, c'est
       la page d'erreur du navigateur. La sonde porte une cle unique pour que
       le service worker ne la serve pas depuis son cache. */
    var sonde=Promise.resolve(false);
    try{sonde=fetch("./sw.js?sonde="+Date.now(),{cache:"no-store"}).then(function(r){return !!(r&&r.ok);},function(){return false;});}catch(_){}
    sonde.then(function(joignable){
      if(!joignable){go();return;}
      caches.keys().then(function(ks){
        return Promise.all(ks.filter(function(k){return k.indexOf("magofeed-")===0&&k!=="magofeed-img-v1";}).map(function(k){return caches.delete(k);}));
      }).catch(function(){}).then(go);
    });
  };
  var _rb=document.getElementById("mago-recover");if(_rb)_rb.onclick=_doRecover;
  var _rz=document.getElementById("mago-reset");if(_rz)_rz.onclick=function(){
    /* Seulement NOS cles (mago*, mago_*) : jamais firebase:authUser, qui porte
       la session du compte, ni magoAuth* (le souvenir qu'un vrai compte existe
       ici, sans lequel l'app risquerait de poser un anonyme a sa place). Le
       journal des plantages (magoErr*) reste : il raconte justement ce qui
       vient de se passer. */
    try{
      var cles=[];for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf("mago")===0&&k.indexOf("magoErr")!==0&&k.indexOf("magoAuth")!==0)cles.push(k);}
      cles.forEach(function(k){try{localStorage.removeItem(k);}catch(_){}});
    }catch(_){}
    try{sessionStorage.removeItem("mago_boot_recover");}catch(_){}
    location.reload();
  };
  // Récupération auto UNE seule fois (si pas déjà tentée dans cette session).
  if(!_triedRecover)setTimeout(_doRecover,1300);
}
/* Dernière ligne : cette tranche est arrivée et s'est exécutée en entier (voir __magoBootOK dans index.html). */
/* Le nom vient de l'adresse du fichier : un nom écrit en dur (« 80-pour-toi »)
   passait pour une phrase française non traduite. */
(window.__magoTranches=window.__magoTranches||{})[String((document.currentScript||{}).src||"").replace(/^.*\/app\//,"").replace(/\.js.*$/,"")||"?"]=true;
