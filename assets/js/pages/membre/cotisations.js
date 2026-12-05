/* =====================================================================
   Le Grin · Espace membre · Cotisations
   - Résumé : total dû, déjà payé, reste à payer
   - Chaque cotisation : montant, échéance, état, bouton « Payer »
   - Paiement Mobile Money (Orange Money, MTN MoMo, Moov Money, Wave)
     avec paiement partiel possible, puis reçu immédiat
   - Historique des paiements et reçus imprimables
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.membre = LG.pages.membre || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var cache = { cots: [], paiements: [] };

  // Fenêtre de paiement Mobile Money
  function ouvrirPaiement(c, ctx) {
    // Vraie base : le paiement en ligne n'est pas encore branché, le trésorier enregistre les paiements
    if (!u.modeDemo()) {
      ui.modal({ titre: 'Payer : ' + c.libelle, taille: 's',
        contenu: '<div class="receipt-row"><span>Reste à payer</span><b>' + esc(u.formatMontant(c.reste)) + '</b></div><div class="mt-2"></div>' +
          ui.alerte('Le paiement en ligne n’est pas encore activé. Payez auprès du trésorier (espèces ou Mobile Money) : il enregistrera votre paiement et votre reçu apparaîtra ici.', 'info'),
        pied: '<button type="button" class="btn btn-primary" data-modal-close>Compris</button>' });
      return;
    }
    var moi = LG.session.utilisateur();
    var operateurs = LG.constantes.OPERATEURS_MOBILE.map(function (o, i) {
      return '<label class="choice"><input type="radio" name="operateur" value="' + esc(o) + '"' + (i === 0 ? ' checked' : '') + '><span>' + ic('mobile') + esc(o) + '</span></label>';
    }).join('');
    ui.modal({
      titre: 'Payer : ' + c.libelle,
      contenu: '<form class="form" novalidate>' +
        '<div class="receipt-row"><span>Reste à payer</span><b>' + esc(u.formatMontant(c.reste)) + '</b></div>' +
        '<div class="field"><span class="field-label">Opérateur</span><div class="choice-grid">' + operateurs + '</div><span class="field-error"></span></div>' +
        '<div class="form-grid">' +
          ui.champ({ nom: 'telephone', type: 'tel', label: 'Numéro Mobile Money', valeur: moi.telephone, requis: true, attrs: 'inputmode="tel"' }) +
          ui.champ({ nom: 'montant', type: 'number', label: 'Montant (' + ((LG.parametres || {}).devise || 'FCFA') + ')', valeur: c.reste, requis: true, attrs: 'min="100" max="' + c.reste + '" step="50" inputmode="numeric"', aide: 'Vous pouvez payer en plusieurs fois.' }) +
        '</div>' +
        (u.modeDemo() ? ui.alerte('Démonstration : le paiement est simulé, aucun argent n’est débité.', 'info') : ui.alerte('Vous allez recevoir une demande de confirmation sur votre téléphone.', 'info')) +
      '</form>',
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-accent" data-submit>' + ic('valider') + 'Confirmer le paiement</button>',
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!u.telephoneValide(d.telephone)) erreurs.telephone = 'Numéro invalide.';
        if (!(d.montant > 0)) erreurs.montant = 'Montant invalide.';
        else if (d.montant > c.reste) erreurs.montant = 'Maximum : ' + u.formatMontant(c.reste) + '.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        var r = await LG.api.moi.payer({ cotisation_id: c.id, montant: d.montant, operateur: d.operateur, telephone: d.telephone });
        if (r.url_paiement) { location.href = r.url_paiement; return; }          // vrai agrégateur de paiement : page de l'opérateur
        ui.toast('Paiement réussi. Merci !');
        LG.shell.rafraichirCompteurs();
        setTimeout(function () { LG.commun.ouvrirRecu(r.paiement); }, 150);
        ctx.naviguer('cotisations');
      }
    });
  }

  LG.pages.membre.cotisations = {
    titre: 'Cotisations',
    rendu: async function () {
      var r = await Promise.all([LG.api.moi.cotisations(), LG.api.moi.paiements()]);
      cache.cots = r[0]; cache.paiements = r[1];
      var total = cache.cots.reduce(function (t, c) { return t + c.montant; }, 0);
      var payeTotal = cache.cots.reduce(function (t, c) { return t + c.paye; }, 0);
      var reste = total - payeTotal;

      var cartes = cache.cots.length ? '<div class="grid-2">' + cache.cots.map(function (c) {
        var pct = c.montant ? c.paye / c.montant * 100 : 0;
        return '<article class="card stack-s' + (c.etat === 'en_retard' ? ' card-highlight' : '') + '">' +
          '<div class="row-between"><h3>' + esc(c.libelle) + '</h3>' + ui.badgeEtat(c.etat) + '</div>' +
          (c.activite ? '<p class="text-small text-muted">Liée à l’activité : ' + esc(c.activite.titre) + '</p>' : '<p class="text-small text-muted">' + esc(c.periode || '') + '</p>') +
          '<div class="big-number">' + esc(u.formatMontant(c.montant)) + '</div>' +
          ui.progression(pct, c.etat === 'paye' ? 'success' : c.etat === 'en_retard' ? 'danger' : 'accent', 'Part payée') +
          '<div class="row-between text-small"><span>Payé : <b>' + esc(u.formatMontant(c.paye)) + '</b></span><span>Reste : <b>' + esc(u.formatMontant(c.reste)) + '</b></span></div>' +
          '<div class="row-between text-small text-muted"><span>' + ic('horloge', 'ico-sm') + ' Date limite : ' + esc(u.formatDate(c.echeance)) + '</span>' +
            (c.reste ? '<span class="' + (c.etat === 'en_retard' ? 'text-danger fw-600' : '') + '">' + esc(LG.commun.texteEcheance(c.echeance)) + '</span>' : '') + '</div>' +
          (c.reste ? '<button type="button" class="btn ' + (c.etat === 'en_retard' ? 'btn-danger' : 'btn-accent') + ' btn-block" data-action="payer" data-id="' + c.id + '">' + ic('mobile') + (u.modeDemo() ? 'Payer par Mobile Money' : 'Comment payer ?') + '</button>' : '') +
        '</article>';
      }).join('') + '</div>' : ui.carte('', ui.vide('Aucune cotisation ne vous concerne pour le moment.', 'portefeuille'));

      var historique = ui.tableau([
        { titre: 'Date', rendu: function (p) { return esc(u.formatDate(p.date)); } },
        { titre: 'Objet', principal: true, rendu: function (p) { return '<b>' + esc(p.cotisation_libelle) + '</b>'; } },
        { titre: 'Mode', rendu: function (p) { return esc(p.mode); } },
        { titre: 'Montant', classe: 'num', rendu: function (p) { return '<b>' + esc(u.formatMontant(p.montant)) + '</b>'; } },
        { titre: 'Reçu', actions: true, rendu: function (p) { return '<button type="button" class="btn btn-outline btn-sm" data-action="recu" data-id="' + p.id + '">' + ic('recu', 'ico-sm') + esc(p.numero_recu) + '</button>'; } }
      ], cache.paiements, 'Aucun paiement pour le moment.');

      return '<div class="stats">' +
          ui.stat({ libelle: 'Total de l’année', valeur: u.formatMontant(total), icone: 'portefeuille', ton: 'primary', texte: true }) +
          ui.stat({ libelle: 'Déjà payé', valeur: u.formatMontant(payeTotal), icone: 'valideRond', ton: 'success', texte: true }) +
          ui.stat({ libelle: 'Reste à payer', valeur: u.formatMontant(reste), icone: 'piece', ton: reste ? 'accent' : 'success', texte: true, sous: reste ? '' : 'Vous êtes à jour, merci !' }) +
        '</div>' + cartes +
        ui.carte('Historique de mes paiements', historique, { icone: 'historique', sous: 'Touchez un reçu pour l’afficher, l’imprimer ou l’enregistrer en PDF.' });
    },
    // Ouvre directement la fenêtre de paiement si l'adresse contient ?payer=ID (bouton de l'accueil)
    apres: function (racine, ctx) {
      if (!ctx.params.payer) return;
      var c = cache.cots.filter(function (x) { return String(x.id) === ctx.params.payer && x.reste > 0; })[0];
      history.replaceState(null, '', ctx.lien('cotisations'));
      if (c) ouvrirPaiement(c, ctx);
    },
    actions: {
      payer: function (b, ctx) { var c = cache.cots.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (c) ouvrirPaiement(c, ctx); },
      recu: function (b) { var p = cache.paiements.filter(function (x) { return String(x.id) === b.dataset.id; })[0]; if (p) LG.commun.ouvrirRecu(p); }
    }
  };
})();
