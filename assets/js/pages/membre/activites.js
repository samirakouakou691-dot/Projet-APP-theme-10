/* =====================================================================
   Le Grin · Espace membre · Activités
   Onglets : À venir (s'inscrire, répondre présent/absent, justifier une
   absence), Mes inscriptions, Mes participations passées (pointage).
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.membre = LG.pages.membre || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var R = LG.constantes.REPONSES;
  var cache = [];

  function carte(a) {
    var ins = a.mon_inscription;
    var places = a.places_restantes > 0 ? ui.badge(u.pluriel(a.places_restantes, 'place', 'places') + ' restante' + (a.places_restantes > 1 ? 's' : ''), a.places_restantes <= 5 ? 'warning' : 'neutral') : ui.badge('Complet', 'danger');
    var bloc = '';
    if (ins) {
      bloc = '<div class="divider"></div><div class="stack-s"><span class="field-label">Ma présence</span><div class="segmented" role="group" aria-label="Ma présence">' +
        Object.keys(R).map(function (k) {
          return '<button type="button" class="btn btn-outline btn-sm ' + R[k].classe + '" aria-pressed="' + (ins.reponse === k) + '" data-action="repondre" data-id="' + a.id + '" data-reponse="' + k + '">' + esc(R[k].libelle) + '</button>';
        }).join('') + '</div>' +
        (ins.reponse === 'non' ? '<form class="row" data-form="justifier" data-id="' + a.id + '"><div class="field list-main"><label class="sr-only" for="j-' + a.id + '">Motif de l’absence</label>' +
          '<input class="input" id="j-' + a.id + '" name="justification" maxlength="300" value="' + esc(ins.justification) + '" placeholder="Motif de l’absence (examen, maladie…)"><span class="field-error"></span></div>' +
          '<button type="submit" class="btn btn-primary btn-sm">' + (ins.justification ? 'Mettre à jour' : 'Envoyer le motif') + '</button></form>' +
          (ins.justification ? '<p class="text-small text-success">' + ic('valider', 'ico-sm') + ' Motif transmis au bureau : votre absence sera notée « excusée ».</p>' : '') : '') +
        '</div>';
    }
    return '<article class="card stack-s">' +
      '<div class="row">' + ui.dateBloc(a.date) + '<div class="list-main"><h3>' + esc(a.titre) + '</h3><div class="list-sub">' + esc(u.formatDate(a.date, 'long')) + (a.heure ? ' à ' + esc(u.formatHeure(a.heure)) : '') + '</div></div>' +
        (ins ? ui.badge('Inscrit(e)', 'success', 'valider') : '') + '</div>' +
      '<p class="text-small text-muted">' + esc(a.description) + '</p>' +
      '<div class="row text-small text-muted">' + ic('lieu', 'ico-sm') + esc(a.lieu) + ' · ' + places + (a.cotisation ? ' · ' + ui.badge('Participation ' + u.formatMontant(a.cotisation.montant), 'accent') : '') + '</div>' +
      '<div class="row">' + (ins
        ? '<button type="button" class="btn btn-ghost btn-sm" data-action="desinscrire" data-id="' + a.id + '">' + ic('fermer', 'ico-sm') + 'Me désinscrire</button>'
        : '<button type="button" class="btn btn-primary" data-action="inscrire" data-id="' + a.id + '"' + (a.places_restantes ? '' : ' disabled') + '>' + ic('valider') + 'M’inscrire</button>') +
        '<a class="btn btn-ghost btn-sm" href="' + esc(lienAgenda(a)) + '" target="_blank" rel="noopener">' + ic('calendrier', 'ico-sm') + 'Ajouter à mon agenda</a></div>' +
      bloc + '</article>';
  }

  // Lien Google Agenda prérempli (fonctionne sur Android et ordinateur)
  function lienAgenda(a) {
    var debut = a.date.replace(/-/g, '') + 'T' + (a.heure || '08:00').replace(':', '') + '00';
    var d = u.lireDate(a.date + 'T' + (a.heure || '08:00')); d.setHours(d.getHours() + 2);
    var fin = u.versISO(d).replace(/-/g, '') + 'T' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + '00';
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(a.titre) + '&dates=' + debut + '/' + fin + '&location=' + encodeURIComponent(a.lieu) + '&details=' + encodeURIComponent(a.description || '');
  }

  LG.pages.membre.activites = {
    titre: 'Activités',
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'a-venir';
      var passees = onglet === 'passees';
      cache = await LG.api.activites.liste({ periode: passees ? 'passees' : 'a_venir' });
      var mes = cache.filter(function (a) { return a.mon_inscription; });
      var html = ui.onglets([
        { id: 'a-venir', libelle: 'À venir' }, { id: 'mes', libelle: 'Mes inscriptions', compte: passees ? 0 : mes.length }, { id: 'passees', libelle: 'Mes participations' }
      ], onglet, function (id) { return ctx.lien('activites', { onglet: id }); });

      if (passees) {
        var miennes = cache.filter(function (a) { return a.mon_inscription; });
        var presents = miennes.filter(function (a) { return a.mon_inscription.presence === 'P'; }).length;
        return html + (miennes.length ? '<div class="stats mb-3">' +
            ui.stat({ libelle: 'Participations', valeur: miennes.length, icone: 'calendrier', ton: 'primary' }) +
            ui.stat({ libelle: 'Présences', valeur: presents, icone: 'valideRond', ton: 'success' }) +
            ui.stat({ libelle: 'Assiduité', valeur: (miennes.length ? Math.round(presents / miennes.length * 100) : 0) + ' %', icone: 'trophee', ton: 'accent' }) + '</div>' : '') +
          ui.carte('Mes participations passées', ui.tableau([
            { titre: 'Date', rendu: function (a) { return esc(u.formatDate(a.date)); } },
            { titre: 'Activité', principal: true, rendu: function (a) { return '<b>' + esc(a.titre) + '</b>'; } },
            { titre: 'Ma réponse', rendu: function (a) { var r = a.mon_inscription.reponse; return r ? esc(R[r].court) : '<span class="text-muted">Aucune</span>'; } },
            { titre: 'Pointage', rendu: function (a) { return ui.badgePresence(a.mon_inscription.presence); } }
          ], miennes, 'Vous n’avez encore participé à aucune activité.'), { icone: 'historique', sous: '« Non pointé » : l’appel n’a pas encore été fait par le bureau.' });
      }
      var liste = onglet === 'mes' ? mes : cache;
      return html + (liste.length ? '<div class="grid-2">' + liste.map(carte).join('') + '</div>'
        : ui.carte('', ui.vide(onglet === 'mes' ? 'Vous n’êtes inscrit(e) à aucune activité à venir.' : 'Aucune activité programmée pour le moment.', 'calendrier')));
    },
    actions: {
      inscrire: async function (b, ctx) {
        var a = await LG.api.activites.inscrire(b.dataset.id);
        ui.toast('Inscription confirmée : ' + a.titre + '.');
        if (a.cotisation) ui.toast('Une participation de ' + u.formatMontant(a.cotisation.montant) + ' est à régler dans Cotisations.', 'info');
        ctx.rafraichir();
      },
      desinscrire: async function (b, ctx) {
        var a = cache.filter(function (x) { return String(x.id) === b.dataset.id; })[0];
        if (!(await ui.confirmer({ titre: 'Se désinscrire', message: 'Vous désinscrire de « ' + (a ? a.titre : '') + ' » ? Votre place sera libérée.', bouton: 'Me désinscrire', danger: true }))) return;
        await LG.api.activites.desinscrire(b.dataset.id);
        ui.toast('Désinscription enregistrée.');
        ctx.rafraichir();
      },
      repondre: async function (b, ctx) {
        await LG.api.activites.repondre(b.dataset.id, { reponse: b.dataset.reponse });
        if (b.dataset.reponse === 'non') ui.toast('Indiquez le motif de votre absence ci-dessous.', 'info'); else ui.toast('Réponse enregistrée.');
        ctx.rafraichir();
      }
    },
    formulaires: {
      justifier: async function (d, form, ctx) {
        if (!d.justification) { u.afficherErreurs(form, { justification: 'Écrivez le motif.' }); return; }
        await LG.api.activites.repondre(form.dataset.id, { reponse: 'non', justification: d.justification });
        ui.toast('Motif transmis au bureau.');
        ctx.rafraichir();
      }
    }
  };
})();
