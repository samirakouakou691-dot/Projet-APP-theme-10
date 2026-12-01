/* =====================================================================
   ClubHub · ui.js
   Rôle : interface commune (CH.ui).
   1) Messages éphémères (toasts), fenêtres (modales), confirmations
   2) Composants HTML réutilisables : carte, badge, avatar, champ,
      tableau, onglets, état vide...
   3) Graphiques SVG simples, QR code, impression
   Tous les textes venant des données passent par CH.u.esc().
   ===================================================================== */
window.CH = window.CH || {};

CH.ui = (function () {
  'use strict';
  var u = CH.u, esc = CH.u.esc, ic = function (n, c) { return CH.icone(n, c); };
  var compteurId = 0;
  function nouvelId(prefixe) { compteurId += 1; return (prefixe || 'el') + '-' + compteurId; }

  /* =================================================================
     1) TOASTS, MODALES, CONFIRMATIONS
     ================================================================= */
  function toast(message, ton) {
    ton = ton || 'success';
    var zone = u.$('.toasts');
    if (!zone) {
      zone = document.createElement('div');
      zone.className = 'toasts';
      zone.setAttribute('role', 'status');
      zone.setAttribute('aria-live', 'polite');
      document.body.appendChild(zone);
    }
    var icone = { success: 'valideRond', danger: 'erreur', warning: 'alerte', info: 'info' }[ton] || 'info';
    var el = document.createElement('div');
    el.className = 'toast is-' + ton;
    el.innerHTML = ic(icone) + '<span>' + esc(message) + '</span>';
    zone.appendChild(el);
    setTimeout(function () { el.classList.add('is-leaving'); setTimeout(function () { el.remove(); }, 300); }, ton === 'danger' ? 4500 : 3200);
  }

  // Ouvre une fenêtre. Options :
  //   titre, contenu (HTML), pied (HTML des boutons), taille ('s' | 'l')
  //   surValidation(donnees, form, modal) : appelé à l'envoi du formulaire de la fenêtre
  //   actions : { nom: function (bouton, modal) } pour les boutons data-modal-action="nom"
  //   surOuverture(modal), surFermeture()
  var pileModales = [];
  function ouvrirModal(o) {
    var dernierFocus = document.activeElement;
    var idTitre = nouvelId('titre');
    var overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML =
      '<div class="modal ' + (o.taille ? 'modal-' + o.taille : '') + '" role="dialog" aria-modal="true" aria-labelledby="' + idTitre + '">' +
        '<div class="modal-header"><h3 id="' + idTitre + '">' + esc(o.titre || '') + '</h3>' +
        '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-modal-close aria-label="Fermer">' + ic('fermer') + '</button></div>' +
        '<div class="modal-body"><div class="alert alert-danger modal-erreur mb-2" hidden>' + ic('erreur') + '<span class="alert-text"></span></div>' + (o.contenu || '') + '</div>' +
        (o.pied ? '<div class="modal-footer">' + o.pied + '</div>' : '') +
      '</div>';
    document.body.appendChild(overlay);
    document.body.classList.add('no-scroll');
    var boite = overlay.querySelector('.modal');
    var modal = {
      element: boite,
      corps: boite.querySelector('.modal-body'),
      fermer: fermer,
      erreur: function (message) {
        var zone = boite.querySelector('.modal-erreur');
        zone.hidden = !message;
        zone.querySelector('.alert-text').textContent = message || '';
        if (message) zone.scrollIntoView({ block: 'nearest' });
      }
    };

    // Relier les boutons « envoyer » du pied au formulaire du corps
    var form = boite.querySelector('.modal-body form');
    if (form) {
      if (!form.id) form.id = nouvelId('form');
      u.$$('[data-submit]', boite).forEach(function (b) { b.setAttribute('form', form.id); b.type = 'submit'; });
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        if (!o.surValidation) return;
        u.effacerErreurs(form);
        modal.erreur('');
        var boutons = u.$$('[type="submit"]', boite);
        boutons.forEach(function (b) { occupe(b, true); });
        try {
          var resultat = await o.surValidation(u.lireFormulaire(form), form, modal);
          if (resultat !== false) fermer();
        } catch (err) {
          if (err && err.erreurs && Object.keys(err.erreurs).length) u.afficherErreurs(form, err.erreurs);
          modal.erreur(messageErreur(err));
        } finally {
          boutons.forEach(function (b) { occupe(b, false); });
        }
      });
    }

    // Boutons d'action propres à la fenêtre
    boite.addEventListener('click', function (e) {
      if (e.target.closest('[data-modal-close]')) { fermer(); return; }
      var b = e.target.closest('[data-modal-action]');
      if (b && o.actions && o.actions[b.dataset.modalAction]) o.actions[b.dataset.modalAction](b, modal, e);
    });
    // Fermeture : clic sur le fond, touche Échap
    overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) fermer(); });
    function surTouche(e) {
      if (pileModales[pileModales.length - 1] !== modal) return;
      if (e.key === 'Escape') { e.preventDefault(); fermer(); }
      if (e.key === 'Tab') pieger(e, boite);
    }
    document.addEventListener('keydown', surTouche);

    function fermer() {
      if (!overlay.isConnected) return;
      overlay.remove();
      document.removeEventListener('keydown', surTouche);
      pileModales = pileModales.filter(function (m) { return m !== modal; });
      if (!pileModales.length) document.body.classList.remove('no-scroll');
      if (dernierFocus && dernierFocus.focus && dernierFocus.isConnected) dernierFocus.focus();
      if (o.surFermeture) o.surFermeture();
    }
    pileModales.push(modal);

    // Placer le focus sur le premier champ (ou le bouton fermer)
    var premier = boite.querySelector('.modal-body input:not([type="hidden"]):not([disabled]), .modal-body select, .modal-body textarea') || boite.querySelector('[data-modal-close]');
    setTimeout(function () { if (premier) premier.focus({ preventScroll: true }); }, 30);
    apresRendu(boite);
    if (o.surOuverture) o.surOuverture(modal);
    return modal;
  }

  // Garde le focus clavier à l'intérieur de la fenêtre (accessibilité)
  function pieger(e, boite) {
    var f = u.$$('a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])', boite)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var premier = f[0], dernier = f[f.length - 1];
    if (e.shiftKey && document.activeElement === premier) { e.preventDefault(); dernier.focus(); }
    else if (!e.shiftKey && document.activeElement === dernier) { e.preventDefault(); premier.focus(); }
  }

  // Demande de confirmation : renvoie une promesse (true si confirmé)
  function confirmer(o) {
    return new Promise(function (resoudre) {
      var reponse = false;
      ouvrirModal({
        titre: o.titre || 'Confirmer',
        taille: 's',
        contenu: '<p class="pre-line">' + esc(o.message || '') + '</p>',
        pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button>' +
              '<button type="button" class="btn ' + (o.danger ? 'btn-danger' : 'btn-primary') + '" data-modal-action="ok">' + esc(o.bouton || 'Confirmer') + '</button>',
        actions: { ok: function (b, m) { reponse = true; m.fermer(); } },
        surFermeture: function () { resoudre(reponse); }
      });
    });
  }

  // Message lisible à partir d'une erreur (API ou JavaScript)
  function messageErreur(err) {
    if (!err) return 'Une erreur est survenue.';
    if (err.statut === 0) return 'Impossible de joindre le serveur. Vérifiez votre connexion internet.';
    return err.message || 'Une erreur est survenue.';
  }

  // Met un bouton en attente (désactivé + petit cercle qui tourne)
  function occupe(bouton, actif) {
    if (!bouton) return;
    if (actif) {
      if (bouton.dataset.occupe) return;
      bouton.dataset.occupe = '1';
      bouton.dataset.texte = bouton.innerHTML;
      bouton.disabled = true;
      bouton.innerHTML = '<span class="spinner" aria-hidden="true"></span><span>Patientez…</span>';
    } else if (bouton.dataset.occupe) {
      bouton.innerHTML = bouton.dataset.texte;
      bouton.disabled = false;
      delete bouton.dataset.occupe;
    }
  }

  /* =================================================================
     2) COMPOSANTS HTML
     ================================================================= */
  function carte(titre, corps, o) {
    o = o || {};
    var entete = titre || o.actions ? '<div class="card-header"><div><h3>' + (o.icone ? ic(o.icone) : '') + esc(titre || '') + '</h3>' +
      (o.sous ? '<div class="card-sub">' + esc(o.sous) + '</div>' : '') + '</div>' + (o.actions ? '<div class="row">' + o.actions + '</div>' : '') + '</div>' : '';
    return '<section class="card ' + (o.classe || '') + '"' + (o.id ? ' id="' + esc(o.id) + '"' : '') + '>' + entete + corps + '</section>';
  }

  function badge(texte, ton, icone) {
    return '<span class="badge badge-' + (ton || 'neutral') + '">' + (icone ? ic(icone, 'ico-sm') : '') + esc(texte) + '</span>';
  }
  function badgeStatut(statut) { var s = CH.constantes.STATUTS[statut] || { libelle: statut, ton: 'neutral' }; return badge(s.libelle, s.ton); }
  function badgeEtat(etat) { var s = CH.constantes.ETATS_COTISATION[etat] || { libelle: etat, ton: 'neutral' }; return badge(s.libelle, s.ton); }
  function badgePresence(code) {
    if (!code) return badge('Non pointé', 'neutral');
    var p = CH.constantes.PRESENCES[code]; return badge(p.libelle, p.ton);
  }

  function avatar(personne, taille) {
    var classe = 'avatar ' + (taille ? 'avatar-' + taille : '');
    var nom = u.nomComplet(personne);
    if (personne && personne.photo) return '<span class="' + classe + '"><img src="' + esc(personne.photo) + '" alt="Photo de ' + esc(nom) + '"></span>';
    return '<span class="' + classe + ' ' + u.couleurAvatar(nom) + '" aria-hidden="true">' + esc(u.initiales(personne)) + '</span>';
  }

  function vide(texte, icone, action) {
    return '<div class="empty">' + ic(icone || 'info') + '<p>' + esc(texte) + '</p>' + (action || '') + '</div>';
  }

  function stat(o) {
    return '<div class="stat"><div class="stat-icon tone-' + (o.ton || 'primary') + '">' + ic(o.icone || 'info') + '</div><div class="list-main">' +
      '<div class="stat-label">' + esc(o.libelle) + '</div><div class="stat-value' + (o.texte ? ' is-text' : '') + '">' + esc(o.valeur) + '</div>' +
      (o.sous ? '<div class="stat-sub">' + esc(o.sous) + '</div>' : '') + '</div></div>';
  }

  function alerte(texte, ton, action, icone) {
    var ico = icone || { danger: 'alerte', warning: 'alerte', success: 'valideRond', info: 'info' }[ton || 'info'];
    return '<div class="alert alert-' + (ton || 'info') + '">' + ic(ico) + '<span class="alert-text">' + esc(texte) + '</span>' + (action || '') + '</div>';
  }

  // Options d'une liste déroulante : chaînes ou objets { valeur, libelle }
  function options(liste, selection, videTexte) {
    var html = videTexte != null ? '<option value="">' + esc(videTexte) + '</option>' : '';
    return html + liste.map(function (o) {
      var v = typeof o === 'object' ? o.valeur : o, l = typeof o === 'object' ? o.libelle : o;
      return '<option value="' + esc(v) + '"' + (String(v) === String(selection) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }

  // Champ de formulaire complet (étiquette + champ + aide + zone d'erreur)
  // o : { type, nom, label, valeur, requis, placeholder, aide, options, videTexte, attrs, plein, lignes, autocomplete }
  function champ(o) {
    var id = nouvelId('f-' + o.nom);
    var attrs = (o.requis ? ' required' : '') + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : '') +
      (o.autocomplete ? ' autocomplete="' + esc(o.autocomplete) + '"' : '') + (o.attrs ? ' ' + o.attrs : '');
    var controle;
    if (o.type === 'select') {
      controle = '<select class="select" id="' + id + '" name="' + esc(o.nom) + '"' + attrs + '>' + options(o.options || [], o.valeur, o.videTexte) + '</select>';
    } else if (o.type === 'textarea') {
      controle = '<textarea class="textarea" id="' + id + '" name="' + esc(o.nom) + '" rows="' + (o.lignes || 4) + '"' + attrs + '>' + esc(o.valeur || '') + '</textarea>';
    } else if (o.type === 'password') {
      controle = '<div class="input-group"><input class="input" type="password" id="' + id + '" name="' + esc(o.nom) + '" value="' + esc(o.valeur || '') + '"' + attrs + '>' +
        '<button type="button" class="btn btn-ghost btn-icon" data-ui="voir-mdp" aria-label="Afficher le mot de passe" aria-controls="' + id + '">' + ic('oeil') + '</button></div>';
    } else {
      controle = '<input class="input" type="' + (o.type || 'text') + '" id="' + id + '" name="' + esc(o.nom) + '" value="' + esc(o.valeur == null ? '' : o.valeur) + '"' + attrs + '>';
    }
    return '<div class="field' + (o.plein ? ' span-all' : '') + '"><label for="' + id + '">' + esc(o.label) + (o.requis ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label>' +
      controle + (o.aide ? '<span class="field-hint">' + esc(o.aide) + '</span>' : '') + '<span class="field-error" aria-live="polite"></span></div>';
  }

  // Case à cocher
  function caseACocher(nom, libelle, coche, valeur) {
    return '<label class="check"><input type="checkbox" name="' + esc(nom) + '"' + (valeur != null ? ' value="' + esc(valeur) + '"' : '') + (coche ? ' checked' : '') + '><span>' + libelle + '</span></label>';
  }

  function dateBloc(iso) { var jm = u.jourMois(iso); return '<div class="date-block" aria-hidden="true"><b>' + jm.jour + '</b><span>' + jm.mois + '</span></div>'; }

  // Barre de progression (la largeur est appliquée par apresRendu)
  function progression(pourcentage, ton, libelle) {
    var p = Math.max(0, Math.min(100, Math.round(pourcentage || 0)));
    return '<div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"' + (libelle ? ' aria-label="' + esc(libelle) + '"' : '') + '>' +
      '<div class="progress-bar' + (ton ? ' is-' + ton : '') + '" data-pct="' + p + '"></div></div>';
  }

  // Onglets : liste [{ id, libelle, compte }], id actif, fonction qui donne le lien
  function onglets(liste, actif, lien) {
    return '<nav class="tabs" aria-label="Sous-rubriques">' + liste.map(function (o) {
      return '<a class="tab" href="' + lien(o.id) + '" aria-selected="' + (o.id === actif) + '"' + (o.id === actif ? ' aria-current="page"' : '') + '>' +
        esc(o.libelle) + (o.compte ? ' <span class="count">' + o.compte + '</span>' : '') + '</a>';
    }).join('') + '</nav>';
  }

  // Tableau qui devient une liste de fiches sur téléphone
  // colonnes : [{ titre, rendu: function (ligne) -> HTML, classe, principal: true, actions: true }]
  function tableau(colonnes, lignes, texteVide) {
    if (!lignes.length) return vide(texteVide || 'Aucun élément.', 'liste');
    return '<div class="table-wrap"><table class="table"><thead><tr>' + colonnes.map(function (c) {
      return '<th scope="col"' + (c.classe ? ' class="' + c.classe + '"' : '') + '>' + esc(c.titre) + '</th>';
    }).join('') + '</tr></thead><tbody>' + lignes.map(function (l) {
      return '<tr>' + colonnes.map(function (c) {
        var classes = [c.classe || '', c.principal ? 'td-main' : '', c.actions ? 'td-actions' : ''].join(' ').trim();
        return '<td data-label="' + esc(c.titre) + '"' + (classes ? ' class="' + classes + '"' : '') + '>' + c.rendu(l) + '</td>';
      }).join('') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }

  function chargement() { return '<div class="loading" aria-label="Chargement"><div class="spinner"></div></div>'; }

  function blocErreur(err) {
    return '<div class="card">' + vide(messageErreur(err), 'erreur', '<button class="btn btn-outline" data-action="recharger">' + ic('actualiser') + 'Réessayer</button>') + '</div>';
  }

  // Après insertion du HTML : largeur des barres, etc. (autorisé par la CSP car fait en JavaScript)
  function apresRendu(racine) {
    u.$$('[data-pct]', racine).forEach(function (b) { b.style.width = b.dataset.pct + '%'; });
  }

  /* =================================================================
     3) GRAPHIQUES, QR CODE, IMPRESSION
     ================================================================= */
  // Format court pour les axes : 25 000 -> 25 k
  function court(n) {
    if (Math.abs(n) >= 1e6) return (n / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' M';
    if (Math.abs(n) >= 1e3) return (n / 1e3).toLocaleString('fr-FR', { maximumFractionDigits: 1 }) + ' k';
    return String(n);
  }
  // Maximum « rond » pour l'axe (1, 2, 5 x 10^n)
  function maxRond(v) {
    if (v <= 0) return 1;
    var p = Math.pow(10, Math.floor(Math.log10(v))), r = v / p;
    return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 5 ? 5 : 10) * p;
  }
  // Rectangle à coins arrondis seulement en haut (barre posée sur l'axe)
  function cheminBarre(x, y, l, h, r) {
    if (h <= 0) return '';
    r = Math.min(r, l / 2, h);
    return 'M' + x + ',' + (y + h) + 'V' + (y + r) + 'Q' + x + ',' + y + ' ' + (x + r) + ',' + y + 'H' + (x + l - r) + 'Q' + (x + l) + ',' + y + ' ' + (x + l) + ',' + (y + r) + 'V' + (y + h) + 'Z';
  }

  // Barres groupées : { categories: ['nov.', 'déc.'], series: [{ nom, valeurs: [..] }], titre }
  // Accessibilité : légende, info-bulle au survol (title) et tableau des valeurs dépliable
  function graphBarres(o) {
    var W = 520, H = 240, g = 46, b = 30, hautPlot = H - b - 14;
    var max = maxRond(Math.max.apply(null, o.series.reduce(function (t, s) { return t.concat(s.valeurs); }, [0])));
    var largeurGroupe = (W - g) / o.categories.length;
    var largeurBarre = Math.min(34, (largeurGroupe * 0.62) / o.series.length);
    var svg = '';
    for (var i = 0; i <= 4; i++) {                       // lignes de repère
      var y = 14 + hautPlot - (hautPlot * i / 4);
      svg += '<line class="grid-line" x1="' + g + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text x="' + (g - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + court(max * i / 4) + '</text>';
    }
    o.categories.forEach(function (cat, ci) {
      var debut = g + ci * largeurGroupe + (largeurGroupe - largeurBarre * o.series.length - 2 * (o.series.length - 1)) / 2;
      o.series.forEach(function (s, si) {
        var v = s.valeurs[ci] || 0, h = hautPlot * v / max, x = debut + si * (largeurBarre + 2), yb = 14 + hautPlot - h;
        svg += '<g><rect class="bar-hit" x="' + x + '" y="14" width="' + largeurBarre + '" height="' + hautPlot + '"><title>' + esc(s.nom + ' · ' + cat + ' : ' + u.formatMontant(v)) + '</title></rect>' +
          '<path class="bar-' + (si + 1) + '" d="' + cheminBarre(x, yb, largeurBarre, h, 4) + '"/></g>';
      });
      svg += '<text x="' + (g + ci * largeurGroupe + largeurGroupe / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(cat) + '</text>';
    });
    var legende = '<div class="legend">' + o.series.map(function (s, i) { return '<span><i class="sw-' + (i + 1) + '"></i>' + esc(s.nom) + '</span>'; }).join('') + '</div>';
    var table = '<details class="mt-2"><summary class="text-small text-muted">Voir les valeurs en tableau</summary><div class="table-wrap mt-1"><table class="table"><thead><tr><th>Mois</th>' +
      o.series.map(function (s) { return '<th class="num">' + esc(s.nom) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      o.categories.map(function (c, ci) { return '<tr><td data-label="Mois">' + esc(c) + '</td>' + o.series.map(function (s) { return '<td class="num" data-label="' + esc(s.nom) + '">' + u.formatMontant(s.valeurs[ci] || 0) + '</td>'; }).join('') + '</tr>'; }).join('') +
      '</tbody></table></div></details>';
    return legende + '<div class="chart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.titre || 'Graphique') + '">' + svg + '</svg></div>' + table;
  }

  // Barres horizontales étiquetées : [{ libelle, valeur, total, ton, texte }]
  function barList(lignes) {
    return '<div class="barlist">' + lignes.map(function (l) {
      var pct = l.total ? (l.valeur / l.total) * 100 : 0;
      return '<div class="barlist-row"><span>' + esc(l.libelle) + '</span>' + progression(pct, l.ton, l.libelle) + '<b>' + esc(l.texte != null ? l.texte : l.valeur) + '</b></div>';
    }).join('') + '</div>';
  }

  // QR code en SVG (bibliothèque qrcode-generator, licence MIT, dans assets/js/vendor)
  function qr(texte) {
    if (typeof window.qrcode !== 'function') return '<div class="qr">' + ic('qr', 'ico-lg') + '</div>';
    var q = window.qrcode(0, 'M');
    q.addData(texte);
    q.make();
    var n = q.getModuleCount(), d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return '<div class="qr"><svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="QR code de vérification"><path d="' + d + '" fill="#14213D"/></svg></div>';
  }

  // Imprime (ou enregistre en PDF) uniquement l'élément donné
  function imprimer(element) {
    if (!element) { window.print(); return; }
    element.classList.add('print-target');
    document.body.classList.add('printing');
    var nettoyer = function () {
      element.classList.remove('print-target');
      document.body.classList.remove('printing');
      window.removeEventListener('afterprint', nettoyer);
    };
    window.addEventListener('afterprint', nettoyer);
    window.print();
    setTimeout(nettoyer, 1500);
  }

  // Lien WhatsApp avec un message prêt à envoyer
  function lienWhatsApp(texte, numero) {
    var n = String(numero || '').replace(/\D/g, '');
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(texte);
  }

  /* =================================================================
     4) COMPORTEMENTS GLOBAUX (afficher le mot de passe, thème)
     ================================================================= */
  function basculerTheme() {
    var actuel = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    var nouveau = actuel === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nouveau);
    try { localStorage.setItem('clubhub_theme', nouveau); } catch (e) { /* stockage bloqué */ }
    u.$$('[data-ui="theme"]').forEach(majBoutonTheme);
  }
  function majBoutonTheme(b) {
    var sombre = document.documentElement.getAttribute('data-theme') === 'dark';
    b.innerHTML = ic(sombre ? 'soleil' : 'lune');
    b.setAttribute('aria-label', sombre ? 'Passer en mode clair' : 'Passer en mode sombre');
    b.title = b.getAttribute('aria-label');
  }
  function boutonTheme() { return '<button type="button" class="btn btn-ghost btn-icon" data-ui="theme"></button>'; }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-ui]');
    if (!b) return;
    if (b.dataset.ui === 'theme') basculerTheme();
    if (b.dataset.ui === 'voir-mdp') {
      var champMdp = document.getElementById(b.getAttribute('aria-controls'));
      if (!champMdp) return;
      var visible = champMdp.type === 'text';
      champMdp.type = visible ? 'password' : 'text';
      b.innerHTML = ic(visible ? 'oeil' : 'oeilBarre');
      b.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
    }
  });
  // Met à jour les boutons de thème présents dans la page
  function initTheme() { u.$$('[data-ui="theme"]').forEach(majBoutonTheme); }

  return {
    toast: toast, modal: ouvrirModal, confirmer: confirmer, messageErreur: messageErreur, occupe: occupe,
    carte: carte, badge: badge, badgeStatut: badgeStatut, badgeEtat: badgeEtat, badgePresence: badgePresence,
    avatar: avatar, vide: vide, stat: stat, alerte: alerte, options: options, champ: champ, caseACocher: caseACocher,
    dateBloc: dateBloc, progression: progression, onglets: onglets, tableau: tableau, chargement: chargement,
    blocErreur: blocErreur, apresRendu: apresRendu, graphBarres: graphBarres, barList: barList, qr: qr,
    imprimer: imprimer, lienWhatsApp: lienWhatsApp, boutonTheme: boutonTheme, initTheme: initTheme
  };
})();
