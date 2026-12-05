/* =====================================================================
   Le Grin · Espace membre · Accueil (tableau de bord du membre)
   Affiche : salutation, alertes (retards, sondage), chiffres clés,
   prochaines activités, état des cotisations, annonces, notifications.
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.membre = LG.pages.membre || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };

  LG.pages.membre.accueil = {
    titre: 'Accueil',
    rendu: async function () {
      var moi = LG.session.utilisateur();
      var r = await Promise.all([LG.api.moi.cotisations(), LG.api.activites.liste({ periode: 'a_venir' }), LG.api.notifications.liste(), LG.api.annonces.liste(), LG.api.sondages.liste()]);
      var cots = r[0], acts = r[1], notifs = r[2], annonces = r[3], sondages = r[4];
      var reste = cots.reduce(function (t, c) { return t + c.reste; }, 0);
      var retards = cots.filter(function (c) { return c.etat === 'en_retard'; });
      var mesActs = acts.filter(function (a) { return a.mon_inscription; });
      var nonLues = notifs.filter(function (n) { return !n.lue; });
      var sondageOuvert = sondages.filter(function (s) { return !s.ferme && !s.mon_vote; })[0];
      var prochaine = mesActs[0];

      // Alertes en haut de page
      var alertes = retards.map(function (c) {
        return ui.alerte('Cotisation en retard : ' + c.libelle + ', reste ' + u.formatMontant(c.reste) + ' (date limite ' + u.formatDate(c.echeance) + ').', 'danger',
          '<a class="btn btn-danger btn-sm" href="#/cotisations?payer=' + c.id + '">' + ic('mobile', 'ico-sm') + 'Payer maintenant</a>');
      }).join('');
      if (sondageOuvert) alertes += ui.alerte('Sondage en cours : ' + sondageOuvert.question, 'info', '<a class="btn btn-primary btn-sm" href="#/communication?onglet=sondages">Voter</a>', 'sondage');
      mesActs.filter(function (a) { return !a.mon_inscription.reponse; }).slice(0, 1).forEach(function (a) {
        alertes += ui.alerte('Confirmez votre présence à « ' + a.titre + ' » (' + u.formatDate(a.date, 'moyen') + ').', 'warning', '<a class="btn btn-outline btn-sm" href="#/activites">Répondre</a>');
      });

      var listeActs = mesActs.length ? '<div class="list">' + mesActs.slice(0, 3).map(function (a) {
        var rep = a.mon_inscription.reponse ? LG.constantes.REPONSES[a.mon_inscription.reponse].court : 'Réponse attendue';
        return '<div class="list-item">' + ui.dateBloc(a.date) + '<div class="list-main"><div class="list-title">' + esc(a.titre) + '</div><div class="list-sub">' + esc(a.lieu) + (a.heure ? ' · ' + esc(u.formatHeure(a.heure)) : '') + '</div></div>' +
          ui.badge(rep, a.mon_inscription.reponse === 'oui' ? 'success' : a.mon_inscription.reponse === 'non' ? 'danger' : 'warning') + '</div>';
      }).join('') + '</div>' : ui.vide('Vous n’êtes inscrit(e) à aucune activité à venir.', 'calendrier', '<a class="btn btn-outline btn-sm" href="#/activites">Voir le programme</a>');

      var listeCots = cots.length ? ui.barList(cots.map(function (c) {
        return { libelle: c.libelle, valeur: c.paye, total: c.montant, ton: c.etat === 'paye' ? 'success' : c.etat === 'en_retard' ? 'danger' : 'accent', texte: c.etat === 'paye' ? 'Payée' : 'Reste ' + u.formatMontant(c.reste) };
      })) : ui.vide('Aucune cotisation pour le moment.', 'portefeuille');

      return LG.commun.bandeauDemo() +
        '<section class="hero-card"><div class="row">' + ui.avatar(moi, 'lg') + '<div><h2>Bonjour, ' + esc(moi.prenoms || moi.nom) + ' 👋</h2>' +
          '<p class="mt-1">Membre depuis le ' + esc(u.formatDate(moi.date_adhesion)) + ' · N° ' + esc(moi.numero || '') + ' · ' + esc(moi.poste || 'Membre') + '</p></div></div>' +
          '<a class="btn btn-light" href="#/profil?onglet=carte">' + ic('carte') + 'Ma carte de membre</a></section>' +
        alertes +
        '<div class="stats">' +
          ui.stat({ libelle: 'Mon statut', valeur: LG.constantes.STATUTS[moi.statut].libelle, icone: 'valideRond', ton: 'success', texte: true, sous: 'Année ' + ((LG.parametres || {}).annee || '') }) +
          ui.stat({ libelle: 'Reste à payer', valeur: u.formatMontant(reste), icone: 'portefeuille', ton: reste ? (retards.length ? 'danger' : 'accent') : 'success', texte: true, sous: reste ? u.pluriel(cots.filter(function (c) { return c.reste; }).length, 'cotisation') + ' à régler' : 'Tout est réglé, merci !' }) +
          ui.stat({ libelle: 'Ma prochaine activité', valeur: prochaine ? prochaine.titre : 'Aucune', icone: 'calendrier', ton: 'primary', texte: true, sous: prochaine ? u.formatDate(prochaine.date, 'moyen') : '' }) +
          ui.stat({ libelle: 'Notifications non lues', valeur: nonLues.length, icone: 'cloche', ton: nonLues.length ? 'warning' : 'neutral' }) +
        '</div>' +
        '<div class="grid-2">' +
          ui.carte('Mes prochaines activités', listeActs, { icone: 'calendrier', actions: '<a class="btn btn-ghost btn-sm" href="#/activites">Tout voir</a>' }) +
          ui.carte('Mes cotisations', listeCots, { icone: 'portefeuille', actions: '<a class="btn btn-ghost btn-sm" href="#/cotisations">Détails</a>' }) +
          ui.carte('Dernières annonces', annonces.length ? '<div class="list">' + annonces.slice(0, 3).map(function (a) {
            return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(a.titre) + '</div><div class="list-sub">' + esc(u.ilYa(a.date)) + ' · ' + esc(u.tronquer(a.texte, 90)) + '</div></div></div>';
          }).join('') + '</div>' : ui.vide('Aucune annonce.', 'megaphone'), { icone: 'megaphone', actions: '<a class="btn btn-ghost btn-sm" href="#/informations">Tout voir</a>' }) +
          ui.carte('Notifications récentes', notifs.length ? '<div class="list">' + notifs.slice(0, 4).map(function (n) {
            return '<div class="list-item"><div class="list-main"><div class="list-title">' + (n.lue ? '' : '<span class="count" aria-label="non lue"> </span> ') + esc(n.titre) + '</div><div class="list-sub">' + esc(u.ilYa(n.date)) + ' · ' + esc(n.texte) + '</div></div></div>';
          }).join('') + '</div>' : ui.vide('Aucune notification.', 'cloche'), { icone: 'cloche', actions: '<a class="btn btn-ghost btn-sm" href="#/communication">Tout voir</a>' }) +
        '</div>';
    }
  };
})();
