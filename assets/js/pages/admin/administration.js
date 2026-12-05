/* =====================================================================
   Le Grin · Administration · Administration et sécurité
   Onglets :
   - Comptes et droits : qui a accès à quelle rubrique (avec garde-fous :
     on ne peut pas retirer son propre droit « Administration », il en
     reste toujours au moins un)
   - Paramètres : nom, mission, devise, année, coordonnées, logo
   - Sauvegardes : créer, restaurer, télécharger (+ réinitialiser la démo)
   - Journal : qui a fait quoi, quand
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.admin = LG.pages.admin || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var C = LG.constantes;
  var cache = { comptes: [], sauvegardes: [], q: '' };
  function trouver(liste, id) { return liste.filter(function (x) { return String(x.id) === String(id); })[0]; }
  function libellePerm(id) { return (C.PERMISSIONS.filter(function (p) { return p.id === id; })[0] || {}).libelle || id; }
  function casesDroits(cochees) {
    return '<div class="check-grid">' + C.PERMISSIONS.map(function (p) {
      return ui.caseACocher('permissions[]', '<b>' + esc(p.libelle) + '</b><br><small class="text-muted">' + esc(p.description) + '</small>', cochees.indexOf(p.id) !== -1, p.id);
    }).join('') + '</div>';
  }

  async function journal() {
    var liste = await LG.api.journal({ q: cache.q });
    return '<div class="list">' + (liste.length ? liste.map(function (j) {
      return '<div class="list-item"><span class="stat-icon tone-neutral">' + ic('historique') + '</span><div class="list-main"><div class="list-title">' + esc(j.action) + '</div><div class="list-sub">' + esc(j.auteur) + ' · ' + esc(u.formatDateHeure(j.date)) + '</div></div></div>';
    }).join('') : ui.vide('Aucune action trouvée.', 'historique')) + '</div>';
  }

  LG.pages.admin.administration = {
    titre: 'Administration',
    autorise: function () { return LG.session.a('administration'); },
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'comptes';
      var html = ui.onglets([{ id: 'comptes', libelle: 'Comptes et droits' }, { id: 'parametres', libelle: 'Paramètres' }, { id: 'sauvegardes', libelle: 'Sauvegardes' }, { id: 'journal', libelle: 'Journal d’activité' }],
        onglet, function (id) { return ctx.lien('administration', { onglet: id }); });

      if (onglet === 'parametres') {
        var p = LG.parametres = await LG.api.public.parametres();
        return html + '<div class="grid-2">' + ui.carte('Informations de l’association', '<form class="form" data-form="parametres" novalidate><div class="form-grid">' +
            ui.champ({ nom: 'nom', label: 'Nom de l’association', valeur: p.nom, requis: true, attrs: 'maxlength="40"' }) +
            ui.champ({ nom: 'sigle', label: 'Sigle', valeur: p.sigle }) +
            ui.champ({ nom: 'slogan', label: 'Slogan', valeur: p.slogan, plein: true }) +
            ui.champ({ nom: 'mission', type: 'textarea', label: 'Mission (affichée sur l’accueil)', valeur: p.mission, plein: true, lignes: 3 }) +
            ui.champ({ nom: 'devise', label: 'Devise', valeur: p.devise, requis: true, attrs: 'maxlength="6"' }) +
            ui.champ({ nom: 'annee', label: 'Année associative', valeur: p.annee, placeholder: '2026-2027' }) +
            ui.champ({ nom: 'email', type: 'email', label: 'E-mail de contact', valeur: p.email }) +
            ui.champ({ nom: 'telephone', type: 'tel', label: 'Téléphone', valeur: p.telephone }) +
            ui.champ({ nom: 'adresse', label: 'Adresse', valeur: p.adresse, plein: true }) +
          '</div><button type="submit" class="btn btn-primary">' + ic('valider') + 'Enregistrer</button></form>', { icone: 'reglages' }) +
          ui.carte('Logo', '<div class="row"><span class="logo-apercu">' + (p.logo ? '<img src="' + esc(p.logo) + '" alt="Logo actuel">' : LG.logoSVG()) + '</span><div class="stack-s">' +
            '<label class="btn btn-outline">' + ic('image') + 'Choisir un logo<input type="file" accept="image/*" class="sr-only" data-change="logo"></label>' +
            (p.logo ? '<button type="button" class="btn btn-ghost btn-sm" data-action="retirer-logo">' + ic('supprimer', 'ico-sm') + 'Revenir au logo par défaut</button>' : '') +
            '<span class="field-hint">Image carrée de préférence (PNG ou JPG). Elle est réduite automatiquement.</span></div></div>', { icone: 'image' }) + '</div>';
      }

      if (onglet === 'sauvegardes') {
        cache.sauvegardes = await LG.api.sauvegardes.liste();
        return html + '<div class="grid-2">' + ui.carte('Sauvegarde et restauration', '<p class="text-small text-muted mb-2">Une sauvegarde copie toutes les données (membres, finances, activités…). En cas d’erreur grave, on peut revenir à cet état.</p>' +
            '<button type="button" class="btn btn-primary" data-action="sauvegarder" data-busy>' + ic('base') + 'Sauvegarder maintenant</button>' +
            '<div class="list mt-3">' + (cache.sauvegardes.length ? cache.sauvegardes.map(function (s) {
              return '<div class="list-item"><span class="stat-icon tone-primary">' + ic('base') + '</span><div class="list-main"><div class="list-title">Sauvegarde du ' + esc(u.formatDateHeure(s.date)) + '</div><div class="list-sub">' + esc(s.auteur) + ' · ' + esc(u.tailleFichier(s.taille)) + '</div></div>' +
                '<div class="list-actions"><button type="button" class="btn btn-outline btn-sm" data-action="telecharger-sauvegarde" data-id="' + s.id + '">' + ic('telecharger', 'ico-sm') + 'Télécharger</button>' +
                '<button type="button" class="btn btn-ghost btn-sm" data-action="restaurer" data-id="' + s.id + '">' + ic('historique', 'ico-sm') + 'Restaurer</button></div></div>';
            }).join('') : ui.vide('Aucune sauvegarde pour le moment.', 'base')) + '</div>', { icone: 'base' }) +
          (LG.config.apiMode === 'mock' ? ui.carte('Données de démonstration', '<p class="text-small text-muted mb-2">Remet toutes les données fictives à leur état de départ (utile avant une présentation). Vous serez déconnecté(e).</p>' +
            '<button type="button" class="btn btn-danger" data-action="reinitialiser-demo">' + ic('actualiser') + 'Réinitialiser la démo</button>', { icone: 'alerte' }) : '') + '</div>';
      }

      if (onglet === 'journal') {
        return html + ui.carte('Journal d’activité', '<div class="search-wrap mb-2">' + ic('recherche') + '<input class="input input-search" type="search" value="' + esc(cache.q) + '" placeholder="Rechercher une personne, une action…" aria-label="Rechercher dans le journal" data-input="journal"></div>' +
          '<div id="zone-journal">' + await journal() + '</div>', { icone: 'historique', sous: 'Chaque action importante est enregistrée avec son auteur et l’heure.' });
      }

      cache.comptes = await LG.api.comptes.liste();
      var moi = LG.session.utilisateur();
      return html + ui.alerte('Pour donner des droits à un membre du bureau, ouvrez sa fiche dans Membres puis choisissez son poste : les droits sont proposés automatiquement.', 'info', '<a class="btn btn-outline btn-sm" href="#/membres">Aller aux membres</a>') +
        ui.carte('Comptes ayant accès à l’administration', ui.tableau([
          { titre: 'Compte', principal: true, rendu: function (c) { return '<div class="cell-user">' + ui.avatar(c, 'sm') + '<div><b>' + esc(u.nomComplet(c)) + '</b>' + (c.id === moi.id ? ' ' + ui.badge('Vous', 'accent') : '') + '<div class="text-xs text-muted break">' + esc(c.email) + '</div></div></div>'; } },
          { titre: 'Rôle', rendu: function (c) { return c.role === 'admin' ? ui.badge('Administrateur', 'info') : esc(c.poste || 'Membre'); } },
          { titre: 'Droits', rendu: function (c) { return '<div class="row">' + c.permissions.map(function (p) { return ui.badge(libellePerm(p), 'neutral'); }).join('') + '</div>'; } },
          { titre: 'Actions', actions: true, rendu: function (c) {
            return '<button type="button" class="btn btn-outline btn-sm" data-action="droits" data-id="' + c.id + '">' + ic('cle', 'ico-sm') + 'Droits</button>' +
              (c.id !== moi.id ? '<button type="button" class="btn btn-ghost btn-sm" data-action="mdp-compte" data-id="' + c.id + '">' + ic('cadenas', 'ico-sm') + 'Mot de passe</button>' : '') +
              (c.role === 'admin' && c.id !== moi.id ? '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-compte" data-id="' + c.id + '" aria-label="Supprimer le compte">' + ic('supprimer', 'ico-sm') + '</button>' : '');
          } }
        ], cache.comptes), { icone: 'bouclier', actions: '<button type="button" class="btn btn-primary btn-sm" data-action="nouveau-compte">' + ic('plus', 'ico-sm') + 'Compte administrateur</button>' });
    },
    saisies: {
      journal: async function (champ) { cache.q = champ.value.trim(); u.$('#zone-journal').innerHTML = await journal(); }
    },
    changements: {
      logo: async function (champ, ctx) {
        var f = champ.files && champ.files[0];
        if (!f) return;
        var image = await u.reduireImage(f, 256, 0.9);
        var fd = new FormData(); fd.append('logo', image, 'logo.jpg');
        LG.parametres = await LG.api.parametres.logo(fd);
        ui.toast('Logo mis à jour. Il apparaît partout sur le site.');
        u.$$('.brand-mark').forEach(function (el) { el.innerHTML = '<img src="' + esc(LG.parametres.logo) + '" alt="">'; });
        ctx.rafraichir();
      }
    },
    actions: {
      'retirer-logo': async function (b, ctx) {
        LG.parametres = await LG.api.parametres.supprimerLogo();
        u.$$('.brand-mark').forEach(function (el) { el.innerHTML = LG.logoSVG(); });
        ui.toast('Logo par défaut rétabli.'); ctx.rafraichir();
      },
      droits: function (b, ctx) {
        var c = trouver(cache.comptes, b.dataset.id);
        ui.modal({
          titre: 'Droits de ' + u.nomComplet(c),
          contenu: '<form class="form" novalidate><p class="text-small text-muted">Chaque droit ouvre une rubrique de l’espace d’administration.</p>' + casesDroits(c.permissions) + '</form>',
          pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>Enregistrer</button>',
          surValidation: async function (d) {
            var x = await LG.api.comptes.permissions(c.id, { permissions: d.permissions || [] });
            if (x.id === LG.session.utilisateur().id) LG.session.majUtilisateur(x);
            ui.toast('Droits mis à jour.'); ctx.rafraichir();
          }
        });
      },
      'nouveau-compte': function (b, ctx) {
        ui.modal({
          titre: 'Nouveau compte administrateur', taille: 'l',
          contenu: '<form class="form" novalidate><div class="form-grid">' +
            ui.champ({ nom: 'nom', label: 'Nom', requis: true }) + ui.champ({ nom: 'prenoms', label: 'Prénoms' }) +
            ui.champ({ nom: 'email', type: 'email', label: 'E-mail', requis: true }) +
            ui.champ({ nom: 'mot_de_passe', type: 'password', label: 'Mot de passe', requis: true, autocomplete: 'new-password', aide: C.MOT_DE_PASSE_MIN + ' caractères minimum.' }) +
            '</div><span class="field-label">Droits</span>' + casesDroits(['membres']) + '</form>' +
            ui.alerte('Un compte administrateur n’est pas un membre : il n’a pas de cotisation. Pour un membre du bureau, utilisez plutôt sa fiche.', 'info'),
          pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>Créer le compte</button>',
          surValidation: async function (d, form) {
            var erreurs = {};
            if (!d.nom) erreurs.nom = 'Le nom est obligatoire.';
            if (!u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
            if ((d.mot_de_passe || '').length < C.MOT_DE_PASSE_MIN) erreurs.mot_de_passe = 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.';
            if (!(d.permissions && d.permissions.length)) { ui.toast('Cochez au moins un droit.', 'warning'); return false; }
            if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
            await LG.api.comptes.creer(d);
            ui.toast('Compte créé.'); ctx.rafraichir();
          }
        });
      },
      // Nouveau mot de passe provisoire pour un compte du bureau ou un administrateur
      'mdp-compte': async function (b) {
        var c = trouver(cache.comptes, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Nouveau mot de passe provisoire', message: 'Créer un nouveau mot de passe provisoire pour ' + u.nomComplet(c) + ' ?\nSon mot de passe actuel ne marchera plus et ses appareils seront déconnectés.', bouton: 'Créer' }))) return;
        var r = await LG.api.comptes.motDePasseProvisoire(c.id);
        LG.commun.montrerIdentifiants(c.email, r.mot_de_passe_temporaire);
      },
      'supprimer-compte': async function (b, ctx) {
        var c = trouver(cache.comptes, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer le compte', message: 'Supprimer le compte administrateur de ' + u.nomComplet(c) + ' ?', bouton: 'Supprimer', danger: true }))) return;
        await LG.api.comptes.supprimer(c.id); ui.toast('Compte supprimé.'); ctx.rafraichir();
      },
      sauvegarder: async function (b, ctx) { await LG.api.sauvegardes.creer(); ui.toast('Sauvegarde effectuée.'); ctx.rafraichir(); },
      restaurer: async function (b, ctx) {
        var s = trouver(cache.sauvegardes, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Restaurer une sauvegarde', message: 'Revenir à l’état du ' + u.formatDateHeure(s.date) + ' ?\nToutes les modifications faites depuis seront perdues.', bouton: 'Restaurer', danger: true }))) return;
        await LG.api.sauvegardes.restaurer(s.id);
        ui.toast('Données restaurées.');
        setTimeout(function () { location.reload(); }, 700);
      },
      'telecharger-sauvegarde': async function (b) {
        var s = trouver(cache.sauvegardes, b.dataset.id);
        var contenu = await LG.api.sauvegardes.telecharger(s.id);
        if (contenu instanceof Blob) u.telechargerBlob('sauvegarde-' + s.date.slice(0, 10) + '.json', contenu);
        else u.telechargerTexte('sauvegarde-' + s.date.slice(0, 10) + '.json', JSON.stringify(contenu, null, 2), 'application/json');
      },
      'reinitialiser-demo': async function () {
        if (!(await ui.confirmer({ titre: 'Réinitialiser la démo', message: 'Toutes les données de démonstration reviennent à leur état de départ. Continuer ?', bouton: 'Réinitialiser', danger: true }))) return;
        await LG.api.demo.reinitialiser();
        LG.session.effacer();
        location.replace('index.html#/connexion');
      }
    },
    formulaires: {
      parametres: async function (d, form) {
        var erreurs = {};
        if (!d.nom) erreurs.nom = 'Le nom est obligatoire.';
        if (!d.devise) erreurs.devise = 'La devise est obligatoire.';
        if (d.email && !u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        LG.parametres = await LG.api.parametres.modifier(d);
        u.$$('.brand-name').forEach(function (el) { el.textContent = LG.parametres.nom; });
        ui.toast('Paramètres enregistrés.');
      }
    }
  };
})();
