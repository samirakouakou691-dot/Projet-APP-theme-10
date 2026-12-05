/* =====================================================================
   Le Grin · Espace membre · Informations de l'association
   Onglets : Annonces, Réunions, Comptes rendus, Documents (règlement,
   statuts, PV), Bureau et membres (annuaire avec recherche).
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.membre = LG.pages.membre || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var cache = { cr: [], docs: [], annuaire: [] };
  var ONGLETS = [
    { id: 'annonces', libelle: 'Annonces' }, { id: 'reunions', libelle: 'Réunions' }, { id: 'comptes-rendus', libelle: 'Comptes rendus' },
    { id: 'documents', libelle: 'Documents' }, { id: 'annuaire', libelle: 'Bureau et membres' }
  ];

  function ligneMembre(m) {
    return '<div class="list-item" data-nom="' + esc((u.nomComplet(m) + ' ' + (m.poste || '') + ' ' + m.groupes.join(' ')).toLowerCase()) + '">' + ui.avatar(m) +
      '<div class="list-main"><div class="list-title">' + esc(u.nomComplet(m)) + '</div><div class="list-sub">' + esc(m.groupes.join(', ') || 'Aucune commission') + '</div></div>' +
      (m.poste && m.poste !== 'Membre' ? ui.badge(m.poste, 'info') : '') + '</div>';
  }

  LG.pages.membre.informations = {
    titre: 'Informations',
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'annonces';
      var html = ui.onglets(ONGLETS, onglet, function (id) { return ctx.lien('informations', { onglet: id }); });

      if (onglet === 'reunions') {
        var reunions = await LG.api.reunions.liste();
        var aVenir = reunions.filter(function (r) { return !u.estPassee(r.date); }).reverse();
        var passees = reunions.filter(function (r) { return u.estPassee(r.date); });
        var ligne = function (r) {
          return '<div class="list-item">' + ui.dateBloc(r.date) + '<div class="list-main"><div class="list-title">' + esc(r.titre) + '</div><div class="list-sub">' + esc(r.lieu) + (r.heure ? ' · ' + esc(u.formatHeure(r.heure)) : '') + '</div>' +
            (r.ordre_du_jour ? '<div class="text-small pre-line mt-1">' + esc(r.ordre_du_jour) + '</div>' : '') + '</div>' + (r.cible === 'bureau' ? ui.badge('Bureau', 'info') : ui.badge('Tous les membres', 'neutral')) + '</div>';
        };
        return html + '<div class="grid-2">' + ui.carte('Prochaines réunions', aVenir.length ? '<div class="list">' + aVenir.map(ligne).join('') + '</div>' : ui.vide('Aucune réunion prévue.', 'calendrier'), { icone: 'calendrier' }) +
          ui.carte('Réunions passées', passees.length ? '<div class="list">' + passees.map(ligne).join('') + '</div>' : ui.vide('Aucune réunion passée.', 'historique'), { icone: 'historique' }) + '</div>';
      }

      if (onglet === 'comptes-rendus') {
        cache.cr = await LG.api.comptesRendus.liste();
        return html + ui.carte('Comptes rendus de réunion', cache.cr.length ? '<div class="list">' + cache.cr.map(function (c) {
          return '<div class="list-item"><span class="stat-icon tone-primary">' + ic('presse') + '</span><div class="list-main"><div class="list-title">' + esc(c.titre) + '</div><div class="list-sub">' + esc(u.formatDate(c.date, 'long')) + ' · ' + esc(u.tronquer(c.contenu.replace(/\n/g, ' '), 80)) + '</div></div>' +
            '<button type="button" class="btn btn-outline btn-sm" data-action="lire" data-id="' + c.id + '">' + ic('oeil', 'ico-sm') + 'Lire</button></div>';
        }).join('') + '</div>' : ui.vide('Aucun compte rendu publié.', 'presse'), { icone: 'presse' });
      }

      if (onglet === 'documents') {
        cache.docs = await LG.api.documents.liste();
        return html + ui.carte('Règlement, statuts et procès-verbaux', LG.commun.listeDocuments(cache.docs, false), { icone: 'fichier' });
      }

      if (onglet === 'annuaire') {
        cache.annuaire = await LG.api.annuaire();
        var bureau = cache.annuaire.filter(function (m) { return m.poste && m.poste !== 'Membre'; });
        return html + ui.carte('Le bureau', '<div class="grid-3">' + bureau.map(function (m) {
          var wa = String(m.telephone || '').replace(/\D/g, '');
          return '<div class="card card-flat person">' + ui.avatar(m, 'lg') + '<h4>' + esc(u.nomComplet(m)) + '</h4>' + ui.badge(m.poste, 'info') +
            '<div class="row">' + (m.telephone ? '<a class="btn btn-outline btn-icon btn-sm" href="tel:' + esc(wa) + '" aria-label="Appeler ' + esc(u.nomComplet(m)) + '">' + ic('telephone', 'ico-sm') + '</a>' +
            '<a class="btn btn-outline btn-icon btn-sm" href="' + esc(ui.lienWhatsApp('Bonjour ' + m.prenoms + ',', wa)) + '" target="_blank" rel="noopener" aria-label="WhatsApp ' + esc(u.nomComplet(m)) + '">' + ic('message', 'ico-sm') + '</a>' : '') +
            (m.email ? '<a class="btn btn-outline btn-icon btn-sm" href="mailto:' + esc(m.email) + '" aria-label="E-mail ' + esc(u.nomComplet(m)) + '">' + ic('mail', 'ico-sm') + '</a>' : '') + '</div></div>';
        }).join('') + '</div>', { icone: 'mallette' }) +
          ui.carte('Membres actifs (' + cache.annuaire.length + ')', '<div class="search-wrap mb-2">' + ic('recherche') + '<input class="input input-search" type="search" placeholder="Rechercher un nom, une commission…" aria-label="Rechercher un membre" data-input="filtrer"></div>' +
            '<div class="list" id="annuaire">' + cache.annuaire.map(ligneMembre).join('') + '</div><p class="text-small text-muted mt-2" id="annuaire-vide" hidden>Aucun membre ne correspond.</p>', { icone: 'utilisateurs' });
      }

      var annonces = await LG.api.annonces.liste();
      return html + (annonces.length ? '<div class="grid-2">' + annonces.map(function (a) {
        return '<article class="card stack-s"><div class="row-between"><span class="text-xs text-muted">' + esc(u.formatDate(a.date, 'long')) + ' · ' + esc(a.auteur) + '</span>' +
          (a.publique ? ui.badge('Publique', 'neutral') : ui.badge('Réservée aux membres', 'info')) + '</div><h3>' + esc(a.titre) + '</h3><p class="text-muted pre-line">' + esc(a.texte) + '</p></article>';
      }).join('') + '</div>' : ui.carte('', ui.vide('Aucune annonce pour le moment.', 'megaphone')));
    },
    actions: {
      lire: function (b) { var c = cache.cr.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (c) LG.commun.ouvrirLecture(c.titre, 'Réunion du ' + u.formatDate(c.date, 'long'), c.contenu); },
      'telecharger-doc': function (b) { var d = cache.docs.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (d) LG.commun.telechargerDocument(d); }
    },
    saisies: {
      filtrer: function (champ) {
        var q = champ.value.trim().toLowerCase(), visibles = 0;
        u.$$('#annuaire .list-item').forEach(function (l) { var ok = l.dataset.nom.indexOf(q) !== -1; l.hidden = !ok; if (ok) visibles += 1; });
        u.$('#annuaire-vide').hidden = visibles > 0;
      }
    }
  };
})();
