/* =====================================================================
   Le Grin · espace-admin.js
   Rôle : démarrage de admin.html (administrateurs ET membres du bureau).
   Le menu n'affiche que les rubriques autorisées par les droits du
   compte : une trésorière ne voit que le tableau de bord et les finances.
   (La vraie protection est faite par le backend sur chaque route.)
   ===================================================================== */
(function () {
  'use strict';
  var MENU = [
    { id: 'tableau-de-bord', libelle: 'Tableau de bord', libelleCourt: 'Accueil', icone: 'graphique', compteur: 'a_traiter' },
    { id: 'membres', libelle: 'Membres', icone: 'utilisateurs', permission: 'membres', compteur: 'adhesions' },
    { id: 'finances', libelle: 'Finances', icone: 'portefeuille', permission: 'finances' },
    { id: 'activites', libelle: 'Activités', icone: 'calendrier', permission: 'activites' },
    { id: 'reunions', libelle: 'Réunions', icone: 'presse', permission: 'reunions' },
    { id: 'communication', libelle: 'Communication', libelleCourt: 'Messages', icone: 'megaphone', permission: 'communication', compteur: 'messages' },
    { id: 'administration', libelle: 'Administration', libelleCourt: 'Admin', icone: 'bouclier', permission: 'administration' },
    { id: 'mon-compte', libelle: 'Mon compte', icone: 'utilisateur' }          // pour tous : coordonnées et mot de passe
  ];

  async function demarrer() {
    try {
      var utilisateur = await LG.session.proteger('admin');
      if (!utilisateur) return;
      LG.parametres = await LG.api.public.parametres();
      // Barre du bas (téléphone) : les 4 premières rubriques autorisées
      var barreBas = MENU.filter(function (m) { return !m.permission || LG.session.a(m.permission); }).slice(0, 4).map(function (m) { return m.id; });
      var conteneur = LG.shell.monter({
        espace: 'admin', menu: MENU, barreBas: barreBas, utilisateur: utilisateur,
        cloche: { lien: '#/tableau-de-bord', compteur: 'a_traiter', libelle: 'Éléments à traiter' }
      });
      LG.router.demarrer({ pages: LG.pages.admin, defaut: 'tableau-de-bord', conteneur: conteneur, avant: LG.shell.activer });
    } catch (err) {
      console.error(err);
      document.getElementById('app').innerHTML = '<div class="container auth">' + LG.ui.blocErreur(err) + '</div>';
    }
  }
  demarrer();
})();
