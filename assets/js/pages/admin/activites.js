/* =====================================================================
   ClubHub · Administration · Activités
   Onglets : À venir, Passées, Annulées.
   - Créer / modifier une activité (avec participation payante possible)
   - Inscrits et appel : le bureau voit la réponse et le motif d'absence
     de chaque membre ; un motif transmis propose « Excusé(e) »
   - Annuler (les inscrits sont prévenus) ou supprimer
   - Liste des inscrits : export Excel et impression (feuille d'émargement)
   ===================================================================== */
window.CH = window.CH || {};
CH.pages = CH.pages || {};
CH.pages.admin = CH.pages.admin || {};

(function () {
  'use strict';
  var u = CH.u, ui = CH.ui, esc = CH.u.esc, ic = function (n, c) { return CH.icone(n, c); };
  var C = CH.constantes;
  var cache = [];
  function trouver(id) { return cache.filter(function (x) { return String(x.id) === String(id); })[0]; }

  /* ---------- Créer / modifier ---------- */
  function ouvrirFormulaire(ctx, a) {
    var modif = !!(a && a.id);
    a = a || { places: 40, publique: true };
    ui.modal({
      titre: modif ? 'Modifier l’activité' : 'Nouvelle activité', taille: 'l',
      contenu: '<form class="form" novalidate><div class="form-grid">' +
        ui.champ({ nom: 'titre', label: 'Titre', valeur: a.titre, requis: true, plein: true, placeholder: 'Ex. Tournoi de basket' }) +
        ui.champ({ nom: 'date', type: 'date', label: 'Date', valeur: a.date, requis: true, attrs: modif ? '' : 'min="' + u.aujourdhui() + '"' }) +
        ui.champ({ nom: 'heure', type: 'time', label: 'Heure', valeur: a.heure }) +
        ui.champ({ nom: 'lieu', label: 'Lieu', valeur: a.lieu, requis: true, placeholder: 'Ex. Gymnase' }) +
        ui.champ({ nom: 'places', type: 'number', label: 'Nombre de places', valeur: a.places, requis: true, attrs: 'min="' + (modif ? Math.max(1, a.nb_inscrits) : 1) + '" inputmode="numeric"' }) +
        (modif ? '' : ui.champ({ nom: 'montant_participation', type: 'number', label: 'Participation par inscrit (facultatif)', attrs: 'min="0" step="50" inputmode="numeric"', aide: 'Crée une cotisation réservée aux inscrits.' })) +
        ui.champ({ nom: 'description', type: 'textarea', label: 'Description', valeur: a.description, plein: true, lignes: 3 }) +
      '</div>' + ui.caseACocher('publique', 'Afficher sur le site public', a.publique !== false) +
      (modif ? '' : ui.caseACocher('notifier', 'Prévenir tous les membres (notification)', true)) + '</form>',
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>' + (modif ? 'Enregistrer' : ic('plus') + 'Créer l’activité') + '</button>',
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!d.titre) erreurs.titre = 'Le titre est obligatoire.';
        if (!d.date) erreurs.date = 'La date est obligatoire.';
        else if (!modif && u.estPassee(d.date)) erreurs.date = 'La date doit être aujourd’hui ou plus tard.';
        if (!d.lieu) erreurs.lieu = 'Le lieu est obligatoire.';
        if (!(d.places > 0)) erreurs.places = 'Nombre de places invalide.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        if (modif) await CH.api.activites.modifier(a.id, d); else await CH.api.activites.creer(d);
        ui.toast(modif ? 'Activité modifiée' + (a.nb_inscrits ? ' : les inscrits sont prévenus en cas de changement de date ou de lieu.' : '.') : 'Activité créée.');
        ctx.naviguer('activites', { onglet: 'a-venir' });
      }
    });
  }

  /* ---------- Inscrits et appel ---------- */
  async function ouvrirAppel(ctx, a) {
    var inscrits = await CH.api.activites.inscrits(a.id);
    var appelPossible = u.joursAvant(a.date) <= 0 && a.statut !== 'annulee';
    var lignes = inscrits.map(function (i) {
      var suggestion = i.presence || (i.reponse === 'non' && i.justification ? 'E' : '');
      var rep = i.reponse ? C.REPONSES[i.reponse].court : 'Pas de réponse';
      var choix = appelPossible ? '<div class="segmented" role="radiogroup" aria-label="Présence de ' + esc(u.nomComplet(i)) + '">' + ['P', 'A', 'E'].map(function (k) {
        return '<label class="choice"><input type="radio" name="p-' + i.membre_id + '" value="' + k + '"' + (suggestion === k ? ' checked' : '') + '><span>' + esc(C.PRESENCES[k].libelle) + '</span></label>';
      }).join('') + '</div>' : ui.badgePresence(i.presence);
      return '<div class="list-item">' + ui.avatar(i, 'sm') + '<div class="list-main"><div class="list-title">' + esc(u.nomComplet(i)) + '</div>' +
        '<div class="list-sub">Réponse : ' + esc(rep) + (i.justification ? ' · <span class="text-warning fw-600">Motif : ' + esc(i.justification) + '</span>' : '') + '</div></div>' + choix + '</div>';
    }).join('');
    ui.modal({
      titre: 'Inscrits : ' + a.titre, taille: 'l',
      contenu: '<div data-zone="emargement" class="stack"><p class="text-small text-muted">' + esc(u.formatDate(a.date, 'long')) + ' · ' + esc(a.lieu) + ' · ' + u.pluriel(inscrits.length, 'inscrit') + ' sur ' + a.places + ' places</p>' +
        (appelPossible ? '' : ui.alerte(a.statut === 'annulee' ? 'Activité annulée.' : 'L’appel sera possible le jour de l’activité. Vous voyez déjà les réponses et les motifs d’absence.', 'info')) +
        (inscrits.length ? '<form class="list" novalidate>' + lignes + '</form>' : ui.vide('Aucun inscrit pour le moment.', 'utilisateurs')) + '</div>',
      pied: '<button type="button" class="btn btn-ghost mr-auto" data-modal-action="exporter">' + ic('telecharger', 'ico-sm') + 'Excel</button>' +
        '<button type="button" class="btn btn-outline" data-modal-action="imprimer">' + ic('imprimer', 'ico-sm') + 'Feuille d’émargement</button>' +
        (appelPossible && inscrits.length ? '<button class="btn btn-primary" data-submit>' + ic('valider') + 'Enregistrer l’appel</button>' : '<button type="button" class="btn btn-primary" data-modal-close>Fermer</button>'),
      actions: {
        imprimer: function (b, m) { ui.imprimer(m.element.querySelector('[data-zone="emargement"]')); },
        exporter: function () {
          u.telechargerTexte('inscrits-' + a.date + '.csv', u.versCSV([
            { titre: 'Nom', valeur: function (i) { return i.nom; } }, { titre: 'Prénoms', valeur: function (i) { return i.prenoms; } }, { titre: 'Téléphone', valeur: function (i) { return i.telephone; } },
            { titre: 'Réponse', valeur: function (i) { return i.reponse ? C.REPONSES[i.reponse].court : ''; } }, { titre: 'Motif', valeur: function (i) { return i.justification; } },
            { titre: 'Présence', valeur: function (i) { return i.presence ? C.PRESENCES[i.presence].libelle : ''; } }, { titre: 'Signature', valeur: function () { return ''; } }
          ], inscrits));
        }
      },
      surValidation: async function (d) {
        var presences = inscrits.map(function (i) { return { membre_id: i.membre_id, presence: d['p-' + i.membre_id] || null }; });
        var manquants = presences.filter(function (p) { return !p.presence; }).length;
        await CH.api.activites.presences(a.id, { presences: presences });
        ui.toast('Appel enregistré' + (manquants ? ' (' + u.pluriel(manquants, 'membre non pointé', 'membres non pointés') + ')' : '') + '.');
        ctx.rafraichir();
      }
    });
  }

  /* ---------- Carte d'une activité ---------- */
  function carte(a) {
    var pct = a.places ? a.nb_inscrits / a.places * 100 : 0;
    var badges = (a.statut === 'annulee' ? ui.badge('Annulée', 'danger') : a.passee ? ui.badge('Terminée', 'neutral') : ui.badge('À venir', 'info')) +
      (a.publique ? '' : ' ' + ui.badge('Interne', 'neutral')) + (a.cotisation ? ' ' + ui.badge(u.formatMontant(a.cotisation.montant), 'accent') : '');
    var actions = '<button type="button" class="btn btn-primary btn-sm" data-action="appel" data-id="' + a.id + '">' + ic('presse', 'ico-sm') + (a.passee || u.joursAvant(a.date) === 0 ? 'Faire l’appel' : 'Inscrits') + '</button>';
    if (a.statut !== 'annulee') actions += '<button type="button" class="btn btn-outline btn-sm" data-action="modifier" data-id="' + a.id + '">' + ic('modifier', 'ico-sm') + 'Modifier</button>';
    if (a.statut !== 'annulee' && !a.passee) actions += '<button type="button" class="btn btn-ghost btn-sm" data-action="annuler" data-id="' + a.id + '">' + ic('erreur', 'ico-sm') + 'Annuler</button>';
    actions += '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer" data-id="' + a.id + '" aria-label="Supprimer ' + esc(a.titre) + '">' + ic('supprimer', 'ico-sm') + '</button>';
    return '<article class="card stack-s"><div class="row">' + ui.dateBloc(a.date) + '<div class="list-main"><h3>' + esc(a.titre) + '</h3><div class="list-sub">' + esc(a.lieu) + (a.heure ? ' · ' + esc(u.formatHeure(a.heure)) : '') + '</div></div></div>' +
      '<div class="row">' + badges + '</div>' +
      (a.statut === 'annulee' && a.motif_annulation ? '<p class="text-small text-danger">Motif : ' + esc(a.motif_annulation) + '</p>' : '') +
      ui.progression(pct, pct >= 100 ? 'danger' : 'accent', 'Places occupées') +
      '<div class="row-between text-small"><span><b>' + a.nb_inscrits + '</b> / ' + a.places + ' inscrits</span>' + (a.taux_presence != null ? '<span>Présence : <b>' + a.taux_presence + ' %</b></span>' : '') + '</div>' +
      '<div class="row">' + actions + '</div></article>';
  }

  CH.pages.admin.activites = {
    titre: 'Activités',
    autorise: function () { return CH.session.a('activites'); },
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'a-venir';
      cache = await CH.api.activites.liste({ periode: 'toutes' });
      var groupes = {
        'a-venir': cache.filter(function (a) { return !a.passee && a.statut !== 'annulee'; }),
        passees: cache.filter(function (a) { return a.passee && a.statut !== 'annulee'; }).reverse(),
        annulees: cache.filter(function (a) { return a.statut === 'annulee'; })
      };
      var liste = groupes[onglet] || groupes['a-venir'];
      return ui.onglets([{ id: 'a-venir', libelle: 'À venir', compte: groupes['a-venir'].length }, { id: 'passees', libelle: 'Passées' }, { id: 'annulees', libelle: 'Annulées' }],
          onglet, function (id) { return ctx.lien('activites', { onglet: id }); }) +
        '<div class="row-between"><p class="text-small text-muted">' + (onglet === 'passees' ? 'Faites l’appel après chaque activité : les présences alimentent le tableau de bord.' : 'Les activités publiques apparaissent aussi sur le site.') + '</p>' +
        '<button type="button" class="btn btn-primary" data-action="nouvelle">' + ic('plus') + 'Nouvelle activité</button></div>' +
        (liste.length ? '<div class="grid-2">' + liste.map(carte).join('') + '</div>' : ui.carte('', ui.vide('Aucune activité dans cette rubrique.', 'calendrier')));
    },
    apres: function (racine, ctx) {
      if (ctx.params.nouveau) { history.replaceState(null, '', ctx.lien('activites')); ouvrirFormulaire(ctx); }
    },
    actions: {
      nouvelle: function (b, ctx) { ouvrirFormulaire(ctx); },
      modifier: function (b, ctx) { ouvrirFormulaire(ctx, trouver(b.dataset.id)); },
      appel: function (b, ctx) { return ouvrirAppel(ctx, trouver(b.dataset.id)); },
      annuler: function (b, ctx) {
        var a = trouver(b.dataset.id);
        ui.modal({
          titre: 'Annuler « ' + a.titre + ' »', taille: 's',
          contenu: '<form class="form" novalidate><p class="text-small">' + u.pluriel(a.nb_inscrits, 'inscrit sera prévenu', 'inscrits seront prévenus') + ' par notification.</p>' +
            ui.champ({ nom: 'motif', label: 'Motif (affiché aux inscrits)', placeholder: 'Ex. Salle indisponible, reportée au mois prochain' }) + '</form>',
          pied: '<button type="button" class="btn btn-outline" data-modal-close>Retour</button><button class="btn btn-danger" data-submit>Annuler l’activité</button>',
          surValidation: async function (d) { await CH.api.activites.annuler(a.id, d); ui.toast('Activité annulée, inscrits prévenus.'); ctx.rafraichir(); }
        });
      },
      supprimer: async function (b, ctx) {
        var a = trouver(b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer l’activité', message: 'Supprimer définitivement « ' + a.titre + ' » et ses ' + u.pluriel(a.nb_inscrits, 'inscription') + ' ?\nPour prévenir les inscrits, utilisez plutôt « Annuler ».', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.activites.supprimer(a.id);
        ui.toast('Activité supprimée.');
        ctx.rafraichir();
      }
    }
  };
})();
