/* =====================================================================
   Le Grin · Espace d'administration · Mon compte
   Rôle : chaque personne connectée à l'administration modifie ici ses
   coordonnées et son mot de passe. Indispensable pour les comptes
   « administrateur », qui n'ont pas d'espace membre (donc pas de page
   « Mon profil »).
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.admin = LG.pages.admin || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var C = LG.constantes;

  // Met à jour la session et le nom affiché en bas du menu
  function majUtilisateur(x) {
    LG.session.majUtilisateur(x);
    var zone = u.$('.sidebar-user');
    if (zone) zone.innerHTML = ui.avatar(x, 'sm') + '<div><b>' + esc(u.nomComplet(x)) + '</b><small>' + esc(x.role === 'admin' ? 'Administrateur' : (x.poste || 'Membre')) + '</small></div>';
  }

  LG.pages.admin['mon-compte'] = {
    titre: 'Mon compte',
    rendu: async function () {
      var moi = LG.session.utilisateur();
      return '<div class="grid-2">' +
        // Coordonnées : l'e-mail est l'identifiant de connexion
        ui.carte('Mes informations', '<form class="form" data-form="infos" novalidate>' +
          ui.champ({ nom: 'nom', label: 'Nom', valeur: moi.nom, requis: true, autocomplete: 'family-name' }) +
          ui.champ({ nom: 'prenoms', label: 'Prénoms', valeur: moi.prenoms, requis: moi.role === 'membre', autocomplete: 'given-name' }) +
          ui.champ({ nom: 'email', type: 'email', label: 'E-mail', valeur: moi.email, requis: true, autocomplete: 'email', attrs: 'inputmode="email"', aide: 'C’est votre identifiant de connexion.' }) +
          ui.champ({ nom: 'telephone', type: 'tel', label: 'Téléphone', valeur: moi.telephone, autocomplete: 'tel', attrs: 'inputmode="tel"' }) +
          '<button type="submit" class="btn btn-primary">' + ic('valider') + 'Enregistrer</button></form>', { icone: 'utilisateur' }) +
        // Mot de passe : l'ancien est demandé, pour qu'un téléphone resté ouvert ne suffise pas
        ui.carte('Changer mon mot de passe', '<form class="form" data-form="mot-de-passe" novalidate>' +
          ui.champ({ nom: 'ancien', type: 'password', label: 'Mot de passe actuel', requis: true, autocomplete: 'current-password' }) +
          ui.champ({ nom: 'nouveau', type: 'password', label: 'Nouveau mot de passe', requis: true, autocomplete: 'new-password', aide: C.MOT_DE_PASSE_MIN + ' caractères minimum. Mélangez lettres et chiffres.' }) +
          ui.champ({ nom: 'confirmation', type: 'password', label: 'Confirmer le nouveau mot de passe', requis: true, autocomplete: 'new-password' }) +
          '<button type="submit" class="btn btn-primary">' + ic('cle') + 'Modifier le mot de passe</button></form>', { icone: 'cadenas' }) +
      '</div>';
    },
    formulaires: {
      infos: async function (d, form) {
        var moi = LG.session.utilisateur();
        var erreurs = {};
        if (!d.nom) erreurs.nom = 'Le nom est obligatoire.';
        if (moi.role === 'membre' && !d.prenoms) erreurs.prenoms = 'Les prénoms sont obligatoires.';
        if (!u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
        if (d.telephone && !u.telephoneValide(d.telephone)) erreurs.telephone = 'Numéro de téléphone invalide.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        majUtilisateur(await LG.api.profil.modifier({ nom: d.nom, prenoms: d.prenoms, email: d.email, telephone: d.telephone }));
        ui.toast('Vos informations sont enregistrées.');
      },
      'mot-de-passe': async function (d, form) {
        var erreurs = {};
        if (!d.ancien) erreurs.ancien = 'Saisissez votre mot de passe actuel.';
        if ((d.nouveau || '').length < C.MOT_DE_PASSE_MIN) erreurs.nouveau = 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.';
        else if (d.nouveau !== d.confirmation) erreurs.confirmation = 'Les deux mots de passe sont différents.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        await LG.api.profil.motDePasse({ ancien: d.ancien, nouveau: d.nouveau });
        // Le mot de passe n'est plus provisoire : le bandeau d'avertissement disparaît
        var x = LG.session.utilisateur();
        x.mot_de_passe_provisoire = false;
        LG.session.majUtilisateur(x);
        form.reset();
        ui.toast('Mot de passe modifié.');
      }
    }
  };
})();
