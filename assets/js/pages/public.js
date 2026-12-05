/* =====================================================================
   Le Grin · pages/public.js
   Rôle : pages du site public (index.html), accessibles sans compte.
   #/accueil · #/activites · #/actualites · #/adherer · #/contact
   #/connexion · #/mot-de-passe-oublie · #/reinitialiser · #/verifier
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var C = LG.constantes;

  /* ---------- Petits blocs partagés ---------- */
  function enTetePage(titre, sousTitre) {
    return '<section class="page-hero"><div class="container"><h1>' + esc(titre) + '</h1>' + (sousTitre ? '<p>' + esc(sousTitre) + '</p>' : '') + '</div></section>';
  }
  function carteActivite(a, compacte) {
    var lieu = ic('lieu', 'ico-sm') + esc(a.lieu) + (a.heure ? ' · ' + esc(u.formatHeure(a.heure)) : '');
    if (compacte) {
      return '<div class="list-item">' + ui.dateBloc(a.date) + '<div class="list-main"><div class="list-title">' + esc(a.titre) + '</div><div class="list-sub row">' + lieu + '</div></div></div>';
    }
    var places = a.passee ? ui.badge('Terminée', 'neutral') : (a.places_restantes > 0 ? ui.badge(u.pluriel(a.places_restantes, 'place restante', 'places restantes'), a.places_restantes <= 5 ? 'warning' : 'success') : ui.badge('Complet', 'danger'));
    return '<article class="card stack-s"><div class="row">' + ui.dateBloc(a.date) + '<div class="list-main"><h3>' + esc(a.titre) + '</h3><div class="list-sub">' + esc(u.formatDate(a.date, 'long')) + '</div></div></div>' +
      '<p class="text-muted text-small">' + esc(a.description) + '</p>' +
      '<div class="row-between"><span class="row text-small text-muted">' + lieu + '</span>' + places + '</div>' +
      (a.passee ? '' : '<a class="btn btn-outline btn-sm" href="membre.html#/activites">' + ic('valider', 'ico-sm') + 'S’inscrire depuis mon espace</a>') + '</article>';
  }
  function carteAnnonce(a) {
    return '<article class="card stack-s"><span class="text-xs text-muted">' + esc(u.formatDate(a.date, 'long')) + '</span><h3>' + esc(a.titre) + '</h3><p class="text-muted pre-line">' + esc(a.texte) + '</p></article>';
  }
  // Redirection après connexion : seulement vers nos propres pages (évite les redirections piégées)
  function retourAutorise(retour) { return /^(membre|admin)\.html(#\/[\w\-?=&%]*)?$/.test(retour || '') ? retour : null; }

  /* =================================================================
     ACCUEIL
     ================================================================= */
  var accueil = {
    titre: 'Accueil',
    rendu: async function () {
      var d = await LG.api.public.accueil();
      var p = d.parametres;
      var prochaines = d.activites.length
        ? '<div class="list">' + d.activites.map(function (a) { return carteActivite(a, true); }).join('') + '</div>'
        : '<p class="text-small">Le programme des prochaines activités arrive bientôt.</p>';
      var fonctions = [
        ['portefeuille', 'Cotisations en ligne', 'Payez par Orange Money, MTN MoMo, Moov Money ou Wave et recevez votre reçu immédiatement.', 'accent'],
        ['calendrier', 'Activités et présences', 'Inscrivez-vous aux activités, signalez une absence, retrouvez vos participations.', 'primary'],
        ['megaphone', 'Infos et votes', 'Annonces, comptes rendus, documents officiels et sondages au même endroit.', 'success'],
        ['carte', 'Carte de membre', 'Une carte numérique avec QR code, vérifiable par tous les partenaires.', 'warning']
      ];
      return '' +
        '<section class="hero"><div class="container">' +
          '<div><span class="eyebrow">' + ic('etoile', 'ico-sm') + esc(p.slogan || 'Association étudiante') + '</span>' +
            '<h1>Bienvenue ' + esc(u.prepNom('à', p.nom)[0]) + '<em>' + esc(u.prepNom('à', p.nom)[1]) + '</em></h1>' +
            '<p class="hero-lead">' + esc(p.mission) + '</p>' +
            '<div class="hero-actions"><a class="btn btn-accent btn-lg" href="#/adherer">' + ic('ajoutUtilisateur') + 'Devenir membre</a>' +
            '<a class="btn btn-light btn-lg" href="#/connexion">' + ic('cadenas') + 'Espace membre</a></div></div>' +
          '<div class="hero-panel"><h3>Prochaines activités</h3>' + prochaines +
            '<a class="btn btn-light btn-sm mt-2" href="#/activites">Tout le programme ' + ic('droite', 'ico-sm') + '</a></div>' +
        '</div></section>' +
        '<div class="container keyfigures"><div class="stats">' +
          ui.stat({ libelle: 'Membres actifs', valeur: d.chiffres.membres, icone: 'utilisateurs', ton: 'primary' }) +
          ui.stat({ libelle: 'Activités organisées', valeur: d.chiffres.activites, icone: 'calendrier', ton: 'accent' }) +
          ui.stat({ libelle: 'Commissions', valeur: d.chiffres.commissions, icone: 'calques', ton: 'success' }) +
          ui.stat({ libelle: 'Années d’existence', valeur: d.chiffres.annees, icone: 'trophee', ton: 'warning' }) +
        '</div></div>' +
        '<section class="section"><div class="container">' +
          '<div class="section-head is-center"><span class="eyebrow">Votre espace membre</span><h2>Toute la vie de l’association dans votre poche</h2><p>Une plateforme pensée d’abord pour le téléphone : simple, rapide et utilisable même avec une petite connexion.</p></div>' +
          '<div class="grid-3">' + fonctions.map(function (f) {
            return '<div class="card feature"><div class="stat-icon tone-' + f[3] + '">' + ic(f[0]) + '</div><h3>' + esc(f[1]) + '</h3><p>' + esc(f[2]) + '</p></div>';
          }).join('') + '</div>' +
        '</div></section>' +
        '<section class="section section-alt"><div class="container">' +
          '<div class="row-between mb-3"><div class="section-head mt-0 mb-1"><span class="eyebrow">Actualités</span><h2>Les dernières nouvelles</h2></div><a class="btn btn-outline" href="#/actualites">Toutes les actualités</a></div>' +
          (d.annonces.length ? '<div class="grid-3">' + d.annonces.map(carteAnnonce).join('') + '</div>' : ui.vide('Aucune actualité pour le moment.', 'megaphone')) +
        '</div></section>' +
        (d.bureau.length ? '<section class="section"><div class="container"><div class="section-head is-center"><span class="eyebrow">Le bureau</span><h2>Les membres du bureau</h2><p>Élus en assemblée générale pour l’année ' + esc(p.annee) + '.</p></div>' +
          '<div class="grid-3">' + d.bureau.map(function (b) {
            return '<div class="card person">' + ui.avatar(b, 'lg') + '<h3>' + esc(u.nomComplet(b)) + '</h3><span class="badge badge-info">' + esc(b.poste) + '</span></div>';
          }).join('') + '</div></div></section>' : '') +
        '<section class="section section-alt"><div class="container"><div class="cta-band"><div><h2>Prêt(e) à nous rejoindre ?</h2><p>La demande prend deux minutes. Le bureau vous répond sous 48 heures.</p></div>' +
          '<a class="btn btn-primary btn-lg" href="#/adherer">' + ic('ajoutUtilisateur') + 'Faire ma demande d’adhésion</a></div></div></section>';
    }
  };

  /* =================================================================
     ACTIVITÉS ET ACTUALITÉS
     ================================================================= */
  var activites = {
    titre: 'Activités',
    rendu: async function () {
      var d = await LG.api.public.activites();
      return enTetePage('Nos activités', 'Le programme de l’association : inscrivez-vous depuis votre espace membre.') +
        '<section class="section"><div class="container stack-l">' +
          '<div><h2 class="mb-2">À venir</h2>' + (d.a_venir.length ? '<div class="grid-3">' + d.a_venir.map(function (a) { return carteActivite(a); }).join('') + '</div>' : ui.vide('Aucune activité programmée pour le moment.', 'calendrier')) + '</div>' +
          (d.passees.length ? '<div><h2 class="mb-2">Déjà réalisées</h2><div class="grid-3">' + d.passees.map(function (a) { return carteActivite(a); }).join('') + '</div></div>' : '') +
        '</div></section>';
    }
  };

  var actualites = {
    titre: 'Actualités',
    rendu: async function () {
      var liste = await LG.api.public.annonces();
      return enTetePage('Actualités', 'Les annonces publiques de l’association.') +
        '<section class="section"><div class="container">' + (liste.length ? '<div class="grid-2">' + liste.map(carteAnnonce).join('') + '</div>' : ui.vide('Aucune actualité pour le moment.', 'megaphone')) + '</div></section>';
    }
  };

  /* =================================================================
     ADHÉSION
     ================================================================= */
  var adherer = {
    titre: 'Adhérer',
    rendu: function () {
      var etapes = [['Envoyez votre demande', 'Le formulaire ci-contre, en deux minutes.'], ['Validation par le bureau', 'Sous 48 heures, vous recevez un message.'], ['Réglez votre cotisation', 'Par Mobile Money depuis votre espace.']];
      return '<section class="auth"><div class="container"><div class="auth-grid">' +
        '<div class="auth-side"><span class="eyebrow">Adhésion ' + esc((LG.parametres || {}).annee || '') + '</span><h2>Rejoignez ' + esc((LG.parametres || {}).nom || 'l’association') + '</h2>' +
          '<p>Participez aux activités, rencontrez d’autres étudiants et engagez-vous dans des projets utiles.</p>' +
          '<div class="stack-s">' + etapes.map(function (e, i) {
            return '<div class="row"><span class="count">' + (i + 1) + '</span><div><b>' + esc(e[0]) + '</b><br><small>' + esc(e[1]) + '</small></div></div>';
          }).join('') + '</div></div>' +
        '<div class="auth-form"><h2 class="mb-1">Demande d’adhésion</h2><p class="text-muted text-small mb-3">Les champs marqués d’un * sont obligatoires.</p>' +
          '<form class="form" data-form="adhesion" novalidate><div class="form-grid">' +
            ui.champ({ nom: 'nom', label: 'Nom', requis: true, autocomplete: 'family-name', placeholder: 'Ex. Konaté' }) +
            ui.champ({ nom: 'prenoms', label: 'Prénoms', requis: true, autocomplete: 'given-name', placeholder: 'Ex. Awa' }) +
            ui.champ({ nom: 'email', type: 'email', label: 'E-mail', requis: true, autocomplete: 'email', placeholder: 'vous@exemple.ci' }) +
            ui.champ({ nom: 'telephone', type: 'tel', label: 'Téléphone', requis: true, autocomplete: 'tel', placeholder: '07 00 00 00 00', attrs: 'inputmode="tel"' }) +
            ui.champ({ nom: 'mot_de_passe', type: 'password', label: 'Mot de passe', requis: true, autocomplete: 'new-password', aide: C.MOT_DE_PASSE_MIN + ' caractères minimum.' }) +
            ui.champ({ nom: 'confirmation', type: 'password', label: 'Confirmer le mot de passe', requis: true, autocomplete: 'new-password' }) +
            ui.champ({ nom: 'motivation', type: 'textarea', label: 'Pourquoi souhaitez-vous nous rejoindre ?', plein: true, lignes: 3, placeholder: 'Facultatif' }) +
          '</div>' +
          '<div class="field">' + ui.caseACocher('reglement', 'J’ai lu et j’accepte le règlement intérieur de l’association.') + '<span class="field-error"></span></div>' +
          '<button type="submit" class="btn btn-primary btn-lg btn-block">' + ic('envoyer') + 'Envoyer ma demande</button>' +
          '<p class="text-small text-center">Déjà membre ? <a href="#/connexion">Se connecter</a></p></form></div>' +
      '</div></div></section>';
    },
    formulaires: {
      adhesion: async function (d, form) {
        var erreurs = {};
        if (!d.nom) erreurs.nom = 'Le nom est obligatoire.';
        if (!d.prenoms) erreurs.prenoms = 'Les prénoms sont obligatoires.';
        if (!u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
        if (!u.telephoneValide(d.telephone)) erreurs.telephone = 'Numéro de téléphone invalide.';
        if ((d.mot_de_passe || '').length < C.MOT_DE_PASSE_MIN) erreurs.mot_de_passe = 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.';
        else if (d.mot_de_passe !== d.confirmation) erreurs.confirmation = 'Les deux mots de passe sont différents.';
        if (!d.reglement) erreurs.reglement = 'Vous devez accepter le règlement intérieur.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        var r = await LG.api.auth.adhesion({ nom: d.nom, prenoms: d.prenoms, email: d.email, telephone: d.telephone, mot_de_passe: d.mot_de_passe, motivation: d.motivation });
        form.closest('.auth-form').innerHTML = '<div class="empty">' + ic('valideRond') + '<h2>Demande envoyée !</h2><p>' + esc(r.message) + '</p>' +
          '<p class="text-small">Vous pourrez vous connecter avec votre e-mail dès que votre adhésion sera validée.</p><a class="btn btn-primary mt-2" href="#/accueil">Retour à l’accueil</a></div>';
      }
    }
  };

  /* =================================================================
     CONTACT
     ================================================================= */
  var contact = {
    titre: 'Contact',
    rendu: function () {
      var p = LG.parametres || {};
      var wa = String(p.telephone || '').replace(/\D/g, '');
      return enTetePage('Nous contacter', 'Une question, une proposition de partenariat ? Écrivez-nous.') +
        '<section class="section"><div class="container grid-2">' +
          ui.carte('Envoyer un message', '<form class="form" data-form="contact" novalidate><div class="form-grid">' +
            ui.champ({ nom: 'nom', label: 'Nom complet', requis: true, autocomplete: 'name' }) +
            ui.champ({ nom: 'email', type: 'email', label: 'E-mail', requis: true, autocomplete: 'email' }) +
            ui.champ({ nom: 'telephone', type: 'tel', label: 'Téléphone', autocomplete: 'tel', attrs: 'inputmode="tel"' }) +
            ui.champ({ nom: 'sujet', label: 'Sujet', requis: true, placeholder: 'Ex. Partenariat' }) +
            ui.champ({ nom: 'message', type: 'textarea', label: 'Message', requis: true, plein: true, lignes: 5 }) +
          '</div><button type="submit" class="btn btn-primary">' + ic('envoyer') + 'Envoyer</button></form>', { icone: 'mail' }) +
          ui.carte('Coordonnées', '<div class="list">' +
            '<div class="list-item"><span class="stat-icon tone-primary">' + ic('mail') + '</span><div class="list-main"><div class="list-sub">E-mail</div><a class="list-title" href="mailto:' + esc(p.email) + '">' + esc(p.email) + '</a></div></div>' +
            '<div class="list-item"><span class="stat-icon tone-accent">' + ic('telephone') + '</span><div class="list-main"><div class="list-sub">Téléphone</div><a class="list-title" href="tel:' + esc(wa) + '">' + esc(p.telephone) + '</a></div></div>' +
            '<div class="list-item"><span class="stat-icon tone-success">' + ic('lieu') + '</span><div class="list-main"><div class="list-sub">Adresse</div><div class="list-title">' + esc(p.adresse) + '</div></div></div>' +
          '</div><a class="btn btn-success mt-3" href="' + esc(ui.lienWhatsApp('Bonjour, je vous contacte depuis le site ' + (p.nom ? u.prepNom('de', p.nom).join('') : 'de l’association') + '.', wa)) + '" target="_blank" rel="noopener">' + ic('message') + 'Écrire sur WhatsApp</a>', { icone: 'info' }) +
        '</div></section>';
    },
    formulaires: {
      contact: async function (d, form) {
        var erreurs = {};
        if (!d.nom) erreurs.nom = 'Votre nom est obligatoire.';
        if (!u.emailValide(d.email)) erreurs.email = 'Adresse e-mail invalide.';
        if (!d.sujet) erreurs.sujet = 'Indiquez un sujet.';
        if ((d.message || '').length < 10) erreurs.message = 'Votre message est trop court (10 caractères minimum).';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        var r = await LG.api.public.contact(d);
        form.reset();
        ui.toast(r.message);
      }
    }
  };

  /* =================================================================
     CONNEXION ET MOT DE PASSE
     ================================================================= */
  var COMPTES_DEMO = [
    { libelle: 'Membre', email: 'membre@club.ci', mdp: 'membre123', detail: 'Aya, membre simple' },
    { libelle: 'Trésorière (bureau)', email: 'mariam@club.ci', mdp: 'mariam123', detail: 'Espace membre + finances' },
    { libelle: 'Administrateur', email: 'admin@club.ci', mdp: 'admin123', detail: 'Tous les droits' }
  ];

  var connexion = {
    titre: 'Connexion',
    rendu: function (ctx) {
      var deja = LG.session.utilisateur();
      var demo = LG.config.afficherComptesDemo && u.modeDemo() ? '<div class="demo-box"><b>Comptes de démonstration</b>' + COMPTES_DEMO.map(function (c, i) {
        return '<div class="demo-account"><div><b>' + esc(c.libelle) + '</b><small>' + esc(c.email) + ' · ' + esc(c.mdp) + '</small></div><button type="button" class="btn btn-light btn-sm" data-action="remplir" data-i="' + i + '">Utiliser</button></div>';
      }).join('') + '</div>' : '';
      return '<section class="auth"><div class="container"><div class="auth-grid">' +
        '<div class="auth-side"><span class="eyebrow">Espace sécurisé</span><h2>Membres et bureau</h2>' +
          '<p>Une seule connexion : chacun arrive automatiquement dans son espace (membre, bureau ou administration).</p>' + demo + '</div>' +
        '<div class="auth-form">' +
          (deja ? ui.alerte('Vous êtes déjà connecté(e) en tant que ' + u.nomComplet(deja) + '.', 'info', '<a class="btn btn-primary btn-sm" href="' + LG.session.pageEspace(deja) + '">Aller à mon espace</a>') + '<div class="mt-3"></div>' : '') +
          '<h2 class="mb-1">Connexion</h2><p class="text-muted text-small mb-3">Entrez l’e-mail et le mot de passe de votre compte.</p>' +
          '<form class="form" data-form="connexion" novalidate>' +
            ui.champ({ nom: 'email', type: 'email', label: 'E-mail', requis: true, autocomplete: 'username', placeholder: 'vous@exemple.ci', attrs: 'inputmode="email"' }) +
            ui.champ({ nom: 'mot_de_passe', type: 'password', label: 'Mot de passe', requis: true, autocomplete: 'current-password' }) +
            '<div class="row-between">' + ui.caseACocher('se_souvenir', 'Se souvenir de moi') + '<a class="text-small" href="#/mot-de-passe-oublie">Mot de passe oublié ?</a></div>' +
            '<div class="alert alert-danger" data-zone="erreur" hidden>' + ic('erreur') + '<span class="alert-text"></span></div>' +
            '<button type="submit" class="btn btn-primary btn-lg btn-block">' + ic('cadenas') + 'Se connecter</button>' +
            '<p class="text-small text-center">Pas encore membre ? <a href="#/adherer">Faire une demande d’adhésion</a></p>' +
          '</form></div>' +
      '</div></div></section>';
    },
    actions: {
      remplir: function (b) {
        var c = COMPTES_DEMO[Number(b.dataset.i)];
        var form = u.$('form[data-form="connexion"]');
        form.email.value = c.email; form.mot_de_passe.value = c.mdp;
        form.querySelector('[type="submit"]').focus();
        if (window.matchMedia('(max-width: 820px)').matches) form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    },
    formulaires: {
      connexion: async function (d, form, ctx) {
        var zone = form.querySelector('[data-zone="erreur"]');
        zone.hidden = true;
        var erreurs = {};
        if (!u.emailValide(d.email)) erreurs.email = 'Saisissez une adresse e-mail valide.';
        if (!d.mot_de_passe) erreurs.mot_de_passe = 'Saisissez votre mot de passe.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return; }
        try {
          var r = await LG.api.auth.connexion({ email: d.email, mot_de_passe: d.mot_de_passe });
          LG.session.enregistrer(r.jeton, r.utilisateur, d.se_souvenir);
          var retour = retourAutorise(ctx.params.retour);
          var cible = LG.session.pageEspace(r.utilisateur);
          if (retour && retour.indexOf(cible.split('.')[0]) === 0) cible = retour;   // retour seulement vers son propre espace
          else if (retour && retour.indexOf('admin.html') === 0 && r.utilisateur.permissions.length) cible = retour;
          location.href = cible;
        } catch (err) {
          zone.querySelector('.alert-text').textContent = ui.messageErreur(err);
          zone.hidden = false;
          form.mot_de_passe.value = '';
          form.mot_de_passe.focus();
        }
      }
    }
  };

  var oublie = {
    titre: 'Mot de passe oublié',
    rendu: function () {
      return '<section class="auth"><div class="container"><div class="card card-flat mx-auto-sm stack">' +
        '<div><h2>Mot de passe oublié</h2><p class="text-muted text-small mt-1">Indiquez l’e-mail de votre compte : nous vous enverrons un lien pour choisir un nouveau mot de passe.</p></div>' +
        '<form class="form" data-form="oublie" novalidate>' + ui.champ({ nom: 'email', type: 'email', label: 'E-mail', requis: true, autocomplete: 'email', attrs: 'inputmode="email"' }) +
        '<button type="submit" class="btn btn-primary btn-block">' + ic('envoyer') + 'Recevoir le lien</button></form>' +
        '<div data-zone="resultat"></div><a class="text-small" href="#/connexion">' + ic('gauche', 'ico-sm') + ' Retour à la connexion</a></div></div></section>';
    },
    formulaires: {
      oublie: async function (d, form) {
        if (!u.emailValide(d.email)) { u.afficherErreurs(form, { email: 'Adresse e-mail invalide.' }); return; }
        var r = await LG.api.auth.motDePasseOublie({ email: d.email });
        var zone = u.$('[data-zone="resultat"]');
        zone.innerHTML = ui.alerte(r.message, 'success') + (r.lien_demo ? '<div class="alert alert-info mt-2">' + ic('info') + '<span class="alert-text">Mode démonstration : aucun e-mail n’est réellement envoyé.</span><a class="btn btn-primary btn-sm" href="' + esc(r.lien_demo) + '">Ouvrir le lien</a></div>' : '');
        form.reset();
      }
    }
  };

  var reinitialiser = {
    titre: 'Nouveau mot de passe',
    rendu: function (ctx) {
      if (!ctx.params.jeton) return '<section class="auth"><div class="container"><div class="card mx-auto-sm">' + ui.vide('Lien incomplet. Refaites une demande de réinitialisation.', 'alerte', '<a class="btn btn-primary" href="#/mot-de-passe-oublie">Nouvelle demande</a>') + '</div></div></section>';
      return '<section class="auth"><div class="container"><div class="card card-flat mx-auto-sm stack"><h2>Choisir un nouveau mot de passe</h2>' +
        '<form class="form" data-form="reinit" novalidate>' +
          ui.champ({ nom: 'mot_de_passe', type: 'password', label: 'Nouveau mot de passe', requis: true, autocomplete: 'new-password', aide: C.MOT_DE_PASSE_MIN + ' caractères minimum.' }) +
          ui.champ({ nom: 'confirmation', type: 'password', label: 'Confirmer', requis: true, autocomplete: 'new-password' }) +
          '<button type="submit" class="btn btn-primary btn-block">Enregistrer</button></form></div></div></section>';
    },
    formulaires: {
      reinit: async function (d, form, ctx) {
        if ((d.mot_de_passe || '').length < C.MOT_DE_PASSE_MIN) { u.afficherErreurs(form, { mot_de_passe: 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.' }); return; }
        if (d.mot_de_passe !== d.confirmation) { u.afficherErreurs(form, { confirmation: 'Les deux mots de passe sont différents.' }); return; }
        var r = await LG.api.auth.reinitialiser({ jeton: ctx.params.jeton, mot_de_passe: d.mot_de_passe });
        ui.toast(r.message);
        ctx.naviguer('connexion');
      }
    }
  };

  /* =================================================================
     VÉRIFICATION D'UNE CARTE DE MEMBRE (cible du QR code)
     ================================================================= */
  var verifier = {
    titre: 'Vérifier une carte',
    rendu: async function (ctx) {
      var numero = ctx.params.numero || '';
      var resultat = '';
      if (numero) {
        try {
          var c = await LG.api.public.verifier(numero);
          resultat = '<div class="card ' + (c.valide ? 'card-highlight' : '') + ' stack-s mt-3"><div class="row">' + ui.avatar(c, 'lg') + '<div class="list-main"><h3>' + esc(u.nomComplet(c)) + '</h3><div class="list-sub">' + esc(c.numero) + ' · ' + esc(c.poste || 'Membre') + '</div></div></div>' +
            (c.valide ? ui.alerte('Carte valide : membre actif pour l’année ' + c.annee + '.', 'success', '', 'valideRond') : ui.alerte('Carte non valide : ce compte n’est pas actif (' + (C.STATUTS[c.statut] || {}).libelle + ').', 'danger')) +
            '<p class="text-small text-muted">Membre depuis le ' + esc(u.formatDate(c.date_adhesion)) + '</p></div>';
        } catch (err) {
          resultat = '<div class="mt-3">' + ui.alerte(ui.messageErreur(err), 'danger') + '</div>';
        }
      }
      return '<section class="auth"><div class="container"><div class="card card-flat mx-auto-sm"><h2>Vérifier une carte de membre</h2>' +
        '<p class="text-muted text-small mt-1 mb-2">Scannez le QR code de la carte ou saisissez son numéro.</p>' +
        '<form class="row" data-form="verifier"><div class="search-wrap">' + ic('qr') + '<input class="input input-search" name="numero" value="' + esc(numero) + '" placeholder="ADH-0001" aria-label="Numéro de membre"></div><button class="btn btn-primary" type="submit">Vérifier</button></form>' +
        resultat + '</div></div></section>';
    },
    formulaires: { verifier: function (d, form, ctx) { ctx.naviguer('verifier', { numero: d.numero }); } }
  };

  LG.pages.public = {
    accueil: accueil, activites: activites, actualites: actualites, adherer: adherer, contact: contact,
    connexion: connexion, 'mot-de-passe-oublie': oublie, reinitialiser: reinitialiser, verifier: verifier
  };

  /* =================================================================
     DÉMARRAGE DU SITE PUBLIC
     ================================================================= */
  async function demarrer() {
    try { LG.parametres = await LG.api.public.parametres(); } catch (e) { LG.parametres = { nom: 'Le Grin', devise: 'FCFA' }; }
    var p = LG.parametres;
    u.$$('[data-param="nom"]').forEach(function (el) { el.textContent = p.nom; });
    u.$$('[data-param="mission"]').forEach(function (el) { el.textContent = p.mission || ''; });
    u.$$('[data-param="email"]').forEach(function (el) { el.textContent = p.email || ''; el.href = 'mailto:' + (p.email || ''); });
    u.$$('[data-param="telephone"]').forEach(function (el) { el.textContent = p.telephone || ''; el.href = 'tel:' + String(p.telephone || '').replace(/\s/g, ''); });
    u.$$('[data-param="adresse"]').forEach(function (el) { el.textContent = p.adresse || ''; });
    u.$$('[data-param="annee"]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
    u.$$('.brand-mark').forEach(function (el) { el.innerHTML = p.logo ? '<img src="' + esc(p.logo) + '" alt="">' : LG.logoSVG(); });
    // Bouton du haut : « Connexion » ou « Mon espace » si déjà connecté
    var deja = LG.session.utilisateur();
    var b = u.$('#btn-espace');
    if (deja && b) { b.href = LG.session.pageEspace(deja); b.querySelector('.btn-connexion-text').textContent = 'Mon espace'; }
    // Menu mobile
    var nav = u.$('#site-nav'), toggle = u.$('#nav-toggle');
    toggle.addEventListener('click', function () { var ouvert = nav.classList.toggle('is-open'); toggle.setAttribute('aria-expanded', String(ouvert)); toggle.innerHTML = ic(ouvert ? 'fermer' : 'menu'); });
    nav.addEventListener('click', function (e) { if (e.target.closest('a')) { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.innerHTML = ic('menu'); } });
    LG.ui.initTheme();
    LG.router.demarrer({
      pages: LG.pages.public, defaut: 'accueil', conteneur: u.$('#contenu'),
      avant: function (id) {
        u.$$('#site-nav a').forEach(function (a) { if (a.dataset.nav === id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      }
    });
  }
  if (document.getElementById('site-public')) demarrer();
})();
