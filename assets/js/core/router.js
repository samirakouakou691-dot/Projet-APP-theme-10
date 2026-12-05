/* =====================================================================
   Le Grin · router.js
   Rôle : navigation entre les pages sans recharger le site.
   L'adresse contient la page après le # : membre.html#/cotisations
   avec des paramètres éventuels : admin.html#/finances?onglet=paiements
   ---------------------------------------------------------------------
   Une page est un objet enregistré dans LG.pages.<espace>.<id> :
   {
     titre: 'Cotisations',
     rendu: async function (ctx) { return '<html>'; },   // obligatoire
     apres: function (racine, ctx) {},                     // après affichage
     actions: { nom: async function (bouton, ctx, evenement) {} },  // boutons data-action="nom"
     formulaires: { nom: async function (donnees, form, ctx) {} },  // <form data-form="nom">
     changements: { nom: function (champ, ctx) {} },       // data-change="nom" (listes, cases)
     saisies: { nom: function (champ, ctx) {} }            // data-input="nom" (recherche)
   }
   ctx = { params, page, rafraichir(), naviguer(page, params), lien(page, params) }
   ===================================================================== */
window.LG = window.LG || {};

LG.router = (function () {
  'use strict';
  var etat = { pages: {}, defaut: 'accueil', conteneur: null, courant: null, id: '', params: {}, avant: null };
  var compteurRendu = 0;

  // Lit la page et les paramètres dans l'adresse
  function lireAdresse() {
    var h = location.hash.replace(/^#\/?/, '');
    var morceaux = h.split('?');
    var params = {};
    new URLSearchParams(morceaux[1] || '').forEach(function (v, k) { params[k] = v; });
    return { page: morceaux[0] || etat.defaut, params: params };
  }

  // Construit un lien interne : lien('finances', { onglet: 'bilan' }) -> '#/finances?onglet=bilan'
  function lien(page, params) {
    var qs = params ? new URLSearchParams(Object.keys(params).reduce(function (o, k) {
      if (params[k] !== '' && params[k] != null) o[k] = params[k]; return o;
    }, {})).toString() : '';
    return '#/' + page + (qs ? '?' + qs : '');
  }

  function naviguer(page, params) {
    var cible = lien(page, params);
    if (location.hash === cible) rendre(true); else location.hash = cible;
  }

  function ctx() {
    return { params: etat.params, page: etat.id, rafraichir: function () { return rendre(true); }, naviguer: naviguer, lien: lien };
  }

  // Affiche la page demandée dans le conteneur
  async function rendre(garderDefilement) {
    var adresse = lireAdresse();
    var def = etat.pages[adresse.page];
    if (!def || (def.autorise && !def.autorise())) {
      history.replaceState(null, '', lien(etat.defaut));
      adresse = lireAdresse();
      def = etat.pages[etat.defaut];
    }
    var changementPage = etat.id !== adresse.page;
    etat.courant = def; etat.id = adresse.page; etat.params = adresse.params;
    if (etat.avant) etat.avant(adresse.page, def);
    var jeton = ++compteurRendu;
    var defilement = window.scrollY;
    if (!garderDefilement) etat.conteneur.innerHTML = LG.ui.chargement();
    try {
      var html = await def.rendu(ctx());
      if (jeton !== compteurRendu) return;               // une autre page a été demandée entre-temps
      etat.conteneur.innerHTML = bandeauMotDePasse(adresse) + html;
      LG.ui.apresRendu(etat.conteneur);
      if (def.apres) def.apres(etat.conteneur, ctx());
    } catch (err) {
      if (jeton !== compteurRendu) return;
      if (err && err.statut === 401 && LG.session.jeton()) { LG.session.effacer(); LG.session.versConnexion(); return; }
      console.error(err);
      etat.conteneur.innerHTML = LG.ui.blocErreur(err);
    }
    if (garderDefilement) window.scrollTo(0, defilement);
    else if (changementPage) { window.scrollTo(0, 0); etat.conteneur.focus({ preventScroll: true }); }
    else window.scrollTo(0, 0);
    var nom = (LG.parametres && LG.parametres.nom) || 'Le Grin';
    document.title = (def.titre ? def.titre + ' · ' : '') + nom;
  }

  // Bandeau d'avertissement tant que le mot de passe est provisoire (donné par le bureau),
  // seulement dans les espaces connectés, et pas sur la page où on le change.
  function bandeauMotDePasse(adresse) {
    var x = LG.session && LG.session.utilisateur();
    if (!x || !x.mot_de_passe_provisoire || !document.getElementById('app-shell')) return '';
    var admin = location.pathname.indexOf('admin.html') !== -1;
    if (admin && adresse.page === 'mon-compte') return '';
    if (!admin && adresse.page === 'profil' && adresse.params.onglet === 'securite') return '';
    var lien = admin ? '#/mon-compte' : '#/profil?onglet=securite';
    return LG.ui.alerte('Votre mot de passe est provisoire. Choisissez-en un nouveau, connu de vous seul.', 'warning',
      '<a class="btn btn-primary btn-sm" href="' + lien + '">Changer mon mot de passe</a>') + '<div class="mb-3"></div>';
  }

  // Exécute une fonction de page et affiche l'erreur éventuelle
  async function executer(fn, args, bouton) {
    if (bouton) LG.ui.occupe(bouton, true);
    try { return await fn.apply(null, args); }
    catch (err) { console.error(err); LG.ui.toast(LG.ui.messageErreur(err), 'danger'); }
    finally { if (bouton && bouton.isConnected) LG.ui.occupe(bouton, false); }
  }

  /* ---------- Délégation des événements (un seul écouteur pour tout le site) ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el || !etat.courant) return;
    if (el.dataset.action === 'recharger') { rendre(); return; }
    var fn = etat.courant.actions && etat.courant.actions[el.dataset.action];
    if (!fn) return;
    e.preventDefault();
    executer(fn, [el, ctx(), e], el.dataset.busy !== undefined ? el : null);
  });

  document.addEventListener('submit', async function (e) {
    var form = e.target.closest('form[data-form]');
    if (!form || !etat.courant) return;
    e.preventDefault();
    var fn = etat.courant.formulaires && etat.courant.formulaires[form.dataset.form];
    if (!fn) return;
    LG.u.effacerErreurs(form);
    var bouton = form.querySelector('[type="submit"]');
    LG.ui.occupe(bouton, true);
    try {
      await fn(LG.u.lireFormulaire(form), form, ctx());
    } catch (err) {
      console.error(err);
      if (err && err.erreurs && Object.keys(err.erreurs).length) LG.u.afficherErreurs(form, err.erreurs);
      LG.ui.toast(LG.ui.messageErreur(err), 'danger');
    } finally {
      if (bouton && bouton.isConnected) LG.ui.occupe(bouton, false);
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target.closest('[data-change]');
    if (!el || !etat.courant || !etat.courant.changements) return;
    var fn = etat.courant.changements[el.dataset.change];
    if (fn) executer(fn, [el, ctx(), e]);
  });

  var saisieDifferee = LG.u.debounce(function (el) {
    var fn = etat.courant && etat.courant.saisies && etat.courant.saisies[el.dataset.input];
    if (fn) executer(fn, [el, ctx()]);
  }, 220);
  document.addEventListener('input', function (e) {
    var el = e.target.closest('[data-input]');
    if (el) saisieDifferee(el);
  });

  // Démarrage : { pages, defaut, conteneur, avant(pageId, def) }
  function demarrer(o) {
    etat.pages = o.pages; etat.defaut = o.defaut; etat.conteneur = o.conteneur; etat.avant = o.avant || null;
    window.addEventListener('hashchange', function () { rendre(false); });
    return rendre(false);
  }

  return { demarrer: demarrer, naviguer: naviguer, lien: lien, rafraichir: function () { return rendre(true); }, pageCourante: function () { return etat.id; }, params: function () { return etat.params; } };
})();
