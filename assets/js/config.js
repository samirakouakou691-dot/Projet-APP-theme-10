/* =====================================================================
   ClubHub · config.js
   Rôle : LE fichier de réglages du frontend.
   ---------------------------------------------------------------------
   POUR L'ÉQUIPE BACKEND :
   - apiMode 'mock' : le site fonctionne seul, avec un faux serveur
     (assets/js/api/mock-server.js) qui garde les données dans le
     navigateur (localStorage). Idéal pour développer et pour la démo.
   - apiMode 'http' : le site appelle le vrai backend à l'adresse
     apiBaseUrl. Les routes attendues sont décrites dans docs/API.md.
   Il suffit de changer ces deux lignes, aucun autre fichier à toucher.
   ===================================================================== */
window.CH = window.CH || {};

CH.config = {
  apiMode: 'mock',                             // 'mock' (démo autonome) ou 'http' (vrai backend)
  apiBaseUrl: 'http://localhost:8000/api',     // adresse du backend quand apiMode = 'http'
  afficherComptesDemo: true,                   // affiche les comptes de démonstration sur la page de connexion
  delaiSimuleMs: 220,                          // petit délai du faux serveur pour imiter le réseau
  dureeVerrouillageMin: 15,                    // affichage seulement : le vrai verrouillage est fait par le backend
  version: '1.0.0'
};
