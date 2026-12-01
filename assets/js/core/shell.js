/* =====================================================================
   ClubHub · shell.js
   Rôle : la « coquille » des espaces connectés (membre et admin).
   - ordinateur : menu latéral bleu nuit toujours visible
   - téléphone / tablette : menu coulissant (bouton ☰) + barre d'onglets
     en bas de l'écran avec les rubriques principales
   - barre du haut : titre de la page, mode sombre, cloche (compteur)
   ===================================================================== */
window.CH = window.CH || {};

CH.shell = (function () {
  'use strict';
  var u = CH.u, esc = CH.u.esc, ic = function (n, c) { return CH.icone(n, c); };
  var conf = null;

  // Logo : image choisie dans les paramètres, sinon le logo dessiné
  function logo() {
    var p = CH.parametres || {};
    return '<span class="brand-mark">' + (p.logo ? '<img src="' + esc(p.logo) + '" alt="">' : CH.logoSVG()) + '</span>';
  }

  // o : { espace: 'membre' | 'admin', menu: [{ id, libelle, icone, permission, compteur }], barreBas: [ids], utilisateur, cloche: { lien, compteur } }
  function monter(o) {
    conf = o;
    var utilisateur = o.utilisateur;
    var visibles = o.menu.filter(function (m) { return !m.permission || CH.session.a(m.permission); });
    conf.visibles = visibles;
    var nomEspace = o.espace === 'membre' ? 'Espace membre' : (utilisateur.role === 'admin' ? 'Administration' : 'Espace bureau');
    var bascule = '';
    if (o.espace === 'membre' && CH.session.estBureau()) bascule = '<a class="nav-link sidebar-switch" href="admin.html">' + ic('mallette') + '<span>Espace bureau</span></a>';
    if (o.espace === 'admin' && utilisateur.role === 'membre') bascule = '<a class="nav-link sidebar-switch" href="membre.html">' + ic('utilisateur') + '<span>Mon espace membre</span></a>';

    var lienMenu = function (m) {
      return '<a class="nav-link" href="#/' + m.id + '" data-nav="' + m.id + '">' + ic(m.icone) + '<span>' + esc(m.libelle) + '</span>' +
        (m.compteur ? '<span class="count" data-compteur="' + m.compteur + '" hidden></span>' : '') + '</a>';
    };
    var bas = (o.barreBas || []).map(function (id) { return visibles.filter(function (m) { return m.id === id; })[0]; }).filter(Boolean);

    var html =
      '<div class="app" id="app-shell">' +
        '<aside class="sidebar" id="menu-lateral" aria-label="Menu principal">' +
          '<div class="sidebar-head"><a class="brand" href="index.html">' + logo() + '<span class="brand-name">' + esc((CH.parametres && CH.parametres.nom) || 'ClubHub') + '</span></a>' +
          '<button type="button" class="btn btn-ghost btn-icon sidebar-close" data-shell="fermer-menu" aria-label="Fermer le menu">' + ic('fermer') + '</button></div>' +
          '<div class="sidebar-space">' + esc(nomEspace) + '</div>' +
          '<nav class="sidebar-nav">' + visibles.map(lienMenu).join('') + '</nav>' +
          '<div class="sidebar-foot">' + bascule +
            '<div class="sidebar-user">' + CH.ui.avatar(utilisateur, 'sm') + '<div><b>' + esc(u.nomComplet(utilisateur)) + '</b><small>' + esc(utilisateur.role === 'admin' ? 'Administrateur' : (utilisateur.poste || 'Membre')) + '</small></div></div>' +
            '<button type="button" class="nav-link" data-shell="deconnexion">' + ic('sortie') + '<span>Se déconnecter</span></button>' +
          '</div>' +
        '</aside>' +
        '<div class="sidebar-backdrop" data-shell="fermer-menu"></div>' +
        '<div class="app-main">' +
          '<header class="topbar">' +
            '<button type="button" class="btn btn-ghost btn-icon topbar-menu" data-shell="ouvrir-menu" aria-label="Ouvrir le menu" aria-controls="menu-lateral" aria-expanded="false">' + ic('menu') + '</button>' +
            '<div class="topbar-title"><h1 id="titre-page">' + esc(nomEspace) + '</h1></div>' +
            '<div class="topbar-actions">' + CH.ui.boutonTheme() +
              (o.cloche ? '<a class="btn btn-ghost btn-icon bell" href="' + o.cloche.lien + '" aria-label="' + esc(o.cloche.libelle) + '" title="' + esc(o.cloche.libelle) + '">' + ic('cloche') + '<span class="count" data-compteur="' + o.cloche.compteur + '" hidden></span></a>' : '') +
            '</div>' +
          '</header>' +
          '<main class="content" id="contenu" tabindex="-1"></main>' +
        '</div>' +
        '<nav class="bottom-nav" aria-label="Navigation rapide">' +
          bas.map(function (m) {
            return '<a class="bottom-link" href="#/' + m.id + '" data-nav="' + m.id + '">' + ic(m.icone) + '<span>' + esc(m.libelleCourt || m.libelle) + '</span>' +
              (m.compteur ? '<span class="count" data-compteur="' + m.compteur + '" hidden></span>' : '') + '</a>';
          }).join('') +
          '<button type="button" class="bottom-link" data-shell="ouvrir-menu" data-nav-plus aria-label="Plus de rubriques">' + ic('grille') + '<span>Plus</span></button>' +
        '</nav>' +
      '</div>';

    document.getElementById('app').innerHTML = html;
    document.body.classList.add('has-bottomnav');
    CH.ui.initTheme();
    brancherEvenements();
    return document.getElementById('contenu');
  }

  function brancherEvenements() {
    var app = document.getElementById('app-shell');
    app.addEventListener('click', function (e) {
      var b = e.target.closest('[data-shell]');
      if (b) {
        var action = b.dataset.shell;
        if (action === 'ouvrir-menu') ouvrirMenu(true);
        if (action === 'fermer-menu') ouvrirMenu(false);
        if (action === 'deconnexion') {
          CH.ui.confirmer({ titre: 'Se déconnecter', message: 'Voulez-vous vraiment vous déconnecter ?', bouton: 'Se déconnecter' })
            .then(function (ok) { if (ok) CH.session.deconnecter(); });
        }
        return;
      }
      if (e.target.closest('.sidebar a')) ouvrirMenu(false);   // fermer le menu après un choix (téléphone)
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && app.classList.contains('menu-open')) ouvrirMenu(false); });
  }

  function ouvrirMenu(ouvrir) {
    var app = document.getElementById('app-shell');
    app.classList.toggle('menu-open', ouvrir);
    u.$$('[data-shell="ouvrir-menu"].topbar-menu').forEach(function (b) { b.setAttribute('aria-expanded', String(ouvrir)); });
    if (ouvrir) { var premier = u.$('.sidebar .nav-link'); if (premier) premier.focus(); }
  }

  // Appelé à chaque changement de page : rubrique active + titre
  function activer(idPage, def) {
    u.$$('[data-nav]').forEach(function (a) {
      if (a.dataset.nav === idPage) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    var dansBarre = u.$$('.bottom-nav [data-nav="' + idPage + '"]').length > 0;
    var plus = u.$('[data-nav-plus]');
    if (plus) { if (!dansBarre) plus.setAttribute('aria-current', 'page'); else plus.removeAttribute('aria-current'); }
    var titre = u.$('#titre-page');
    if (titre && def) titre.textContent = def.titre;
    rafraichirCompteurs();
  }

  // Met à jour les pastilles (notifications non lues, demandes en attente...)
  var enCours = false;
  async function rafraichirCompteurs() {
    if (enCours) return;
    enCours = true;
    try {
      var c = await CH.api.compteurs();
      u.$$('[data-compteur]').forEach(function (el) {
        var n = c[el.dataset.compteur] || 0;
        el.textContent = n > 99 ? '99+' : n;
        el.hidden = !n;
      });
    } catch (e) { /* compteurs non vitaux : on ignore l'erreur */ }
    finally { enCours = false; }
  }

  return { monter: monter, activer: activer, rafraichirCompteurs: rafraichirCompteurs, ouvrirMenu: ouvrirMenu };
})();
