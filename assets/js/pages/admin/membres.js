/* =====================================================================
   Le Grin · Administration · Membres
   Onglets : Membres (recherche, filtres, fiche, export), Demandes
   d'adhésion (valider / refuser), Groupes et commissions.
   La fiche d'un membre permet : coordonnées, poste, groupes, droits
   d'accès au bureau (proposés selon le poste), statut, suppression.
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.admin = LG.pages.admin || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var C = LG.constantes;
  var etat = { q: '', statut: '', groupe: '' };
  var cache = { membres: [], groupes: [] };

  function nomGroupe(id) { var g = cache.groupes.filter(function (x) { return x.id === id; })[0]; return g ? g.nom : ''; }

  /* ---------- Tableau des membres ---------- */
  function tableMembres(liste) {
    return ui.tableau([
      { titre: 'Membre', principal: true, rendu: function (m) { return '<div class="cell-user">' + ui.avatar(m, 'sm') + '<div><b>' + esc(u.nomComplet(m)) + '</b><div class="text-xs text-muted">' + esc(m.numero || 'Sans numéro') + '</div></div></div>'; } },
      { titre: 'Contact', rendu: function (m) { return '<div class="text-small break">' + esc(m.email) + '<br>' + esc(m.telephone) + '</div>'; } },
      { titre: 'Poste', rendu: function (m) { return esc(m.poste || 'Membre'); } },
      { titre: 'Groupes', rendu: function (m) { return esc(m.groupes.map(nomGroupe).filter(Boolean).join(', ') || 'Aucun'); } },
      { titre: 'Statut', rendu: function (m) { return ui.badgeStatut(m.statut); } },
      { titre: 'Actions', actions: true, rendu: function (m) { return '<button type="button" class="btn btn-outline btn-sm" data-action="fiche" data-id="' + m.id + '">' + ic('modifier', 'ico-sm') + 'Gérer</button>'; } }
    ], liste, 'Aucun membre ne correspond à ces critères.');
  }
  async function majListe() {
    cache.membres = await LG.api.membres.liste({ q: etat.q, statut: etat.statut, groupe: etat.groupe });
    var zone = u.$('#liste-membres');
    if (zone) { zone.innerHTML = tableMembres(cache.membres); u.$('#nb-membres').textContent = u.pluriel(cache.membres.length, 'membre'); }
  }

  /* ---------- Champs communs (ajout et fiche) ---------- */
  function champsIdentite(m) {
    m = m || {};
    return '<div class="form-grid">' +
      ui.champ({ nom: 'nom', label: 'Nom', valeur: m.nom, requis: true }) +
      ui.champ({ nom: 'prenoms', label: 'Prénoms', valeur: m.prenoms, requis: true }) +
      ui.champ({ nom: 'email', type: 'email', label: 'E-mail', valeur: m.email, requis: true }) +
      ui.champ({ nom: 'telephone', type: 'tel', label: 'Téléphone', valeur: m.telephone, requis: true, attrs: 'inputmode="tel"' }) +
      ui.champ({ type: 'select', nom: 'poste', label: 'Poste', valeur: m.poste || 'Membre', options: C.POSTES, aide: LG.session.a('administration') ? 'Les droits du bureau sont proposés selon le poste.' : '' }) +
      '</div>' +
      (cache.groupes.length ? '<fieldset class="stack-s"><legend class="field-label mb-1">Groupes et commissions</legend><div class="check-grid">' + cache.groupes.map(function (g) {
        return ui.caseACocher('groupes[]', esc(g.nom), (m.groupes || []).indexOf(g.id) !== -1, g.id);
      }).join('') + '</div></fieldset>' : '');
  }
  function champsDroits(m) {
    if (!LG.session.a('administration')) {
      return (m && m.permissions && m.permissions.length) ? '<p class="text-small"><b>Droits du bureau :</b> ' + esc(m.permissions.map(function (p) { return (C.PERMISSIONS.filter(function (x) { return x.id === p; })[0] || {}).libelle; }).join(', ')) + '</p>' : '';
    }
    return '<fieldset class="stack-s"><legend class="field-label mb-1">Droits d’accès à l’espace bureau</legend><div class="check-grid">' + C.PERMISSIONS.map(function (p) {
      return ui.caseACocher('permissions[]', '<b>' + esc(p.libelle) + '</b><br><small class="text-muted">' + esc(p.description) + '</small>', m && m.permissions.indexOf(p.id) !== -1, p.id);
    }).join('') + '</div></fieldset>';
  }
  // Quand le poste change, on coche les droits proposés pour ce poste
  function brancherPoste(modal) {
    var select = modal.element.querySelector('select[name="poste"]');
    if (!select || !LG.session.a('administration')) return;
    select.addEventListener('change', function () {
      var proposes = C.PERMISSIONS_PAR_POSTE[select.value] || [];
      u.$$('input[name="permissions[]"]', modal.element).forEach(function (c) { c.checked = proposes.indexOf(c.value) !== -1; });
      ui.toast('Droits proposés pour « ' + select.value + ' » : vérifiez avant d’enregistrer.', 'info');
    });
  }
  function validerIdentite(d, form) {
    var erreurs = {};
    if (!d.nom) erreurs.nom = 'Le nom est obligatoire.';
    if (!d.prenoms) erreurs.prenoms = 'Les prénoms sont obligatoires.';
    if (!u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
    if (!u.telephoneValide(d.telephone)) erreurs.telephone = 'Numéro de téléphone invalide.';
    if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
    return true;
  }

  /* ---------- Fiche d'un membre ---------- */
  async function ouvrirFiche(id, ctx) {
    var m = await LG.api.membres.detail(id);
    var moi = LG.session.utilisateur();
    var boutonsStatut = [];
    // Nouveau mot de passe provisoire : pas pour soi-même ; pour un membre du bureau, seulement avec le droit Administration
    var peutReinitialiser = m.id !== moi.id && (!m.permissions.length || LG.session.a('administration'));
    if (m.statut === 'attente') boutonsStatut.push(['actif', 'Valider l’adhésion', 'btn-success'], ['radie', 'Refuser', 'btn-outline']);
    if (m.statut === 'actif') boutonsStatut.push(['suspendu', 'Suspendre', 'btn-outline'], ['radie', 'Radier', 'btn-outline']);
    if (m.statut === 'suspendu' || m.statut === 'radie') boutonsStatut.push(['actif', 'Réactiver', 'btn-success']);
    var situation = m.cotisations.length ? ui.barList(m.cotisations.map(function (c) {
      return { libelle: c.libelle, valeur: c.paye, total: c.montant, ton: c.etat === 'paye' ? 'success' : c.etat === 'en_retard' ? 'danger' : 'accent', texte: c.etat === 'paye' ? 'Payée' : 'Reste ' + u.formatMontant(c.reste) };
    })) : '<p class="text-small text-muted">Aucune cotisation.</p>';

    ui.modal({
      titre: u.nomComplet(m), taille: 'l',
      contenu: '<div class="row mb-3">' + ui.avatar(m, 'lg') + '<div class="list-main"><div class="list-title">' + esc(m.numero || 'Numéro attribué à la validation') + '</div>' +
          '<div class="list-sub">' + (m.date_adhesion ? 'Membre depuis le ' + esc(u.formatDate(m.date_adhesion)) : 'Demande du ' + esc(u.formatDate(m.date_demande))) + ' · ' + u.pluriel(m.activites, 'activité') + '</div></div>' + ui.badgeStatut(m.statut) + '</div>' +
        (m.id !== moi.id && boutonsStatut.length ? '<div class="row mb-3">' + boutonsStatut.map(function (b) { return '<button type="button" class="btn btn-sm ' + b[2] + '" data-modal-action="statut" data-statut="' + b[0] + '">' + esc(b[1]) + '</button>'; }).join('') + '</div>' : '') +
        (peutReinitialiser ? '<div class="row mb-3"><button type="button" class="btn btn-sm btn-outline" data-modal-action="mot-de-passe">' + ic('cadenas', 'ico-sm') + 'Nouveau mot de passe provisoire</button>' +
          (m.mot_de_passe_provisoire ? ui.badge('Mot de passe provisoire pas encore changé', 'warning') : '') + '</div>' : '') +
        (m.motivation ? ui.alerte('Motivation : ' + m.motivation, 'info', '', 'message') + '<div class="mb-2"></div>' : '') +
        '<form class="form" novalidate>' + champsIdentite(m) + champsDroits(m) + '</form>' +
        '<div class="divider mt-3"></div><h4 class="mt-2 mb-2">Situation des cotisations</h4>' + situation,
      pied: (m.id !== moi.id ? '<button type="button" class="btn btn-ghost text-danger mr-auto" data-modal-action="supprimer">' + ic('supprimer') + 'Supprimer</button>' : '') +
        '<button type="button" class="btn btn-outline" data-modal-close>Fermer</button><button class="btn btn-primary" data-submit>' + ic('valider') + 'Enregistrer</button>',
      surOuverture: brancherPoste,
      surValidation: async function (d, form) {
        if (!validerIdentite(d, form)) return false;
        var donnees = { nom: d.nom, prenoms: d.prenoms, email: d.email, telephone: d.telephone, poste: d.poste, groupes: (d.groupes || []).map(Number) };
        if (LG.session.a('administration')) donnees.permissions = d.permissions || [];
        await LG.api.membres.modifier(m.id, donnees);
        ui.toast('Fiche de ' + d.prenoms + ' enregistrée.');
        ctx.rafraichir();
      },
      actions: {
        statut: async function (b, modal) {
          var s = b.dataset.statut;
          var libelle = { actif: m.statut === 'attente' ? 'valider l’adhésion de' : 'réactiver', suspendu: 'suspendre', radie: m.statut === 'attente' ? 'refuser la demande de' : 'radier' }[s];
          if (!(await ui.confirmer({ titre: 'Changer le statut', message: 'Voulez-vous ' + libelle + ' ' + u.nomComplet(m) + ' ?' + (s !== 'actif' ? '\nSon accès à l’espace membre sera coupé.' : ''), bouton: 'Confirmer', danger: s !== 'actif' }))) return;
          var x = await LG.api.membres.statut(m.id, { statut: s });
          ui.toast(u.nomComplet(m) + ' : ' + C.STATUTS[s].libelle + (x.numero && s === 'actif' ? ' (n° ' + x.numero + ')' : '') + '.');
          modal.fermer(); LG.shell.rafraichirCompteurs(); ctx.rafraichir();
        },
        // Mot de passe oublié sans e-mail : le bureau donne un nouveau mot de passe provisoire
        'mot-de-passe': async function (b, modal) {
          if (!(await ui.confirmer({ titre: 'Nouveau mot de passe provisoire', message: 'Créer un nouveau mot de passe provisoire pour ' + u.nomComplet(m) + ' ?\nSon mot de passe actuel ne marchera plus et ses appareils seront déconnectés.', bouton: 'Créer' }))) return;
          var r = await LG.api.membres.motDePasseProvisoire(m.id);
          modal.fermer();
          LG.commun.montrerIdentifiants(m.email, r.mot_de_passe_temporaire);
        },
        supprimer: async function (b, modal) {
          if (!(await ui.confirmer({ titre: 'Supprimer définitivement', message: 'Supprimer le compte de ' + u.nomComplet(m) + ' ?\nSes inscriptions sont retirées. Ses paiements restent dans la comptabilité.\nCette action est irréversible : préférez « Radier » pour garder l’historique.', bouton: 'Supprimer', danger: true }))) return;
          await LG.api.membres.supprimer(m.id);
          ui.toast(u.nomComplet(m) + ' a été supprimé(e).');
          modal.fermer(); ctx.rafraichir();
        }
      }
    });
  }

  /* ---------- Page ---------- */
  LG.pages.admin.membres = {
    titre: 'Membres',
    autorise: function () { return LG.session.a('membres'); },
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'liste';
      cache.groupes = await LG.api.groupes.liste();
      var attente = await LG.api.membres.liste({ statut: 'attente' });
      var html = ui.onglets([{ id: 'liste', libelle: 'Membres' }, { id: 'demandes', libelle: 'Demandes d’adhésion', compte: attente.length }, { id: 'groupes', libelle: 'Groupes et commissions' }],
        onglet, function (id) { return ctx.lien('membres', { onglet: id }); });

      if (onglet === 'demandes') {
        return html + (attente.length ? '<div class="grid-2">' + attente.map(function (m) {
          return '<article class="card stack-s"><div class="row">' + ui.avatar(m) + '<div class="list-main"><h3>' + esc(u.nomComplet(m)) + '</h3><div class="list-sub">Demande ' + esc(u.ilYa(m.date_demande)) + '</div></div>' + ui.badgeStatut(m.statut) + '</div>' +
            '<div class="text-small break">' + ic('mail', 'ico-sm') + ' ' + esc(m.email) + '<br>' + ic('telephone', 'ico-sm') + ' ' + esc(m.telephone) + '</div>' +
            (m.motivation ? '<p class="text-small text-muted pre-line">« ' + esc(m.motivation) + ' »</p>' : '') +
            '<div class="row"><button type="button" class="btn btn-success" data-action="valider" data-id="' + m.id + '">' + ic('utilisateurValide') + 'Valider</button>' +
            '<button type="button" class="btn btn-outline" data-action="refuser" data-id="' + m.id + '">' + ic('utilisateurRefuse') + 'Refuser</button></div></article>';
        }).join('') + '</div>' : ui.carte('', ui.vide('Aucune demande en attente. Tout est à jour !', 'valideRond')));
      }

      if (onglet === 'groupes') {
        return html + '<div class="grid-2">' + ui.carte('Groupes et commissions', cache.groupes.length ? '<div class="list">' + cache.groupes.map(function (g) {
          return '<div class="list-item"><span class="stat-icon tone-primary">' + ic('calques') + '</span><div class="list-main"><div class="list-title">' + esc(g.nom) + '</div><div class="list-sub">' + esc(g.description || '') + '</div></div>' +
            '<a class="badge badge-info" href="' + ctx.lien('membres', { onglet: 'liste', groupe: g.id }) + '">' + u.pluriel(g.nb_membres, 'membre') + '</a>' +
            '<div class="list-actions"><button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="modifier-groupe" data-id="' + g.id + '" aria-label="Modifier ' + esc(g.nom) + '">' + ic('modifier', 'ico-sm') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-groupe" data-id="' + g.id + '" aria-label="Supprimer ' + esc(g.nom) + '">' + ic('supprimer', 'ico-sm') + '</button></div></div>';
        }).join('') + '</div>' : ui.vide('Aucun groupe.', 'calques'), { icone: 'calques' }) +
          ui.carte('Créer un groupe', '<form class="form" data-form="groupe" novalidate>' + ui.champ({ nom: 'nom', label: 'Nom', requis: true, placeholder: 'Ex. Culture' }) +
            ui.champ({ nom: 'description', label: 'Description', placeholder: 'Rôle de la commission' }) + '<button type="submit" class="btn btn-primary">' + ic('plus') + 'Créer</button></form>', { icone: 'plus' }) + '</div>';
      }

      if (ctx.params.groupe) etat.groupe = ctx.params.groupe;
      cache.membres = await LG.api.membres.liste({ q: etat.q, statut: etat.statut, groupe: etat.groupe });
      return html + '<div class="card stack">' +
        '<div class="toolbar"><div class="search-wrap">' + ic('recherche') + '<input class="input input-search" type="search" value="' + esc(etat.q) + '" placeholder="Nom, e-mail, téléphone, numéro…" aria-label="Rechercher un membre" data-input="recherche"></div>' +
          '<select class="select" data-change="statut" aria-label="Filtrer par statut">' + ui.options(Object.keys(C.STATUTS).map(function (k) { return { valeur: k, libelle: C.STATUTS[k].libelle }; }), etat.statut, 'Tous les statuts') + '</select>' +
          '<select class="select" data-change="groupe" aria-label="Filtrer par groupe">' + ui.options(cache.groupes.map(function (g) { return { valeur: g.id, libelle: g.nom }; }), etat.groupe, 'Tous les groupes') + '</select></div>' +
        '<div class="row-between"><span class="text-small text-muted" id="nb-membres">' + u.pluriel(cache.membres.length, 'membre') + '</span><div class="row">' +
          '<button type="button" class="btn btn-outline btn-sm" data-action="exporter">' + ic('telecharger', 'ico-sm') + 'Excel (CSV)</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-action="imprimer">' + ic('imprimer', 'ico-sm') + 'Imprimer</button>' +
          '<button type="button" class="btn btn-primary btn-sm" data-action="ajouter">' + ic('ajoutUtilisateur', 'ico-sm') + 'Ajouter un membre</button></div></div>' +
        '<div id="liste-membres">' + tableMembres(cache.membres) + '</div></div>';
    },
    saisies: { recherche: function (champ) { etat.q = champ.value.trim(); return majListe(); } },
    changements: {
      statut: function (champ) { etat.statut = champ.value; return majListe(); },
      groupe: function (champ) { etat.groupe = champ.value; return majListe(); }
    },
    actions: {
      fiche: function (b, ctx) { return ouvrirFiche(b.dataset.id, ctx); },
      valider: async function (b, ctx) {
        var x = await LG.api.membres.statut(b.dataset.id, { statut: 'actif' });
        ui.toast('Adhésion validée : ' + u.nomComplet(x) + ' (n° ' + x.numero + ').');
        LG.shell.rafraichirCompteurs(); ctx.rafraichir();
      },
      refuser: async function (b, ctx) {
        if (!(await ui.confirmer({ titre: 'Refuser la demande', message: 'Refuser cette demande d’adhésion ? La personne ne pourra pas se connecter.', bouton: 'Refuser', danger: true }))) return;
        await LG.api.membres.statut(b.dataset.id, { statut: 'radie', motif: 'Demande refusée' });
        ui.toast('Demande refusée.');
        LG.shell.rafraichirCompteurs(); ctx.rafraichir();
      },
      ajouter: function (b, ctx) {
        ui.modal({
          titre: 'Ajouter un membre', taille: 'l',
          contenu: '<form class="form" novalidate>' + champsIdentite({ groupes: [] }) + champsDroits({ permissions: [] }) + '</form>' + ui.alerte('Le membre est créé directement « actif ». Il reçoit ses identifiants par e-mail.', 'info'),
          pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>' + ic('plus') + 'Ajouter</button>',
          surOuverture: brancherPoste,
          surValidation: async function (d, form) {
            if (!validerIdentite(d, form)) return false;
            var x = await LG.api.membres.creer({ nom: d.nom, prenoms: d.prenoms, email: d.email, telephone: d.telephone, poste: d.poste, groupes: (d.groupes || []).map(Number), permissions: d.permissions || [] });
            // La fenêtre des identifiants suffit ; sinon (faux serveur ancien) un simple message
            if (x.mot_de_passe_temporaire) LG.commun.montrerIdentifiants(x.email, x.mot_de_passe_temporaire);
            else ui.toast(u.nomComplet(x) + ' ajouté(e), n° ' + x.numero + '.');
            ctx.rafraichir();
          }
        });
      },
      exporter: function () {
        var csv = u.versCSV([
          { titre: 'Numéro', valeur: function (m) { return m.numero; } }, { titre: 'Nom', valeur: function (m) { return m.nom; } }, { titre: 'Prénoms', valeur: function (m) { return m.prenoms; } },
          { titre: 'E-mail', valeur: function (m) { return m.email; } }, { titre: 'Téléphone', valeur: function (m) { return m.telephone; } }, { titre: 'Poste', valeur: function (m) { return m.poste; } },
          { titre: 'Groupes', valeur: function (m) { return m.groupes.map(nomGroupe).join(', '); } }, { titre: 'Statut', valeur: function (m) { return C.STATUTS[m.statut].libelle; } },
          { titre: 'Membre depuis', valeur: function (m) { return m.date_adhesion ? u.formatDate(m.date_adhesion) : ''; } }
        ], cache.membres);
        u.telechargerTexte('membres-' + u.aujourdhui() + '.csv', csv);
        ui.toast('Fichier exporté : ouvrez-le avec Excel.');
      },
      imprimer: function () { ui.imprimer(u.$('#liste-membres')); },
      'modifier-groupe': function (b, ctx) {
        var g = cache.groupes.filter(function (x) { return String(x.id) === b.dataset.id; })[0];
        ui.modal({
          titre: 'Modifier le groupe', taille: 's',
          contenu: '<form class="form" novalidate>' + ui.champ({ nom: 'nom', label: 'Nom', valeur: g.nom, requis: true }) + ui.champ({ nom: 'description', label: 'Description', valeur: g.description }) + '</form>',
          pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>Enregistrer</button>',
          surValidation: async function (d) { await LG.api.groupes.modifier(g.id, d); ui.toast('Groupe modifié.'); ctx.rafraichir(); }
        });
      },
      'supprimer-groupe': async function (b, ctx) {
        var g = cache.groupes.filter(function (x) { return String(x.id) === b.dataset.id; })[0];
        if (!(await ui.confirmer({ titre: 'Supprimer le groupe', message: 'Supprimer « ' + g.nom + ' » ? Les membres restent dans l’association, seul le groupe disparaît.', bouton: 'Supprimer', danger: true }))) return;
        await LG.api.groupes.supprimer(g.id);
        ui.toast('Groupe supprimé.');
        ctx.rafraichir();
      }
    },
    formulaires: {
      groupe: async function (d, form, ctx) {
        if (!d.nom) { u.afficherErreurs(form, { nom: 'Le nom est obligatoire.' }); return; }
        await LG.api.groupes.creer(d);
        ui.toast('Groupe « ' + d.nom + ' » créé.');
        ctx.rafraichir();
      }
    }
  };
})();
