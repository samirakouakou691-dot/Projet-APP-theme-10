/* =====================================================================
   Le Grin · Administration · Tableau de bord
   Vue d'ensemble adaptée aux droits de la personne connectée :
   alertes à traiter, chiffres clés, recettes/dépenses sur 6 mois,
   présences, prochaines activités, derniers paiements, journal.
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.admin = LG.pages.admin || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var a = function (p) { return LG.session.a(p); };

  LG.pages.admin['tableau-de-bord'] = {
    titre: 'Tableau de bord',
    rendu: async function () {
      var moi = LG.session.utilisateur();
      var d = await LG.api.admin.tableauDeBord();
      var p = LG.parametres || {};

      // Alertes : ce qui attend une action
      var alertes = '';
      if (a('membres') && d.membres.attente) alertes += ui.alerte(u.pluriel(d.membres.attente, 'demande d’adhésion en attente', 'demandes d’adhésion en attente') + '.', 'warning', '<a class="btn btn-outline btn-sm" href="#/membres?onglet=demandes">Traiter</a>', 'utilisateurValide');
      if (a('finances') && d.impayes.en_retard) alertes += ui.alerte(u.pluriel(d.impayes.en_retard, 'cotisation en retard', 'cotisations en retard') + ' · ' + u.formatMontant(d.impayes.montant) + ' restent à encaisser.', 'danger', '<a class="btn btn-danger btn-sm" href="#/finances?onglet=impayes">Relancer</a>');
      if (a('communication') && d.messages_non_repondus) alertes += ui.alerte(u.pluriel(d.messages_non_repondus, 'message sans réponse', 'messages sans réponse') + '.', 'info', '<a class="btn btn-primary btn-sm" href="#/communication">Répondre</a>', 'message');

      var totalPres = d.presences.P + d.presences.A + d.presences.E;
      var tauxPres = totalPres ? Math.round(d.presences.P / totalPres * 100) : 0;
      var raccourcis = [
        a('finances') ? '<a class="btn btn-accent" href="#/finances?onglet=paiements&nouveau=1">' + ic('plus') + 'Enregistrer un paiement</a>' : '',
        a('activites') ? '<a class="btn btn-light" href="#/activites?nouveau=1">' + ic('calendrier') + 'Créer une activité</a>' : '',
        a('communication') ? '<a class="btn btn-light" href="#/communication?onglet=envoyer">' + ic('envoyer') + 'Envoyer un message</a>' : ''
      ].join('');

      var stats = [
        ui.stat({ libelle: 'Membres actifs', valeur: d.membres.actifs, icone: 'utilisateurs', ton: 'primary', sous: d.membres.attente ? d.membres.attente + ' en attente' : 'Aucune demande en attente' })
      ];
      if (a('finances')) {
        stats.push(ui.stat({ libelle: 'Cotisations encaissées', valeur: d.finances.taux + ' %', icone: 'portefeuille', ton: d.finances.taux >= 75 ? 'success' : 'accent', sous: u.formatMontant(d.finances.encaisse) + ' sur ' + u.formatMontant(d.finances.attendu) }));
        stats.push(ui.stat({ libelle: 'Solde de la caisse', valeur: u.formatMontant(d.finances.solde), icone: 'piece', ton: d.finances.solde >= 0 ? 'success' : 'danger', texte: true }));
      }
      stats.push(ui.stat({ libelle: 'Activités à venir', valeur: d.activites_a_venir.length, icone: 'calendrier', ton: 'accent' }));
      stats.push(ui.stat({ libelle: 'Taux de présence', valeur: tauxPres + ' %', icone: 'valideRond', ton: 'success', sous: totalPres ? 'Sur ' + u.pluriel(totalPres, 'pointage') : 'Aucun appel fait' }));

      var cartes = [];
      if (a('finances')) {
        cartes.push(ui.carte('Recettes et dépenses', ui.graphBarres({
          titre: 'Recettes et dépenses des 6 derniers mois',
          categories: d.par_mois.map(function (m) { return u.libelleMois(m.mois).split(' ')[0]; }),
          series: [{ nom: 'Recettes', valeurs: d.par_mois.map(function (m) { return m.recettes; }) }, { nom: 'Dépenses', valeurs: d.par_mois.map(function (m) { return m.depenses; }) }]
        }), { icone: 'graphique', sous: '6 derniers mois · cotisations comprises', actions: '<a class="btn btn-ghost btn-sm" href="#/finances?onglet=bilan">Bilan</a>' }));
      }
      cartes.push(ui.carte('Présences aux activités', totalPres ? ui.barList([
        { libelle: 'Présents', valeur: d.presences.P, total: totalPres, ton: 'success', texte: d.presences.P + ' · ' + Math.round(d.presences.P / totalPres * 100) + ' %' },
        { libelle: 'Excusés', valeur: d.presences.E, total: totalPres, ton: 'accent', texte: d.presences.E + ' · ' + Math.round(d.presences.E / totalPres * 100) + ' %' },
        { libelle: 'Absents', valeur: d.presences.A, total: totalPres, ton: 'danger', texte: d.presences.A + ' · ' + Math.round(d.presences.A / totalPres * 100) + ' %' }
      ]) + '<p class="text-xs text-muted mt-2">Calculé sur toutes les activités où l’appel a été fait.</p>' : ui.vide('Aucun appel enregistré.', 'valideRond'), { icone: 'valideRond' }));
      cartes.push(ui.carte('Prochaines activités', d.activites_a_venir.length ? '<div class="list">' + d.activites_a_venir.map(function (x) {
        return '<div class="list-item">' + ui.dateBloc(x.date) + '<div class="list-main"><div class="list-title">' + esc(x.titre) + '</div><div class="list-sub">' + esc(x.lieu) + '</div></div>' +
          '<span class="text-small fw-600">' + x.nb_inscrits + '/' + x.places + '</span></div>';
      }).join('') + '</div>' : ui.vide('Aucune activité prévue.', 'calendrier'), { icone: 'calendrier', actions: a('activites') ? '<a class="btn btn-ghost btn-sm" href="#/activites">Gérer</a>' : '' }));
      if (a('finances')) {
        cartes.push(ui.carte('Derniers paiements', d.derniers_paiements.length ? '<div class="list">' + d.derniers_paiements.map(function (pmt) {
          return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(pmt.membre_nom) + '</div><div class="list-sub">' + esc(pmt.cotisation_libelle) + ' · ' + esc(pmt.mode) + ' · ' + esc(u.formatDate(pmt.date)) + '</div></div><b class="nowrap">' + esc(u.formatMontant(pmt.montant)) + '</b></div>';
        }).join('') + '</div>' : ui.vide('Aucun paiement.', 'portefeuille'), { icone: 'recu', actions: '<a class="btn btn-ghost btn-sm" href="#/finances?onglet=paiements">Tout voir</a>' }));
      }
      if (a('administration')) {
        cartes.push(ui.carte('Activité récente', '<div class="list">' + d.journal.map(function (j) {
          return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(j.action) + '</div><div class="list-sub">' + esc(j.auteur) + ' · ' + esc(u.ilYa(j.date)) + '</div></div></div>';
        }).join('') + '</div>', { icone: 'historique', actions: '<a class="btn btn-ghost btn-sm" href="#/administration?onglet=journal">Journal</a>' }));
      }

      return LG.commun.bandeauDemo() +
        '<section class="hero-card"><div><h2>Bonjour, ' + esc(moi.prenoms || moi.nom) + '</h2><p class="mt-1">Vue d’ensemble ' + esc(u.prepNom('de', p.nom || 'l’association').join('')) + ' · année ' + esc(p.annee || '') + '</p></div>' +
        (raccourcis ? '<div class="row">' + raccourcis + '</div>' : '') + '</section>' +
        alertes + '<div class="stats">' + stats.join('') + '</div><div class="grid-2">' + cartes.join('') + '</div>';
    }
  };
})();
