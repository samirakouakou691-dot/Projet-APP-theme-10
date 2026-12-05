/* =====================================================================
   Le Grin · config.js
   Rôle : LE fichier de réglages du frontend.
   ---------------------------------------------------------------------
   POUR L'ÉQUIPE BACKEND :
   - apiMode 'mock' : le site fonctionne seul, avec un faux serveur
     (assets/js/api/mock-server.js) qui garde les données dans le
     navigateur (localStorage). Idéal pour développer et pour la démo.
   - apiMode 'http' : le site appelle le vrai backend à l'adresse
     apiBaseUrl. Les routes attendues sont décrites dans docs/API.md.
   Il suffit de changer ces deux lignes, aucun autre fichier à toucher.
   ---------------------------------------------------------------------
   Depuis la v1.1 : le backend PHP + MySQL est dans le dossier backend/
   (voir docs/BACKEND.md). Le site et l'API sont servis ensemble par
   lancer-site.bat, d'où l'adresse relative 'api'. Pour revenir à la
   démo sans serveur (sans WampServer), remettre apiMode: 'mock'.
   ===================================================================== */
window.LG = window.LG || {};

LG.config = {
  apiMode: 'http',                             // 'mock' (démo autonome) ou 'http' (vrai backend)
  apiBaseUrl: 'api',                           // adresse du backend : 'api' = même serveur que le site (sous-dossier api/)
  afficherComptesDemo: true,                   // affiche les comptes de démonstration sur la page de connexion
  delaiSimuleMs: 220,                          // petit délai du faux serveur pour imiter le réseau
  dureeVerrouillageMin: 15,                    // affichage seulement : le vrai verrouillage est fait par le backend
  version: '1.1.0'
};
