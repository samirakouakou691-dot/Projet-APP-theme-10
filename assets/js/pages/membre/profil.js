/* =====================================================================
   Le Grin · Espace membre · Mon profil
   Onglets : Mes informations (photo, coordonnées, rappels),
             Carte de membre (QR code, impression), Sécurité (mot de passe).
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.membre = LG.pages.membre || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var C = LG.constantes;
  var ONGLETS = [{ id: 'infos', libelle: 'Mes informations' }, { id: 'carte', libelle: 'Carte de membre' }, { id: 'securite', libelle: 'Sécurité' }];

  // Met à jour la session et l'avatar du menu après une modification
  function majUtilisateur(x) {
    LG.session.majUtilisateur(x);
    var zone = u.$('.sidebar-user');
    if (zone) zone.innerHTML = ui.avatar(x, 'sm') + '<div><b>' + esc(u.nomComplet(x)) + '</b><small>' + esc(x.poste || 'Membre') + '</small></div>';
  }

  LG.pages.membre.profil = {
    titre: 'Mon profil',
    rendu: async function (ctx) {
      var moi = await LG.api.auth.moi();
      LG.session.majUtilisateur(moi);
      var onglet = ctx.params.onglet || 'infos';
      var html = ui.onglets(ONGLETS, onglet, function (id) { return ctx.lien('profil', { onglet: id }); });

      if (onglet === 'carte') {
        return html + '<div class="grid-2"><div class="stack">' + LG.commun.carteMembre(moi) +
          '<div class="row no-print"><button type="button" class="btn btn-primary" data-action="imprimer-carte">' + ic('imprimer') + 'Imprimer / PDF</button></div></div>' +
          ui.carte('À quoi sert le QR code ?', '<p class="text-muted text-small">Un partenaire (commerçant, organisateur) scanne le QR code avec son téléphone : il arrive sur la page de vérification du site, qui confirme que vous êtes membre actif.</p>' +
            '<p class="text-small mt-2">Numéro de membre : <b>' + esc(moi.numero || '') + '</b></p><a class="btn btn-outline btn-sm mt-2" href="' + esc(LG.commun.urlVerification(moi.numero)) + '" target="_blank" rel="noopener">' + ic('lienExterne', 'ico-sm') + 'Tester la vérification</a>', { icone: 'qr' }) +
          '</div>';
      }

      if (onglet === 'securite') {
        return html + '<div class="grid-2">' + ui.carte('Changer mon mot de passe', '<form class="form" data-form="mot-de-passe" novalidate>' +
          ui.champ({ nom: 'ancien', type: 'password', label: 'Mot de passe actuel', requis: true, autocomplete: 'current-password' }) +
          ui.champ({ nom: 'nouveau', type: 'password', label: 'Nouveau mot de passe', requis: true, autocomplete: 'new-password', aide: C.MOT_DE_PASSE_MIN + ' caractères minimum. Mélangez lettres et chiffres.' }) +
          ui.champ({ nom: 'confirmation', type: 'password', label: 'Confirmer le nouveau mot de passe', requis: true, autocomplete: 'new-password' }) +
          '<button type="submit" class="btn btn-primary">' + ic('cle') + 'Modifier le mot de passe</button></form>', { icone: 'cadenas' }) +
          ui.carte('Conseils de sécurité', '<ul class="stack-s text-small text-muted"><li>Ne partagez jamais votre mot de passe, même avec un membre du bureau.</li><li>Déconnectez-vous sur un téléphone ou un ordinateur partagé.</li><li>En cas d’oubli, utilisez « Mot de passe oublié » sur la page de connexion.</li></ul>', { icone: 'bouclier' }) + '</div>';
      }

      var pref = moi.preferences || {};
      return html + '<div class="grid-2">' +
        ui.carte('Photo de profil', '<div class="row">' + ui.avatar(moi, 'xl') + '<div class="stack-s">' +
          '<label class="btn btn-outline">' + ic('image') + 'Changer la photo<input type="file" accept="image/*" class="sr-only" data-change="photo"></label>' +
          (moi.photo ? '<button type="button" class="btn btn-ghost btn-sm" data-action="retirer-photo">' + ic('supprimer', 'ico-sm') + 'Retirer la photo</button>' : '') +
          '<span class="field-hint">JPG ou PNG. La photo est réduite automatiquement.</span></div></div>', { icone: 'image' }) +
        ui.carte('Mes coordonnées', '<form class="form" data-form="infos" novalidate><div class="form-grid">' +
          ui.champ({ nom: 'nom', label: 'Nom', valeur: moi.nom, requis: true, autocomplete: 'family-name' }) +
          ui.champ({ nom: 'prenoms', label: 'Prénoms', valeur: moi.prenoms, requis: true, autocomplete: 'given-name' }) +
          ui.champ({ nom: 'email', type: 'email', label: 'E-mail', valeur: moi.email, requis: true, autocomplete: 'email' }) +
          ui.champ({ nom: 'telephone', type: 'tel', label: 'Téléphone (Mobile Money)', valeur: moi.telephone, requis: true, autocomplete: 'tel', attrs: 'inputmode="tel"' }) +
          '</div><fieldset class="stack-s"><legend class="field-label mb-1">Rappels avant les activités et les échéances</legend>' +
          ui.caseACocher('rappels_email', 'Par e-mail', pref.rappels_email) + ui.caseACocher('rappels_sms', 'Par SMS', pref.rappels_sms) + '</fieldset>' +
          '<button type="submit" class="btn btn-primary">' + ic('valider') + 'Enregistrer</button></form>', { icone: 'utilisateur' }) +
        ui.carte('Mon adhésion', '<div class="list">' +
          '<div class="list-item"><div class="list-main"><div class="list-sub">Numéro de membre</div><div class="list-title">' + esc(moi.numero || '') + '</div></div></div>' +
          '<div class="list-item"><div class="list-main"><div class="list-sub">Statut</div></div>' + ui.badgeStatut(moi.statut) + '</div>' +
          '<div class="list-item"><div class="list-main"><div class="list-sub">Poste</div><div class="list-title">' + esc(moi.poste || 'Membre') + '</div></div></div>' +
          '<div class="list-item"><div class="list-main"><div class="list-sub">Membre depuis</div><div class="list-title">' + esc(u.formatDate(moi.date_adhesion, 'long')) + '</div></div></div>' +
          '</div>', { icone: 'carte' }) +
      '</div>';
    },
    actions: {
      'imprimer-carte': function () { ui.imprimer(u.$('[data-zone="carte"]')); },
      'retirer-photo': async function (b, ctx) {
        if (!(await ui.confirmer({ titre: 'Retirer la photo', message: 'Votre photo sera remplacée par vos initiales.', bouton: 'Retirer' }))) return;
        majUtilisateur(await LG.api.profil.supprimerPhoto());
        ui.toast('Photo retirée.');
        ctx.rafraichir();
      }
    },
    changements: {
      photo: async function (champ, ctx) {
        var f = champ.files && champ.files[0];
        if (!f) return;
        if (f.type.indexOf('image/') !== 0) { ui.toast('Choisissez une image (JPG ou PNG).', 'danger'); return; }
        ui.toast('Envoi de la photo…', 'info');
        var image = await u.reduireImage(f, 400);                 // photo allégée avant l'envoi
        var fd = new FormData();
        fd.append('photo', image, 'photo.jpg');
        majUtilisateur(await LG.api.profil.photo(fd));
        ui.toast('Photo mise à jour.');
        ctx.rafraichir();
      }
    },
    formulaires: {
      infos: async function (d, form) {
        var erreurs = {};
        if (!d.nom) erreurs.nom = 'Le nom est obligatoire.';
        if (!d.prenoms) erreurs.prenoms = 'Les prénoms sont obligatoires.';
        if (!u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
        if (!u.telephoneValide(d.telephone)) erreurs.telephone = 'Numéro de téléphone invalide.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        var x = await LG.api.profil.modifier({ nom: d.nom, prenoms: d.prenoms, email: d.email, telephone: d.telephone, preferences: { rappels_email: d.rappels_email, rappels_sms: d.rappels_sms } });
        majUtilisateur(x);
        ui.toast('Vos informations sont enregistrées.');
      },
      'mot-de-passe': async function (d, form) {
        var erreurs = {};
        if (!d.ancien) erreurs.ancien = 'Saisissez votre mot de passe actuel.';
        if ((d.nouveau || '').length < C.MOT_DE_PASSE_MIN) erreurs.nouveau = 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.';
        else if (d.nouveau !== d.confirmation) erreurs.confirmation = 'Les deux mots de passe sont différents.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        await LG.api.profil.motDePasse({ ancien: d.ancien, nouveau: d.nouveau });
        var x = LG.session.utilisateur();             // le bandeau « mot de passe provisoire » disparaît
        x.mot_de_passe_provisoire = false;
        LG.session.majUtilisateur(x);
        form.reset();
        ui.toast('Mot de passe modifié.');
      }
    }
  };
})();
