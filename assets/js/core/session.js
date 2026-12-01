/* =====================================================================
   ClubHub · session.js
   Rôle : garder la session de l'utilisateur connecté (jeton + profil)
   et protéger les espaces privés.
   - « Se souvenir de moi » coché : localStorage (reste après fermeture)
   - sinon : sessionStorage (effacé à la fermeture de l'onglet)
   Le jeton est envoyé au backend dans l'en-tête
   « Authorization: Bearer <jeton> » (voir api.js).
   ===================================================================== */
window.CH = window.CH || {};

CH.session = (function () {
  'use strict';
  var CLE = 'clubhub_session';

  function lire() {
    try {
      var brut = sessionStorage.getItem(CLE) || localStorage.getItem(CLE);
      return brut ? JSON.parse(brut) : null;
    } catch (e) { return null; }
  }
  function stockage() {
    try { return localStorage.getItem(CLE) ? localStorage : sessionStorage; } catch (e) { return sessionStorage; }
  }

  function enregistrer(jeton, utilisateur, seSouvenir) {
    effacer();
    var donnees = JSON.stringify({ jeton: jeton, utilisateur: utilisateur });
    try { (seSouvenir ? localStorage : sessionStorage).setItem(CLE, donnees); } catch (e) { /* stockage plein ou bloqué */ }
  }
  function majUtilisateur(utilisateur) {
    var s = lire();
    if (!s) return;
    s.utilisateur = utilisateur;
    try { stockage().setItem(CLE, JSON.stringify(s)); } catch (e) { /* ignoré */ }
  }
  function effacer() {
    try { sessionStorage.removeItem(CLE); localStorage.removeItem(CLE); } catch (e) { /* ignoré */ }
  }

  function jeton() { var s = lire(); return s ? s.jeton : null; }
  function utilisateur() { var s = lire(); return s ? s.utilisateur : null; }
  function permissions() { var u = utilisateur(); return (u && u.permissions) || []; }
  function a(permission) { return permissions().indexOf(permission) !== -1; }
  function estBureau() { return permissions().length > 0; }

  // Page d'arrivée selon le compte : administrateur ou membre
  function pageEspace(u) { return u && u.role === 'admin' ? 'admin.html' : 'membre.html'; }

  // Protection d'un espace privé ('membre' ou 'admin') : vérifie la session auprès du serveur
  async function proteger(espace) {
    if (!jeton()) { versConnexion(); return null; }
    var u;
    try {
      u = await CH.api.auth.moi();
      majUtilisateur(u);
    } catch (err) {
      if (err && err.statut === 401) { effacer(); versConnexion(); return null; }
      throw err;
    }
    if (espace === 'membre' && u.role !== 'membre') { location.replace('admin.html'); return null; }
    if (espace === 'admin' && !(u.permissions && u.permissions.length)) { location.replace('membre.html'); return null; }
    return u;
  }

  function versConnexion() {
    var retour = location.pathname.split('/').pop() + location.hash;
    location.replace('index.html#/connexion?retour=' + encodeURIComponent(retour));
  }

  async function deconnecter() {
    try { await CH.api.auth.deconnexion(); } catch (e) { /* on déconnecte quand même */ }
    effacer();
    location.replace('index.html#/connexion');
  }

  return {
    lire: lire, enregistrer: enregistrer, majUtilisateur: majUtilisateur, effacer: effacer,
    jeton: jeton, utilisateur: utilisateur, permissions: permissions, a: a, estBureau: estBureau,
    pageEspace: pageEspace, proteger: proteger, versConnexion: versConnexion, deconnecter: deconnecter
  };
})();
