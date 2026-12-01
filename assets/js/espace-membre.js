/* =====================================================================
   ClubHub · espace-membre.js
   Rôle : démarrage de membre.html.
   1) vérifie la session (sinon retour à la connexion)
   2) charge les paramètres de l'association
   3) construit le menu et lance la navigation
   ===================================================================== */
(function () {
  'use strict';
  var MENU = [
    { id: 'accueil', libelle: 'Accueil', icone: 'accueil' },
    { id: 'cotisations', libelle: 'Cotisations', icone: 'portefeuille' },
    { id: 'activites', libelle: 'Activités', icone: 'calendrier' },
    { id: 'communication', libelle: 'Communication', libelleCourt: 'Messages', icone: 'message', compteur: 'notifications' },
    { id: 'informations', libelle: 'Informations', icone: 'fichier' },
    { id: 'profil', libelle: 'Mon profil', icone: 'utilisateur' }
  ];

  async function demarrer() {
    try {
      var utilisateur = await CH.session.proteger('membre');
      if (!utilisateur) return;                                    // redirection en cours
      CH.parametres = await CH.api.public.parametres();
      var conteneur = CH.shell.monter({
        espace: 'membre', menu: MENU, barreBas: ['accueil', 'cotisations', 'activites', 'communication'], utilisateur: utilisateur,
        cloche: { lien: '#/communication?onglet=notifications', compteur: 'notifications', libelle: 'Mes notifications' }
      });
      CH.router.demarrer({ pages: CH.pages.membre, defaut: 'accueil', conteneur: conteneur, avant: CH.shell.activer });
    } catch (err) {
      console.error(err);
      document.getElementById('app').innerHTML = '<div class="container auth">' + CH.ui.blocErreur(err) + '</div>';
    }
  }
  demarrer();
})();
