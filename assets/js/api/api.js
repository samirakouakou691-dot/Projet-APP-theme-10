/* =====================================================================
   Le Grin · api.js
   Rôle : POINT D'ENTRÉE UNIQUE vers les données. Les pages n'appellent
   jamais fetch() directement : elles appellent LG.api.xxx().
   ---------------------------------------------------------------------
   POUR L'ÉQUIPE BACKEND :
   - Chaque fonction ci-dessous = une route (méthode + chemin).
     Le contrat détaillé (données envoyées / reçues) est dans docs/API.md.
   - Mode 'mock' (config.js) : la requête est traitée par le faux serveur
     (api/mock-server.js) qui imite exactement les réponses attendues.
   - Mode 'http' : vraie requête vers LG.config.apiBaseUrl + chemin.
   Conventions :
   - Corps et réponses en JSON (sauf envoi de fichier : multipart/form-data).
   - Jeton dans l'en-tête : Authorization: Bearer <jeton>
   - Succès : code 200/201, le corps contient directement la donnée.
   - Erreur : code 4xx/5xx avec { "message": "...", "erreurs": { "champ": "..." } }
   ===================================================================== */
window.LG = window.LG || {};

(function () {
  'use strict';

  // Erreur renvoyée par le serveur (statut HTTP, message, erreurs par champ)
  function ErreurApi(message, statut, erreurs) {
    this.name = 'ErreurApi';
    this.message = message || 'Une erreur est survenue.';
    this.statut = statut || 500;
    this.erreurs = erreurs || {};
  }
  ErreurApi.prototype = Object.create(Error.prototype);
  LG.ErreurApi = ErreurApi;

  // Envoie une requête (au faux serveur ou au vrai backend)
  async function appel(methode, chemin, donnees) {
    if (LG.config.apiMode === 'mock') {
      return LG.mockServeur.traiter(methode, chemin, donnees, LG.session.jeton());
    }
    var url = LG.config.apiBaseUrl.replace(/\/$/, '') + chemin;
    var options = { method: methode, headers: { Accept: 'application/json' } };
    var jeton = LG.session.jeton();
    if (jeton) options.headers.Authorization = 'Bearer ' + jeton;
    if (methode === 'GET' && donnees) {
      var qs = new URLSearchParams(Object.keys(donnees).reduce(function (o, k) {
        if (donnees[k] !== '' && donnees[k] != null) o[k] = donnees[k]; return o;
      }, {})).toString();
      if (qs) url += '?' + qs;
    } else if (donnees instanceof FormData) {
      options.body = donnees;                                   // le navigateur ajoute l'en-tête multipart
    } else if (donnees) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(donnees);
    }
    var reponse;
    try { reponse = await fetch(url, options); }
    catch (e) { throw new ErreurApi('Impossible de joindre le serveur. Vérifiez votre connexion internet.', 0); }
    var corps = null;
    var type = reponse.headers.get('Content-Type') || '';
    if (type.indexOf('application/json') !== -1) corps = await reponse.json().catch(function () { return null; });
    else if (reponse.ok) corps = await reponse.blob();          // téléchargement de fichier
    if (!reponse.ok) {
      throw new ErreurApi((corps && corps.message) || 'Erreur ' + reponse.status, reponse.status, corps && corps.erreurs);
    }
    return corps;
  }

  var get = function (c, d) { return appel('GET', c, d); };
  var post = function (c, d) { return appel('POST', c, d); };
  var put = function (c, d) { return appel('PUT', c, d); };
  var del = function (c) { return appel('DELETE', c); };

  LG.api = {
    appel: appel,

    /* ---------- Authentification ---------- */
    auth: {
      connexion: function (d) { return post('/auth/connexion', d); },              // { email, mot_de_passe }
      deconnexion: function () { return post('/auth/deconnexion'); },
      moi: function () { return get('/auth/moi'); },
      adhesion: function (d) { return post('/auth/adhesion', d); },                 // demande d'adhésion
      motDePasseOublie: function (d) { return post('/auth/mot-de-passe-oublie', d); },
      reinitialiser: function (d) { return post('/auth/reinitialiser', d); }        // { jeton, mot_de_passe }
    },

    /* ---------- Site public (sans connexion) ---------- */
    public: {
      parametres: function () { return get('/public/parametres'); },
      accueil: function () { return get('/public/accueil'); },
      activites: function () { return get('/public/activites'); },
      annonces: function () { return get('/public/annonces'); },
      contact: function (d) { return post('/public/contact', d); },
      verifier: function (numero) { return get('/public/verifier/' + encodeURIComponent(numero)); }
    },

    /* ---------- Commun aux comptes connectés ---------- */
    compteurs: function () { return get('/compteurs'); },
    profil: {
      modifier: function (d) { return put('/profil', d); },
      motDePasse: function (d) { return put('/profil/mot-de-passe', d); },           // { ancien, nouveau }
      photo: function (formData) { return post('/profil/photo', formData); },
      supprimerPhoto: function () { return del('/profil/photo'); }
    },

    /* ---------- Espace membre ---------- */
    moi: {
      cotisations: function () { return get('/moi/cotisations'); },
      paiements: function () { return get('/moi/paiements'); },
      payer: function (d) { return post('/moi/paiements', d); },                    // paiement Mobile Money
      messages: function () { return get('/moi/messages'); }
    },
    activites: {
      liste: function (filtres) { return get('/activites', filtres); },              // { periode: 'a_venir' | 'passees' | 'toutes' }
      inscrire: function (id) { return post('/activites/' + id + '/inscription'); },
      desinscrire: function (id) { return del('/activites/' + id + '/inscription'); },
      repondre: function (id, d) { return put('/activites/' + id + '/reponse', d); }, // { reponse, justification }
      creer: function (d) { return post('/activites', d); },
      modifier: function (id, d) { return put('/activites/' + id, d); },
      annuler: function (id, d) { return put('/activites/' + id + '/annuler', d); },
      supprimer: function (id) { return del('/activites/' + id); },
      inscrits: function (id) { return get('/activites/' + id + '/inscrits'); },
      presences: function (id, d) { return put('/activites/' + id + '/presences', d); } // { presences: [{ membre_id, presence }] }
    },
    annonces: {
      liste: function () { return get('/annonces'); },
      creer: function (d) { return post('/annonces', d); },
      modifier: function (id, d) { return put('/annonces/' + id, d); },
      supprimer: function (id) { return del('/annonces/' + id); }
    },
    comptesRendus: {
      liste: function () { return get('/comptes-rendus'); },
      creer: function (d) { return post('/comptes-rendus', d); },
      modifier: function (id, d) { return put('/comptes-rendus/' + id, d); },
      supprimer: function (id) { return del('/comptes-rendus/' + id); }
    },
    documents: {
      liste: function () { return get('/documents'); },
      ajouter: function (formData) { return post('/documents', formData); },
      supprimer: function (id) { return del('/documents/' + id); }
    },
    annuaire: function () { return get('/annuaire'); },
    notifications: {
      liste: function () { return get('/notifications'); },
      lue: function (id) { return put('/notifications/' + id + '/lue'); },
      toutLu: function () { return put('/notifications/tout-lu'); }
    },
    messages: {
      envoyer: function (d) { return post('/messages', d); },                        // membre -> administration
      liste: function (filtres) { return get('/messages', filtres); },
      repondre: function (id, d) { return put('/messages/' + id + '/reponse', d); },
      supprimer: function (id) { return del('/messages/' + id); }
    },
    sondages: {
      liste: function () { return get('/sondages'); },
      voter: function (id, d) { return post('/sondages/' + id + '/vote', d); },      // { option_id }
      creer: function (d) { return post('/sondages', d); },
      fermer: function (id) { return put('/sondages/' + id + '/fermer'); },
      supprimer: function (id) { return del('/sondages/' + id); }
    },

    /* ---------- Administration ---------- */
    admin: {
      tableauDeBord: function () { return get('/admin/tableau-de-bord'); }
    },
    membres: {
      liste: function (filtres) { return get('/membres', filtres); },                // { q, statut, groupe }
      detail: function (id) { return get('/membres/' + id); },
      creer: function (d) { return post('/membres', d); },
      modifier: function (id, d) { return put('/membres/' + id, d); },
      statut: function (id, d) { return put('/membres/' + id + '/statut', d); },     // { statut, motif }
      motDePasseProvisoire: function (id) { return post('/membres/' + id + '/mot-de-passe'); },
      supprimer: function (id) { return del('/membres/' + id); }
    },
    groupes: {
      liste: function () { return get('/groupes'); },
      creer: function (d) { return post('/groupes', d); },
      modifier: function (id, d) { return put('/groupes/' + id, d); },
      supprimer: function (id) { return del('/groupes/' + id); }
    },
    cotisations: {
      liste: function () { return get('/cotisations'); },
      creer: function (d) { return post('/cotisations', d); },
      modifier: function (id, d) { return put('/cotisations/' + id, d); },
      supprimer: function (id) { return del('/cotisations/' + id); }
    },
    paiements: {
      liste: function (filtres) { return get('/paiements', filtres); },
      enregistrer: function (d) { return post('/paiements', d); },
      supprimer: function (id) { return del('/paiements/' + id); }
    },
    impayes: function () { return get('/impayes'); },
    relances: function (d) { return post('/relances', d); },                          // { elements: [{ membre_id, cotisation_id }], canal }
    operations: {
      liste: function (filtres) { return get('/operations', filtres); },
      creer: function (d) { return post('/operations', d); },
      modifier: function (id, d) { return put('/operations/' + id, d); },
      supprimer: function (id) { return del('/operations/' + id); }
    },
    bilan: function (annee) { return get('/finances/bilan', { annee: annee }); },
    reunions: {
      liste: function () { return get('/reunions'); },
      creer: function (d) { return post('/reunions', d); },
      modifier: function (id, d) { return put('/reunions/' + id, d); },
      supprimer: function (id) { return del('/reunions/' + id); },
      convoquer: function (id, d) { return post('/reunions/' + id + '/convoquer', d); }
    },
    taches: {
      liste: function () { return get('/taches'); },
      creer: function (d) { return post('/taches', d); },
      modifier: function (id, d) { return put('/taches/' + id, d); },
      supprimer: function (id) { return del('/taches/' + id); }
    },
    envois: {
      liste: function () { return get('/envois'); },
      envoyer: function (d) { return post('/envois', d); }                           // { canal, cible: { type, id }, sujet, message }
    },
    comptes: {
      liste: function () { return get('/comptes'); },
      creer: function (d) { return post('/comptes', d); },
      permissions: function (id, d) { return put('/comptes/' + id + '/permissions', d); },
      motDePasseProvisoire: function (id) { return post('/comptes/' + id + '/mot-de-passe'); },
      supprimer: function (id) { return del('/comptes/' + id); }
    },
    parametres: {
      modifier: function (d) { return put('/parametres', d); },
      logo: function (formData) { return post('/parametres/logo', formData); },
      supprimerLogo: function () { return del('/parametres/logo'); }
    },
    sauvegardes: {
      liste: function () { return get('/sauvegardes'); },
      creer: function () { return post('/sauvegardes'); },
      restaurer: function (id) { return post('/sauvegardes/' + id + '/restaurer'); },
      telecharger: function (id) { return get('/sauvegardes/' + id + '/telecharger'); }
    },
    journal: function (filtres) { return get('/journal', filtres); },
    demo: {
      reinitialiser: function () { return post('/demo/reinitialiser'); }             // mode démo uniquement
    }
  };
})();
