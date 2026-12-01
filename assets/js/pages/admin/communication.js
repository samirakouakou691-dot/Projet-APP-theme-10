/* =====================================================================
   ClubHub · Administration · Communication
   Onglets :
   - Messages : boîte de réception (membres + formulaire de contact)
   - Envoyer : message groupé (tous, bureau, groupe, impayés, un membre)
     par notification, e-mail, SMS ou WhatsApp
   - Annonces : publier (interne ou publique), modifier, supprimer
   - Sondages : créer (2 à 6 réponses), clôturer, résultats
   ===================================================================== */
window.CH = window.CH || {};
CH.pages = CH.pages || {};
CH.pages.admin = CH.pages.admin || {};

(function () {
  'use strict';
  var u = CH.u, ui = CH.ui, esc = CH.u.esc, ic = function (n, c) { return CH.icone(n, c); };
  var C = CH.constantes;
  var cache = { messages: [], annonces: [], sondages: [], filtre: '' };
  function trouver(liste, id) { return liste.filter(function (x) { return String(x.id) === String(id); })[0]; }
  var LIBELLE_CANAL = {}; C.CANAUX.forEach(function (c) { LIBELLE_CANAL[c.id] = c.libelle; });

  function ouvrirAnnonce(ctx, a) {
    var modif = !!(a && a.id);
    a = a || { publique: false };
    ui.modal({
      titre: modif ? 'Modifier l’annonce' : 'Publier une annonce', taille: 'l',
      contenu: '<form class="form" novalidate>' + ui.champ({ nom: 'titre', label: 'Titre', valeur: a.titre, requis: true }) +
        ui.champ({ nom: 'texte', type: 'textarea', label: 'Texte', valeur: a.texte, requis: true, lignes: 6 }) +
        ui.caseACocher('publique', 'Annonce publique (visible aussi sur le site, sans connexion)', a.publique) +
        (modif ? '' : ui.caseACocher('notifier', 'Prévenir les membres (notification)', true)) + '</form>',
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>' + (modif ? 'Enregistrer' : ic('megaphone') + 'Publier') + '</button>',
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!d.titre) erreurs.titre = 'Le titre est obligatoire.';
        if ((d.texte || '').length < 10) erreurs.texte = 'Le texte est trop court (10 caractères minimum).';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        if (modif) await CH.api.annonces.modifier(a.id, d); else await CH.api.annonces.creer(d);
        ui.toast(modif ? 'Annonce modifiée.' : 'Annonce publiée.');
        ctx.naviguer('communication', { onglet: 'annonces' });
      }
    });
  }

  function resultats(s) {
    return '<div class="stack-s">' + s.options.map(function (o) {
      var pct = s.total ? Math.round(o.votes / s.total * 100) : 0;
      return '<div class="stack-s"><div class="row-between text-small"><span>' + esc(o.libelle) + '</span><b>' + pct + ' % · ' + o.votes + '</b></div>' + ui.progression(pct, 'accent', o.libelle) + '</div>';
    }).join('') + '<p class="text-xs text-muted">' + u.pluriel(s.total, 'participant') + (s.date_fin ? ' · fin : ' + esc(u.formatDate(s.date_fin)) : '') + '</p></div>';
  }

  CH.pages.admin.communication = {
    titre: 'Communication',
    autorise: function () { return CH.session.a('communication'); },
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'messages';
      cache.messages = await CH.api.messages.liste();
      var nonRep = cache.messages.filter(function (m) { return !m.reponse; }).length;
      var html = ui.onglets([{ id: 'messages', libelle: 'Messages reçus', compte: nonRep }, { id: 'envoyer', libelle: 'Envoyer un message' }, { id: 'annonces', libelle: 'Annonces' }, { id: 'sondages', libelle: 'Sondages' }],
        onglet, function (id) { return ctx.lien('communication', { onglet: id }); });

      if (onglet === 'envoyer') {
        var r = await Promise.all([CH.api.groupes.liste(), CH.api.annuaire(), CH.api.envois.liste()]);
        var cibles = [{ valeur: 'tous', libelle: 'Tous les membres actifs' }, { valeur: 'bureau', libelle: 'Membres du bureau' }, { valeur: 'impayes', libelle: 'Membres ayant un impayé' }]
          .concat(r[0].map(function (g) { return { valeur: 'groupe:' + g.id, libelle: 'Groupe : ' + g.nom + ' (' + g.nb_membres + ')' }; }))
          .concat(r[1].map(function (m) { return { valeur: 'membre:' + m.id, libelle: 'Membre : ' + u.nomComplet(m) }; }));
        return html + '<div class="grid-2">' + ui.carte('Nouveau message groupé', '<form class="form" data-form="envoyer" novalidate>' +
            ui.champ({ type: 'select', nom: 'cible', label: 'Destinataires', options: cibles }) +
            '<div class="field"><span class="field-label">Canal</span><div class="choice-grid">' + C.CANAUX.map(function (c, i) {
              var icone = { notification: 'cloche', email: 'mail', sms: 'mobile', whatsapp: 'message' }[c.id];
              return '<label class="choice"><input type="radio" name="canal" value="' + c.id + '"' + (i === 0 ? ' checked' : '') + ' data-change="canal"><span>' + ic(icone) + esc(c.libelle) + '</span></label>';
            }).join('') + '</div><span class="field-error"></span></div>' +
            ui.champ({ nom: 'sujet', label: 'Sujet (obligatoire pour un e-mail)', placeholder: 'Ex. Rappel : réunion samedi' }) +
            ui.champ({ nom: 'message', type: 'textarea', label: 'Message', requis: true, lignes: 5, attrs: 'data-input="compter" maxlength="1000"' }) +
            '<p class="text-xs text-muted" id="compteur-message">0 caractère</p>' +
            '<p class="text-small text-muted" id="aide-canal">Le message apparaît dans les notifications de l’espace membre.</p>' +
            '<button type="submit" class="btn btn-primary">' + ic('envoyer') + 'Envoyer</button></form>', { icone: 'envoyer' }) +
          ui.carte('Historique des envois', r[2].length ? '<div class="list">' + r[2].map(function (e) {
            return '<div class="list-item"><div class="list-main"><div class="list-title">' + esc(e.sujet || u.tronquer(e.message, 50)) + '</div>' +
              '<div class="list-sub">' + esc(LIBELLE_CANAL[e.canal] || e.canal) + ' · ' + esc(e.cible_libelle) + ' · ' + u.pluriel(e.nb_destinataires, 'destinataire') + '</div>' +
              '<div class="text-xs text-muted">' + esc(e.auteur) + ' · ' + esc(u.formatDateHeure(e.date)) + '</div></div></div>';
          }).join('') + '</div>' : ui.vide('Aucun envoi.', 'envoyer'), { icone: 'historique' }) + '</div>';
      }

      if (onglet === 'annonces') {
        cache.annonces = await CH.api.annonces.liste();
        return html + '<div class="row-between"><p class="text-small text-muted">Les annonces publiques apparaissent aussi sur la page d’accueil du site.</p>' +
          '<button type="button" class="btn btn-primary" data-action="nouvelle-annonce">' + ic('plus') + 'Publier une annonce</button></div>' +
          (cache.annonces.length ? '<div class="grid-2">' + cache.annonces.map(function (a) {
            return '<article class="card stack-s"><div class="row-between"><span class="text-xs text-muted">' + esc(u.formatDate(a.date, 'long')) + ' · ' + esc(a.auteur) + '</span>' + (a.publique ? ui.badge('Publique', 'accent') : ui.badge('Membres', 'info')) + '</div>' +
              '<h3>' + esc(a.titre) + '</h3><p class="text-small text-muted pre-line">' + esc(a.texte) + '</p>' +
              '<div class="row"><button type="button" class="btn btn-outline btn-sm" data-action="modifier-annonce" data-id="' + a.id + '">' + ic('modifier', 'ico-sm') + 'Modifier</button>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-action="supprimer-annonce" data-id="' + a.id + '">' + ic('supprimer', 'ico-sm') + 'Supprimer</button></div></article>';
          }).join('') + '</div>' : ui.carte('', ui.vide('Aucune annonce.', 'megaphone')));
      }

      if (onglet === 'sondages') {
        cache.sondages = await CH.api.sondages.liste();
        return html + '<div class="grid-2">' + ui.carte('Créer un sondage', '<form class="form" data-form="sondage" novalidate>' +
            ui.champ({ nom: 'question', label: 'Question', requis: true, placeholder: 'Ex. Date de l’assemblée générale ?' }) +
            '<div class="field"><span class="field-label">Réponses possibles (2 à 6)</span><div class="stack-s" id="options-sondage">' +
              [1, 2, 3].map(function (i) { return '<input class="input" name="option" placeholder="Réponse ' + i + '" aria-label="Réponse ' + i + '">'; }).join('') +
            '</div><span class="field-error" id="erreur-options"></span></div>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-action="ajouter-option">' + ic('plus', 'ico-sm') + 'Ajouter une réponse</button>' +
            ui.champ({ nom: 'date_fin', type: 'date', label: 'Fin du vote (facultatif)', attrs: 'min="' + u.aujourdhui() + '"' }) +
            '<button type="submit" class="btn btn-primary">' + ic('sondage') + 'Lancer le sondage</button></form>', { icone: 'plus' }) +
          '<div class="stack">' + (cache.sondages.length ? cache.sondages.map(function (s) {
            return ui.carte(s.question, resultats(s) + '<div class="row mt-2">' + (s.ferme ? '' : '<button type="button" class="btn btn-outline btn-sm" data-action="fermer-sondage" data-id="' + s.id + '">' + ic('cadenas', 'ico-sm') + 'Clôturer</button>') +
              '<button type="button" class="btn btn-ghost btn-sm" data-action="supprimer-sondage" data-id="' + s.id + '">' + ic('supprimer', 'ico-sm') + 'Supprimer</button></div>',
              { icone: 'sondage', actions: s.ferme ? ui.badge('Terminé', 'neutral') : ui.badge('En cours', 'accent') });
          }).join('') : ui.carte('', ui.vide('Aucun sondage.', 'sondage'))) + '</div></div>';
      }

      // Messages reçus
      var liste = cache.messages.filter(function (m) { return cache.filtre === 'non_repondu' ? !m.reponse : cache.filtre === 'repondu' ? !!m.reponse : true; });
      return html + '<div class="toolbar"><select class="select" data-change="filtre" aria-label="Filtrer les messages">' + ui.options([{ valeur: 'non_repondu', libelle: 'Sans réponse' }, { valeur: 'repondu', libelle: 'Répondus' }], cache.filtre, 'Tous les messages') + '</select>' +
        '<span class="text-small text-muted">' + u.pluriel(liste.length, 'message') + '</span></div>' +
        (liste.length ? '<div class="grid-2">' + liste.map(function (m) {
          return '<article class="card stack-s"><div class="row">' + ui.avatar({ nom: m.nom, prenoms: '' }, 'sm') + '<div class="list-main"><div class="list-title">' + esc(m.nom) + '</div>' +
              '<div class="list-sub break">' + esc(m.email) + (m.telephone ? ' · ' + esc(m.telephone) : '') + '</div></div>' + (m.source === 'contact' ? ui.badge('Visiteur', 'neutral') : ui.badge('Membre', 'info')) + '</div>' +
            '<h3>' + esc(m.sujet) + '</h3><p class="text-small pre-line">' + esc(m.texte) + '</p><span class="text-xs text-muted">Reçu ' + esc(u.ilYa(m.date)) + '</span>' +
            (m.reponse ? '<div class="alert alert-success text-small">' + ic('valider') + '<span class="alert-text"><b>' + esc(m.repondu_par) + ' :</b> ' + esc(m.reponse) + '</span></div>'
              : '<form class="stack-s" data-form="repondre" data-id="' + m.id + '"><div class="field"><label class="sr-only" for="rep-' + m.id + '">Votre réponse</label><textarea class="textarea" id="rep-' + m.id + '" name="reponse" rows="3" placeholder="' + (m.auteur_id ? 'Votre réponse (le membre est notifié)' : 'Votre réponse (enregistrée ici, à envoyer aussi par e-mail)') + '"></textarea><span class="field-error"></span></div>' +
                '<div class="row"><button type="submit" class="btn btn-primary btn-sm">' + ic('envoyer', 'ico-sm') + 'Répondre</button>' +
                (m.source === 'contact' ? '<a class="btn btn-outline btn-sm" href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent('Re : ' + m.sujet) + '">' + ic('mail', 'ico-sm') + 'Répondre par e-mail</a>' : '') + '</div></form>') +
            '<div class="row"><button type="button" class="btn btn-ghost btn-sm" data-action="supprimer-message" data-id="' + m.id + '">' + ic('supprimer', 'ico-sm') + 'Supprimer</button></div></article>';
        }).join('') + '</div>' : ui.carte('', ui.vide('Aucun message dans cette catégorie.', 'message')));
    },
    saisies: {
      compter: function (champ) {
        var n = champ.value.length, canal = (u.$('[name="canal"]:checked') || {}).value;
        u.$('#compteur-message').textContent = u.pluriel(n, 'caractère') + (canal === 'sms' ? ' · ' + u.pluriel(Math.max(1, Math.ceil(n / 160)), 'SMS') + ' (480 max)' : '');
      }
    },
    changements: {
      filtre: function (champ, ctx) { cache.filtre = champ.value; ctx.rafraichir(); },
      canal: function (champ) {
        var aides = {
          notification: 'Le message apparaît dans les notifications de l’espace membre.',
          email: 'Envoyé par e-mail par le serveur (et copié dans les notifications).',
          sms: 'Envoyé par SMS par le serveur : 160 caractères par SMS, 480 au maximum.',
          whatsapp: 'WhatsApp s’ouvre avec le message prêt : choisissez le groupe de l’association pour l’envoyer.'
        };
        u.$('#aide-canal').textContent = aides[champ.value];
      }
    },
    actions: {
      'nouvelle-annonce': function (b, ctx) { ouvrirAnnonce(ctx); },
      'modifier-annonce': function (b, ctx) { ouvrirAnnonce(ctx, trouver(cache.annonces, b.dataset.id)); },
      'supprimer-annonce': async function (b, ctx) {
        var a = trouver(cache.annonces, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer l’annonce', message: 'Supprimer « ' + a.titre + ' » ?', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.annonces.supprimer(a.id); ui.toast('Annonce supprimée.'); ctx.rafraichir();
      },
      'supprimer-message': async function (b, ctx) {
        if (!(await ui.confirmer({ titre: 'Supprimer le message', message: 'Supprimer ce message définitivement ?', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.messages.supprimer(b.dataset.id); CH.shell.rafraichirCompteurs(); ctx.rafraichir();
      },
      'ajouter-option': function () {
        var zone = u.$('#options-sondage'), n = zone.querySelectorAll('input').length;
        if (n >= 6) { ui.toast('Six réponses au maximum.', 'warning'); return; }
        zone.insertAdjacentHTML('beforeend', '<input class="input" name="option" placeholder="Réponse ' + (n + 1) + '" aria-label="Réponse ' + (n + 1) + '">');
        zone.lastElementChild.focus();
      },
      'fermer-sondage': async function (b, ctx) { await CH.api.sondages.fermer(b.dataset.id); ui.toast('Sondage clôturé.'); ctx.rafraichir(); },
      'supprimer-sondage': async function (b, ctx) {
        if (!(await ui.confirmer({ titre: 'Supprimer le sondage', message: 'Supprimer ce sondage et tous ses votes ?', bouton: 'Supprimer', danger: true }))) return;
        await CH.api.sondages.supprimer(b.dataset.id); ui.toast('Sondage supprimé.'); ctx.rafraichir();
      }
    },
    formulaires: {
      repondre: async function (d, form, ctx) {
        if ((d.reponse || '').length < 2) { u.afficherErreurs(form, { reponse: 'Écrivez une réponse.' }); return; }
        await CH.api.messages.repondre(form.dataset.id, d);
        ui.toast('Réponse enregistrée.');
        CH.shell.rafraichirCompteurs();
        ctx.rafraichir();
      },
      envoyer: async function (d, form, ctx) {
        var erreurs = {};
        if ((d.message || '').length < 5) erreurs.message = 'Le message est trop court.';
        if (d.canal === 'email' && !d.sujet) erreurs.sujet = 'Le sujet est obligatoire pour un e-mail.';
        if (d.canal === 'sms' && d.message.length > 480) erreurs.message = 'SMS : 480 caractères maximum.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        var p = d.cible.split(':');
        var e = await CH.api.envois.envoyer({ canal: d.canal, cible: { type: p[0], id: p[1] ? Number(p[1]) : undefined }, sujet: d.sujet, message: d.message });
        if (d.canal === 'whatsapp') window.open(ui.lienWhatsApp((d.sujet ? '*' + d.sujet + '*\n' : '') + d.message), '_blank', 'noopener');
        ui.toast('Message envoyé à ' + u.pluriel(e.nb_destinataires, 'destinataire') + '.');
        ctx.rafraichir();
      },
      sondage: async function (d, form, ctx) {
        var options = u.$$('[name="option"]', form).map(function (i) { return i.value.trim(); }).filter(Boolean);
        var erreurs = {};
        if ((d.question || '').length < 5) erreurs.question = 'Écrivez la question (5 caractères minimum).';
        if (options.length < 2) { u.$('#erreur-options').textContent = 'Au moins deux réponses possibles.'; if (!erreurs.question) { form.querySelector('[name="option"]').focus(); return; } }
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        await CH.api.sondages.creer({ question: d.question, options: options, date_fin: d.date_fin });
        ui.toast('Sondage lancé : les membres sont notifiés.');
        ctx.rafraichir();
      }
    }
  };
})();
