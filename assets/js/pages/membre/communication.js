/* =====================================================================
   Le Grin · Espace membre · Communication
   Onglets : Notifications (lues / non lues), Messages au bureau (avec
   les réponses), Sondages (voter, voir les résultats).
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.membre = LG.pages.membre || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var cache = { notifs: [] };

  function resultatsSondage(s) {
    return '<div class="stack-s">' + s.options.map(function (o) {
      var pct = s.total ? Math.round(o.votes / s.total * 100) : 0;
      var mien = s.mon_vote === o.id;
      return '<div class="stack-s"><div class="row-between text-small"><span>' + esc(o.libelle) + (mien ? ' ' + ui.badge('Votre choix', 'accent') : '') + '</span><b>' + pct + ' % · ' + u.pluriel(o.votes, 'vote') + '</b></div>' +
        ui.progression(pct, mien ? 'accent' : '', o.libelle) + '</div>';
    }).join('') + '<p class="text-xs text-muted">' + u.pluriel(s.total, 'participant') + (s.date_fin ? ' · ' + (s.ferme ? 'terminé le ' : 'jusqu’au ') + esc(u.formatDate(s.date_fin)) : '') + '</p></div>';
  }

  LG.pages.membre.communication = {
    titre: 'Communication',
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'notifications';
      cache.notifs = await LG.api.notifications.liste();
      var nonLues = cache.notifs.filter(function (n) { return !n.lue; }).length;
      var html = ui.onglets([{ id: 'notifications', libelle: 'Notifications', compte: nonLues }, { id: 'messages', libelle: 'Écrire au bureau' }, { id: 'sondages', libelle: 'Sondages' }],
        onglet, function (id) { return ctx.lien('communication', { onglet: id }); });

      if (onglet === 'messages') {
        var mes = await LG.api.moi.messages();
        return html + '<div class="grid-2">' +
          ui.carte('Nouveau message', '<form class="form" data-form="message" novalidate>' +
            ui.champ({ nom: 'sujet', label: 'Sujet', requis: true, placeholder: 'Ex. Proposition d’activité' }) +
            ui.champ({ nom: 'texte', type: 'textarea', label: 'Message ou suggestion', requis: true, lignes: 5 }) +
            '<button type="submit" class="btn btn-primary">' + ic('envoyer') + 'Envoyer au bureau</button></form>', { icone: 'message', sous: 'Le bureau vous répond ici et vous recevez une notification.' }) +
          ui.carte('Mes messages', mes.length ? '<div class="list">' + mes.map(function (m) {
            return '<div class="list-item"><div class="list-main stack-s"><div class="row-between"><span class="list-title">' + esc(m.sujet) + '</span>' + (m.reponse ? ui.badge('Répondu', 'success') : ui.badge('En attente', 'warning')) + '</div>' +
              '<p class="text-small">' + esc(m.texte) + '</p><span class="text-xs text-muted">Envoyé ' + esc(u.ilYa(m.date)) + '</span>' +
              (m.reponse ? '<div class="alert alert-success text-small">' + ic('message') + '<span class="alert-text"><b>' + esc(m.repondu_par) + ' :</b> ' + esc(m.reponse) + '</span></div>' : '') + '</div></div>';
          }).join('') + '</div>' : ui.vide('Vous n’avez encore envoyé aucun message.', 'message'), { icone: 'historique' }) + '</div>';
      }

      if (onglet === 'sondages') {
        var sondages = await LG.api.sondages.liste();
        return html + (sondages.length ? '<div class="grid-2">' + sondages.map(function (s) {
          var peutVoter = !s.ferme && !s.mon_vote;
          var corps = peutVoter
            ? '<form class="form" data-form="voter" data-id="' + s.id + '"><fieldset class="stack-s"><legend class="sr-only">' + esc(s.question) + '</legend>' + s.options.map(function (o) {
                return '<label class="check"><input type="radio" name="option_id" value="' + o.id + '" required><span>' + esc(o.libelle) + '</span></label>';
              }).join('') + '</fieldset><button type="submit" class="btn btn-primary">' + ic('valider') + 'Voter</button>' +
              (s.date_fin ? '<p class="text-xs text-muted">Vote ouvert jusqu’au ' + esc(u.formatDate(s.date_fin, 'long')) + '.</p>' : '') + '</form>'
            : resultatsSondage(s);
          return ui.carte(s.question, corps, { icone: 'sondage', actions: s.ferme ? ui.badge('Terminé', 'neutral') : (s.mon_vote ? ui.badge('A voté', 'success') : ui.badge('En cours', 'accent')) });
        }).join('') + '</div>' : ui.carte('', ui.vide('Aucun sondage pour le moment.', 'sondage')));
      }

      return html + ui.carte('Mes notifications', cache.notifs.length ? '<div class="list">' + cache.notifs.map(function (n) {
        return '<div class="list-item"><span class="stat-icon ' + (n.lue ? 'tone-neutral' : 'tone-accent') + '">' + ic('cloche') + '</span><div class="list-main"><div class="list-title">' + esc(n.titre) + (n.lue ? '' : ' ' + ui.badge('Nouveau', 'accent')) + '</div>' +
          '<div class="list-sub">' + esc(n.texte) + '</div><div class="text-xs text-muted">' + esc(u.ilYa(n.date)) + '</div></div>' +
          '<div class="list-actions">' + (n.lien ? '<button type="button" class="btn btn-outline btn-sm" data-action="ouvrir" data-id="' + n.id + '">Voir</button>' : '') +
          (n.lue ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-action="lue" data-id="' + n.id + '">Marquer comme lue</button>') + '</div></div>';
      }).join('') + '</div>' : ui.vide('Aucune notification.', 'cloche'), { icone: 'cloche', actions: nonLues ? '<button type="button" class="btn btn-outline btn-sm" data-action="tout-lu">' + ic('valider', 'ico-sm') + 'Tout marquer comme lu</button>' : '' });
    },
    actions: {
      lue: async function (b, ctx) { await LG.api.notifications.lue(b.dataset.id); LG.shell.rafraichirCompteurs(); ctx.rafraichir(); },
      'tout-lu': async function (b, ctx) { await LG.api.notifications.toutLu(); LG.shell.rafraichirCompteurs(); ui.toast('Toutes les notifications sont marquées comme lues.'); ctx.rafraichir(); },
      ouvrir: async function (b) {
        var n = cache.notifs.filter(function (x) { return String(x.id) === b.dataset.id; })[0];
        if (!n) return;
        if (!n.lue) await LG.api.notifications.lue(n.id);
        location.hash = n.lien;
      }
    },
    formulaires: {
      message: async function (d, form, ctx) {
        var erreurs = {};
        if (!d.sujet) erreurs.sujet = 'Indiquez un sujet.';
        if ((d.texte || '').length < 5) erreurs.texte = 'Votre message est trop court.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        await LG.api.messages.envoyer(d);
        ui.toast('Message envoyé au bureau.');
        ctx.rafraichir();
      },
      voter: async function (d, form, ctx) {
        if (!d.option_id) { ui.toast('Choisissez une réponse avant de voter.', 'warning'); return; }
        await LG.api.sondages.voter(form.dataset.id, { option_id: Number(d.option_id) });
        ui.toast('Merci, votre vote est enregistré.');
        ctx.rafraichir();
      }
    }
  };
})();
