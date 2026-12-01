/* =====================================================================
   ClubHub · Administration · Réunions (secrétariat)
   Onglets : Réunions (planifier, convoquer), Comptes rendus (rédiger,
   publier), Documents (archiver statuts, PV, règlement), Tâches
   (décisions assignées à un responsable, avec échéance).
   ===================================================================== */
window.CH = window.CH || {};
CH.pages = CH.pages || {};
CH.pages.admin = CH.pages.admin || {};

(function () {
  'use strict';
  var u = CH.u, ui = CH.ui, esc = CH.u.esc, ic = function (n, c) { return CH.icone(n, c); };
  var C = CH.constantes;
  var cache = { reunions: [], cr: [], docs: [], taches: [], membres: [] };
  var ONGLETS = [{ id: 'reunions', libelle: 'Réunions' }, { id: 'comptes-rendus', libelle: 'Comptes rendus' }, { id: 'documents', libelle: 'Documents' }, { id: 'taches', libelle: 'Tâches' }];
  function trouver(liste, id) { return liste.filter(function (x) { return String(x.id) === String(id); })[0]; }

  /* ---------- Fenêtres ---------- */
  function ouvrirReunion(ctx, r) {
    var modif = !!(r && r.id);
    r = r || { cible: 'tous' };
    ui.modal({
      titre: modif ? 'Modifier la réunion' : 'Planifier une réunion', taille: 'l',
      contenu: '<form class="form" novalidate><div class="form-grid">' +
        ui.champ({ nom: 'titre', label: 'Titre', valeur: r.titre, requis: true, plein: true, placeholder: 'Ex. Réunion du bureau' }) +
        ui.champ({ nom: 'date', type: 'date', label: 'Date', valeur: r.date, requis: true, attrs: modif ? '' : 'min="' + u.aujourdhui() + '"' }) +
        ui.champ({ nom: 'heure', type: 'time', label: 'Heure', valeur: r.heure }) +
        ui.champ({ nom: 'lieu', label: 'Lieu', valeur: r.lieu, requis: true, placeholder: 'Ex. Salle du conseil' }) +
        ui.champ({ type: 'select', nom: 'cible', label: 'Participants', valeur: r.cible, options: [{ valeur: 'tous', libelle: 'Tous les membres (assemblée)' }, { valeur: 'bureau', libelle: 'Membres du bureau' }] }) +
        ui.champ({ nom: 'ordre_du_jour', type: 'textarea', label: 'Ordre du jour (un point par ligne)', valeur: r.ordre_du_jour, plein: true, lignes: 4 }) +
      '</div>' + (modif ? '' : ui.caseACocher('convoquer', 'Envoyer la convocation maintenant (notification)', true)) + '</form>',
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>' + (modif ? 'Enregistrer' : ic('envoyer') + 'Planifier') + '</button>',
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!d.titre) erreurs.titre = 'Le titre est obligatoire.';
        if (!d.date) erreurs.date = 'La date est obligatoire.';
        else if (!modif && u.estPassee(d.date)) erreurs.date = 'La date doit être aujourd’hui ou plus tard.';
        if (!d.lieu) erreurs.lieu = 'Le lieu est obligatoire.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        if (modif) await CH.api.reunions.modifier(r.id, d); else await CH.api.reunions.creer(d);
        ui.toast(modif ? 'Réunion modifiée.' : (d.convoquer ? 'Réunion planifiée, convocations envoyées.' : 'Réunion planifiée.'));
        ctx.naviguer('reunions', { onglet: 'reunions' });
      }
    });
  }

  function ouvrirCR(ctx, c, reunion) {
    var modif = !!(c && c.id);
    c = c || { titre: reunion ? 'Compte rendu : ' + reunion.titre : '', date: reunion ? reunion.date : u.aujourdhui(), reunion_id: reunion ? reunion.id : '',
      contenu: reunion ? 'Présents : \n\nOrdre du jour :\n' + (reunion.ordre_du_jour || '') + '\n\nDécisions :\n1. ' : '' };
    ui.modal({
      titre: modif ? 'Modifier le compte rendu' : 'Rédiger un compte rendu', taille: 'l',
      contenu: '<form class="form" novalidate><div class="form-grid">' +
        ui.champ({ type: 'select', nom: 'reunion_id', label: 'Réunion concernée', valeur: c.reunion_id, options: cache.reunions.map(function (r) { return { valeur: r.id, libelle: r.titre + ' (' + u.formatDate(r.date) + ')' }; }), videTexte: 'Aucune' }) +
        ui.champ({ nom: 'date', type: 'date', label: 'Date de la réunion', valeur: c.date, requis: true }) +
        ui.champ({ nom: 'titre', label: 'Titre', valeur: c.titre, requis: true, plein: true }) +
        ui.champ({ nom: 'contenu', type: 'textarea', label: 'Contenu (présents, décisions…)', valeur: c.contenu, requis: true, plein: true, lignes: 10 }) +
      '</div></form>' + (modif ? '' : ui.alerte('À la publication, tous les membres reçoivent une notification.', 'info')),
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>' + (modif ? 'Enregistrer' : ic('envoyer') + 'Publier') + '</button>',
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!d.titre) erreurs.titre = 'Le titre est obligatoire.';
        if (!d.date) erreurs.date = 'La date est obligatoire.';
        if ((d.contenu || '').length < 10) erreurs.contenu = 'Rédigez le compte rendu (10 caractères minimum).';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        if (modif) await CH.api.comptesRendus.modifier(c.id, d); else await CH.api.comptesRendus.creer(d);
        ui.toast(modif ? 'Compte rendu modifié.' : 'Compte rendu publié.');
        ctx.naviguer('reunions', { onglet: 'comptes-rendus' });
      }
    });
  }

  /* ---------- Onglets ---------- */
  function ligneReunion(r) {
    var passee = u.estPassee(r.date);
    return '<div class="list-item">' + ui.dateBloc(r.date) + '<div class="list-main"><div class="list-title">' + esc(r.titre) + '</div>' +
      '<div class="list-sub">' + esc(r.lieu) + (r.heure ? ' · ' + esc(u.formatHeure(r.heure)) : '') + ' · ' + (r.cible === 'bureau' ? 'Bureau' : 'Tous les membres') + '</div>' +
      (r.ordre_du_jour ? '<div class="text-small pre-line mt-1">' + esc(r.ordre_du_jour) + '</div>' : '') +
      '<div class="mt-1">' + (r.convoquee_le ? ui.badge('Convoquée ' + u.ilYa(r.convoquee_le), 'success', 'valider') : ui.badge('Pas encore convoquée', 'warning')) + '</div></div>' +
      '<div class="list-actions">' +
        (passee ? '<button type="button" class="btn btn-primary btn-sm" data-action="rediger" data-id="' + r.id + '">' + ic('presse', 'ico-sm') + 'Compte rendu</button>'
          : '<button type="button" class="btn btn-outline btn-sm" data-action="convoquer" data-id="' + r.id + '">' + ic('envoyer', 'ico-sm') + (r.convoquee_le ? 'Relancer' : 'Convoquer') + '</button>') +
        '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="modifier-reunion" data-id="' + r.id + '" aria-label="Modifier">' + ic('modifier', 'ico-sm') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-reunion" data-id="' + r.id + '" aria-label="Supprimer">' + ic('supprimer', 'ico-sm') + '</button></div></div>';
  }

  CH.pages.admin.reunions = {
    titre: 'Réunions',
    autorise: function () { return CH.session.a('reunions'); },
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'reunions';
      var html = ui.onglets(ONGLETS, onglet, function (id) { return ctx.lien('reunions', { onglet: id }); });
      cache.reunions = await CH.api.reunions.liste();

      if (onglet === 'comptes-rendus') {
        cache.cr = await CH.api.comptesRendus.liste();
        return html + ui.carte('Comptes rendus publiés', cache.cr.length ? '<div class="list">' + cache.cr.map(function (c) {
          return '<div class="list-item"><span class="stat-icon tone-primary">' + ic('presse') + '</span><div class="list-main"><div class="list-title">' + esc(c.titre) + '</div><div class="list-sub">Réunion du ' + esc(u.formatDate(c.date)) + ' · publié ' + esc(u.ilYa(c.publie_le)) + '</div></div>' +
            '<div class="list-actions"><button type="button" class="btn btn-outline btn-sm" data-action="lire" data-id="' + c.id + '">' + ic('oeil', 'ico-sm') + 'Lire</button>' +
            '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="modifier-cr" data-id="' + c.id + '" aria-label="Modifier">' + ic('modifier', 'ico-sm') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-cr" data-id="' + c.id + '" aria-label="Supprimer">' + ic('supprimer', 'ico-sm') + '</button></div></div>';
        }).join('') + '</div>' : ui.vide('Aucun compte rendu.', 'presse'), { icone: 'presse', actions: '<button type="button" class="btn btn-primary btn-sm" data-action="nouveau-cr">' + ic('plus', 'ico-sm') + 'Rédiger</button>' });
      }

      if (onglet === 'documents') {
        cache.docs = await CH.api.documents.liste();
        return html + '<div class="grid-2">' + ui.carte('Archiver un document', '<form class="form" data-form="document" novalidate>' +
          '<div class="field"><label for="doc-fichier">Fichier (PDF, Word, image · 5 Mo max) <span class="req">*</span></label><input class="input" id="doc-fichier" type="file" name="fichier" accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"><span class="field-error"></span></div>' +
          ui.champ({ nom: 'nom', label: 'Nom du document', requis: true, placeholder: 'Ex. PV de la réunion du bureau' }) +
          ui.champ({ type: 'select', nom: 'categorie', label: 'Catégorie', options: C.CATEGORIES_DOCUMENT }) +
          '<button type="submit" class="btn btn-primary">' + ic('televerser') + 'Archiver</button></form>', { icone: 'televerser' }) +
          ui.carte('Archives', CH.commun.listeDocuments(cache.docs, true), { icone: 'fichier' }) + '</div>';
      }

      if (onglet === 'taches') {
        var r = await Promise.all([CH.api.taches.liste(), CH.api.annuaire()]);
        cache.taches = r[0]; cache.membres = r[1];
        return html + '<div class="grid-2">' + ui.carte('Assigner une tâche', '<form class="form" data-form="tache" novalidate>' +
          ui.champ({ nom: 'titre', label: 'Tâche ou décision à exécuter', requis: true, placeholder: 'Ex. Réserver la salle' }) +
          ui.champ({ type: 'select', nom: 'responsable_id', label: 'Responsable', requis: true, options: cache.membres.map(function (m) { return { valeur: m.id, libelle: u.nomComplet(m) + (m.poste && m.poste !== 'Membre' ? ' (' + m.poste + ')' : '') }; }), videTexte: 'Choisir…' }) +
          ui.champ({ nom: 'echeance', type: 'date', label: 'À faire avant le', attrs: 'min="' + u.aujourdhui() + '"' }) +
          ui.champ({ type: 'select', nom: 'reunion_id', label: 'Décidée lors de', options: cache.reunions.map(function (x) { return { valeur: x.id, libelle: x.titre + ' (' + u.formatDate(x.date) + ')' }; }), videTexte: 'Aucune réunion' }) +
          '<button type="submit" class="btn btn-primary">' + ic('plus') + 'Assigner</button></form>', { icone: 'presse', sous: 'Le responsable reçoit une notification.' }) +
          ui.carte('Suivi des tâches', cache.taches.length ? '<div class="list">' + cache.taches.map(function (t) {
            var retard = !t.fait && t.echeance && u.estPassee(t.echeance);
            return '<div class="list-item"><label class="check"><input type="checkbox" data-change="tache-faite" data-id="' + t.id + '"' + (t.fait ? ' checked' : '') + '><span class="sr-only">Terminée</span></label>' +
              '<div class="list-main"><div class="list-title' + (t.fait ? ' text-muted' : '') + '">' + esc(t.titre) + '</div><div class="list-sub">' + esc(t.responsable_nom) + (t.echeance ? ' · avant le ' + esc(u.formatDate(t.echeance)) : '') + '</div></div>' +
              (t.fait ? ui.badge('Terminée', 'success') : retard ? ui.badge('En retard', 'danger') : ui.badge('À faire', 'warning')) +
              '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-tache" data-id="' + t.id + '" aria-label="Supprimer la tâche">' + ic('supprimer', 'ico-sm') + '</button></div>';
          }).join('') + '</div>' : ui.vide('Aucune tâche.', 'presse'), { icone: 'liste', sous: 'Cochez une tâche quand elle est terminée.' }) + '</div>';
      }

      var aVenir = cache.reunions.filter(function (r) { return !u.estPassee(r.date); }).reverse();
      var passees = cache.reunions.filter(function (r) { return u.estPassee(r.date); });
      return html + '<div class="row-between"><p class="text-small text-muted">La convocation arrive dans les notifications des membres concernés.</p>' +
        '<button type="button" class="btn btn-primary" data-action="nouvelle-reunion">' + ic('plus') + 'Planifier une réunion</button></div>' +
        ui.carte('À venir', aVenir.length ? '<div class="list">' + aVenir.map(ligneReunion).join('') + '</div>' : ui.vide('Aucune réunion prévue.', 'calendrier'), { icone: 'calendrier' }) +
        ui.carte('Passées', passees.length ? '<div class="list">' + passees.map(ligneReunion).join('') + '</div>' : ui.vide('Aucune réunion passée.', 'historique'), { icone: 'historique' });
    },
    actions: {
      'nouvelle-reunion': function (b, ctx) { ouvrirReunion(ctx); },
      'modifier-reunion': function (b, ctx) { ouvrirReunion(ctx, trouver(cache.reunions, b.dataset.id)); },
      'supprimer-reunion': async function (b, ctx) {
        var r = trouver(cache.reunions, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer la réunion', message: 'Supprimer « ' + r.titre + ' » ? Les comptes rendus liés sont conservés.', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.reunions.supprimer(r.id); ui.toast('Réunion supprimée.'); ctx.rafraichir();
      },
      convoquer: async function (b, ctx) {
        var r = await CH.api.reunions.convoquer(b.dataset.id);
        ui.toast('Convocations envoyées : ' + r.titre + '.'); ctx.rafraichir();
      },
      rediger: function (b, ctx) { ouvrirCR(ctx, null, trouver(cache.reunions, b.dataset.id)); },
      'nouveau-cr': function (b, ctx) { ouvrirCR(ctx); },
      'modifier-cr': function (b, ctx) { ouvrirCR(ctx, trouver(cache.cr, b.dataset.id)); },
      'supprimer-cr': async function (b, ctx) {
        var c = trouver(cache.cr, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer le compte rendu', message: 'Supprimer « ' + c.titre + ' » ? Les membres ne pourront plus le lire.', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.comptesRendus.supprimer(c.id); ui.toast('Compte rendu supprimé.'); ctx.rafraichir();
      },
      lire: function (b) { var c = trouver(cache.cr, b.dataset.id); CH.commun.ouvrirLecture(c.titre, 'Réunion du ' + u.formatDate(c.date, 'long'), c.contenu); },
      'telecharger-doc': function (b) { CH.commun.telechargerDocument(trouver(cache.docs, b.dataset.id)); },
      'supprimer-doc': async function (b, ctx) {
        var d = trouver(cache.docs, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer le document', message: 'Supprimer « ' + d.nom + ' » des archives ?', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.documents.supprimer(d.id); ui.toast('Document supprimé.'); ctx.rafraichir();
      },
      'supprimer-tache': async function (b, ctx) {
        if (!(await ui.confirmer({ titre: 'Supprimer la tâche', message: 'Supprimer cette tâche ?', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.taches.supprimer(b.dataset.id); ctx.rafraichir();
      }
    },
    changements: {
      'tache-faite': async function (champ, ctx) {
        await CH.api.taches.modifier(champ.dataset.id, { fait: champ.checked });
        ui.toast(champ.checked ? 'Tâche terminée.' : 'Tâche rouverte.');
        ctx.rafraichir();
      }
    },
    formulaires: {
      document: async function (d, form, ctx) {
        var erreurs = {};
        if (!d.fichier) erreurs.fichier = 'Choisissez un fichier.';
        else if (d.fichier.size > 5 * 1048576) erreurs.fichier = '5 Mo maximum.';
        if (!d.nom) erreurs.nom = 'Donnez un nom au document.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        var fd = new FormData();
        fd.append('fichier', d.fichier); fd.append('nom', d.nom); fd.append('categorie', d.categorie);
        var doc = await CH.api.documents.ajouter(fd);
        ui.toast('Document archivé.' + (doc.note_demo ? ' (' + doc.note_demo + ')' : ''), doc.note_demo ? 'warning' : 'success');
        ctx.rafraichir();
      },
      tache: async function (d, form, ctx) {
        var erreurs = {};
        if (!d.titre) erreurs.titre = 'Décrivez la tâche.';
        if (!d.responsable_id) erreurs.responsable_id = 'Choisissez un responsable.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        await CH.api.taches.creer(d);
        ui.toast('Tâche assignée.');
        ctx.rafraichir();
      }
    }
  };
})();
