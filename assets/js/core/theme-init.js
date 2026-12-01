/* =====================================================================
   ClubHub · theme-init.js
   Rôle : appliquer le thème (clair ou sombre) AVANT l'affichage de la
   page, pour éviter un flash blanc. Chargé dans le <head> sans « defer ».
   Ordre de priorité : choix enregistré par l'utilisateur, sinon réglage
   du téléphone ou de l'ordinateur.
   ===================================================================== */
(function () {
  var theme = null;
  try { theme = localStorage.getItem('clubhub_theme'); } catch (e) { /* stockage bloqué : on ignore */ }
  if (theme !== 'light' && theme !== 'dark') {
    theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
