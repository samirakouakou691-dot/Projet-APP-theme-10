/* =====================================================================
   ClubHub · mock-data.js
   Rôle : données FICTIVES de démonstration, utilisées seulement en mode
   'mock'. Toutes les dates sont calculées à partir du jour où la démo
   est lancée : les activités « à venir » le restent toujours.
   La structure de chaque objet correspond aux tables attendues côté
   backend (voir docs/API.md, section « Modèle de données »).
   ===================================================================== */
window.CH = window.CH || {};

CH.mockDonnees = (function () {
  'use strict';
  var VERSION = 3;

  function creer() {
    var u = CH.u;
    var T = u.aujourdhui();
    var J = function (n) { return u.ajouterJours(T, n); };                 // date relative : J(-5) = il y a 5 jours
    var DT = function (n, h) { return J(n) + 'T' + (h || '10:00') + ':00'; }; // date + heure relative

    /* ---------- Paramètres de l'association ---------- */
    var parametres = {
      nom: 'ClubHub', sigle: 'CH', slogan: 'Ensemble, on va plus loin',
      mission: 'Rassembler les étudiants autour d’activités culturelles, sportives et solidaires, encourager l’entraide et préparer chacun à s’engager dans la vie associative.',
      devise: 'FCFA', annee: '2026-2027', email: 'contact@clubhub.ci', telephone: '+225 07 00 00 00 00',
      adresse: 'Campus universitaire, Yamoussoukro, Côte d’Ivoire', date_creation: '2021-10-01', logo: null
    };

    /* ---------- Groupes et commissions ---------- */
    var groupes = [
      { id: 1, nom: 'Communication', description: 'Affiches, réseaux sociaux, photos' },
      { id: 2, nom: 'Événements', description: 'Organisation des activités et de la logistique' },
      { id: 3, nom: 'Finances', description: 'Suivi des cotisations et recherche de partenaires' },
      { id: 4, nom: 'Sport', description: 'Tournois et sorties sportives' }
    ];

    /* ---------- Comptes (membres + administrateur) ---------- */
    var TOUS = ['membres', 'finances', 'activites', 'reunions', 'communication', 'administration'];
    function m(id, nom, prenoms, email, mdp, poste, statut, jours, gr, perms, extra) {
      var o = {
        id: id, numero: statut === 'attente' ? null : 'ADH-' + String(id).padStart(4, '0'),
        nom: nom, prenoms: prenoms, email: email, telephone: '07 00 00 00 ' + String(id).padStart(2, '0'),
        mot_de_passe: mdp, role: 'membre', poste: poste, statut: statut,
        date_adhesion: statut === 'attente' ? null : J(jours), date_demande: J(jours - 3),
        groupes: gr || [], permissions: perms || [], photo: null, motivation: '',
        preferences: { rappels_email: true, rappels_sms: false }
      };
      return Object.assign(o, extra || {});
    }
    var utilisateurs = [
      m(1, 'Traoré', 'Aya', 'membre@club.ci', 'membre123', 'Membre', 'actif', -80, [1]),
      m(2, 'Yao', 'Koffi', 'koffi@club.ci', 'koffi1234', 'Secrétaire général(e)', 'actif', -84, [2], ['membres', 'reunions', 'communication']),
      m(3, 'Coulibaly', 'Mariam', 'mariam@club.ci', 'mariam123', 'Trésorier(ère)', 'actif', -84, [3], ['finances']),
      m(4, 'Kouadio', 'Yann', 'yann@club.ci', 'passe1234', 'Membre', 'suspendu', -79),
      m(5, 'Konaté', 'Awa', 'awa@club.ci', 'passe1234', 'Membre', 'attente', 1, [], [], { date_demande: J(-2), motivation: 'Je souhaite rejoindre la commission Communication et aider à l’organisation des événements.' }),
      m(6, 'Bamba', 'Ismaël', 'ismael@club.ci', 'passe1234', 'Membre', 'actif', -70, [4]),
      m(7, 'N’Guessan', 'Grâce', 'grace@club.ci', 'passe1234', 'Chargé(e) de communication', 'actif', -84, [1], ['communication', 'activites']),
      m(8, 'Kouassi', 'Serge', 'serge@club.ci', 'passe1234', 'Vice-président(e)', 'actif', -85, [2], ['membres', 'activites', 'reunions', 'communication']),
      m(9, 'Diallo', 'Fatou', 'fatou@club.ci', 'passe1234', 'Membre', 'actif', -66, [2]),
      m(10, 'Aka', 'Jean-Marc', 'jeanmarc@club.ci', 'passe1234', 'Membre', 'actif', -60),
      m(11, 'Koné', 'Adjoua', 'adjoua@club.ci', 'passe1234', 'Membre', 'attente', 1, [], [], { date_demande: J(-1), motivation: 'Étudiante en L1, je veux participer aux activités sportives.' }),
      m(12, 'Ouattara', 'Moussa', 'moussa@club.ci', 'passe1234', 'Membre', 'actif', -55, [4]),
      m(13, 'Gnagne', 'Christelle', 'christelle@club.ci', 'passe1234', 'Membre', 'actif', -50, [2]),
      m(14, 'Kacou', 'Esther', 'esther@club.ci', 'passe1234', 'Président(e)', 'actif', -90, [], TOUS),
      { id: 99, numero: null, nom: 'Administrateur', prenoms: '', email: 'admin@club.ci', telephone: '07 00 00 00 99', mot_de_passe: 'admin123',
        role: 'admin', poste: null, statut: 'actif', date_adhesion: J(-90), date_demande: null, groupes: [], permissions: TOUS.slice(), photo: null, motivation: '',
        preferences: { rappels_email: true, rappels_sms: false } }
    ];

    /* ---------- Activités (inscriptions + présences) ---------- */
    function ins(membre, reponse, presence, justification) { return { membre_id: membre, date: DT(-50), reponse: reponse || 'oui', justification: justification || '', presence: presence || null }; }
    var activites = [
      { id: 1, titre: 'Rentrée associative', description: 'Présentation du bureau, des commissions et du programme de l’année. Cocktail de bienvenue.', date: J(-45), heure: '15:00', lieu: 'Amphithéâtre A', places: 80, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: null,
        inscriptions: [ins(1, 'oui', 'P'), ins(2, 'oui', 'P'), ins(3, 'oui', 'P'), ins(6, 'oui', 'P'), ins(7, 'oui', 'P'), ins(8, 'oui', 'P'), ins(9, 'non', 'E', 'Examen de rattrapage'), ins(10, 'oui', 'A'), ins(12, 'oui', 'P'), ins(13, 'oui', 'P'), ins(14, 'oui', 'P')] },
      { id: 2, titre: 'Tournoi de football inter-promotions', description: 'Huit équipes, matchs de 2 x 20 minutes. Buvette sur place au profit de l’association.', date: J(-18), heure: '08:30', lieu: 'Stade universitaire', places: 60, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: null,
        inscriptions: [ins(1, 'non', 'E', 'Malade, certificat médical fourni'), ins(6, 'oui', 'P'), ins(8, 'oui', 'P'), ins(10, 'oui', 'P'), ins(12, 'oui', 'P'), ins(13, 'oui', 'A')] },
      { id: 3, titre: 'Journée de salubrité du campus', description: 'Nettoyage des espaces verts et des abords des résidences. Gants et sacs fournis.', date: J(-6), heure: '07:30', lieu: 'Résidences universitaires', places: 40, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: null,
        inscriptions: [ins(1, 'oui', 'P'), ins(2, 'oui', 'P'), ins(7, 'oui', null), ins(9, 'oui', null), ins(14, 'oui', 'P')] },
      { id: 4, titre: 'Atelier CV et entretien d’embauche', description: 'Rédiger un CV clair et préparer un entretien, avec une conseillère en recrutement.', date: J(4), heure: '14:00', lieu: 'Salle B12', places: 30, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: 2,
        inscriptions: [ins(2), ins(6), ins(9, 'peut_etre'), ins(13)] },
      { id: 5, titre: 'Réunion d’information des nouveaux membres', description: 'Fonctionnement de l’association, cotisations, commissions. Questions-réponses.', date: J(9), heure: '17:00', lieu: 'Amphithéâtre B', places: 100, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: null,
        inscriptions: [ins(1), ins(8), ins(12)] },
      { id: 6, titre: 'Sortie de cohésion à Grand-Bassam', description: 'Visite du quartier historique et après-midi à la plage. Départ en car depuis le campus.', date: J(24), heure: '06:00', lieu: 'Grand-Bassam', places: 40, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: 3,
        inscriptions: [ins(1, null), ins(3), ins(7), ins(12)] },
      { id: 7, titre: 'Soirée culturelle de fin d’année', description: 'Danses, défilé de pagnes, slam et repas partagé.', date: J(37), heure: '19:00', lieu: 'Salle polyvalente', places: 120, publique: true, statut: 'prevue', motif_annulation: '', cotisation_id: null, inscriptions: [] }
    ];
    activites[5].inscriptions[0].reponse = null;   // Aya inscrite à la sortie sans avoir encore répondu

    /* ---------- Cotisations (montants dus) ---------- */
    var cotisations = [
      { id: 1, libelle: 'Cotisation annuelle 2026-2027', montant: 5000, echeance: J(-20), periode: 'Année 2026-2027', activite_id: null },
      { id: 2, libelle: 'Participation : atelier CV et entretien', montant: 2000, echeance: J(2), periode: 'Atelier CV', activite_id: 4 },
      { id: 3, libelle: 'Participation : sortie à Grand-Bassam', montant: 3000, echeance: J(19), periode: 'Sortie de cohésion', activite_id: 6 }
    ];

    /* ---------- Paiements ---------- */
    var noms = {}; utilisateurs.forEach(function (x) { noms[x.id] = (x.prenoms + ' ' + x.nom).trim(); });
    var numRecu = 0;
    function p(membre, cot, montant, mode, jours) {
      numRecu += 1;
      return { id: numRecu, membre_id: membre, membre_nom: noms[membre], cotisation_id: cot, montant: montant, mode: mode, date: J(jours),
        reference: mode === 'Espèces' ? '' : 'TX' + (4815162342 + numRecu * 7919), numero_recu: 'REC-' + T.slice(0, 4) + '-' + String(numRecu).padStart(4, '0'), enregistre_par: 'Mariam Coulibaly' };
    }
    var paiements = [
      p(14, 1, 5000, 'Espèces', -61), p(1, 1, 5000, 'Orange Money', -60), p(2, 1, 5000, 'Espèces', -58), p(3, 1, 5000, 'Virement bancaire', -57),
      p(7, 1, 5000, 'Wave', -50), p(8, 1, 5000, 'MTN MoMo', -49), p(9, 1, 2500, 'Orange Money', -40), p(13, 1, 5000, 'Moov Money', -35),
      p(10, 1, 5000, 'Espèces', -30), p(2, 2, 2000, 'Wave', -3), p(3, 3, 3000, 'Orange Money', -2)
    ];

    /* ---------- Caisse : recettes et dépenses hors cotisations ---------- */
    var operations = [
      { id: 1, type: 'recette', libelle: 'Don d’un ancien membre', montant: 20000, date: J(-55), categorie: 'Don', reference: '' },
      { id: 2, type: 'depense', libelle: 'Impression des affiches de rentrée', montant: 6000, date: J(-47), categorie: 'Communication', reference: 'Facture 0112' },
      { id: 3, type: 'depense', libelle: 'Location de la sono (rentrée)', montant: 15000, date: J(-44), categorie: 'Location de salle', reference: 'Reçu 58' },
      { id: 4, type: 'recette', libelle: 'Subvention du bureau des étudiants', montant: 50000, date: J(-30), categorie: 'Subvention', reference: 'Virement BDE' },
      { id: 5, type: 'depense', libelle: 'Ballons et maillots du tournoi', montant: 22000, date: J(-19), categorie: 'Matériel', reference: 'Facture 2207' },
      { id: 6, type: 'recette', libelle: 'Buvette du tournoi', montant: 12500, date: J(-17), categorie: 'Vente', reference: '' },
      { id: 7, type: 'depense', libelle: 'Gants et sacs pour la salubrité', montant: 8000, date: J(-6), categorie: 'Matériel', reference: 'Ticket 914' }
    ];

    /* ---------- Annonces ---------- */
    var annonces = [
      { id: 1, titre: 'Ouverture des adhésions 2026-2027', texte: 'Les adhésions sont ouvertes ! Remplissez le formulaire en ligne, le bureau valide votre demande sous 48 heures.', date: DT(-62, '09:00'), publique: true, auteur: 'Esther Kacou' },
      { id: 2, titre: 'Résultats du tournoi de football', texte: 'Bravo à l’équipe de L3 Informatique, championne de cette édition. Merci à tous les participants et aux bénévoles de la buvette.', date: DT(-17, '18:30'), publique: true, auteur: 'Grâce N’Guessan' },
      { id: 3, titre: 'Cotisation annuelle : dernier rappel', texte: 'La cotisation annuelle de 5 000 FCFA était attendue avant la date limite. Pensez à la régler, par Mobile Money depuis votre espace ou en espèces auprès de la trésorière.', date: DT(-15, '08:00'), publique: false, auteur: 'Mariam Coulibaly' },
      { id: 4, titre: 'Atelier CV : inscrivez-vous', texte: 'Places limitées à 30. Apportez votre CV actuel, même incomplet : nous le retravaillerons ensemble.', date: DT(-8, '12:00'), publique: true, auteur: 'Koffi Yao' }
    ];

    /* ---------- Réunions, comptes rendus, documents, tâches ---------- */
    var reunions = [
      { id: 1, titre: 'Assemblée générale de rentrée', date: J(-40), heure: '16:00', lieu: 'Amphithéâtre A', ordre_du_jour: 'Bilan de l’année passée\nÉlection du bureau\nMontant de la cotisation', cible: 'tous', convoquee_le: DT(-50) },
      { id: 2, titre: 'Réunion du bureau', date: J(3), heure: '18:00', lieu: 'Salle du conseil', ordre_du_jour: 'Point financier\nPréparation de la sortie à Grand-Bassam\nSoirée culturelle', cible: 'bureau', convoquee_le: DT(-2) }
    ];
    var comptes_rendus = [
      { id: 1, reunion_id: 1, titre: 'Compte rendu : assemblée générale de rentrée', date: J(-40), contenu: 'Présents : 41 membres.\n\nDécisions :\n1. Le bureau sortant présente un bilan positif (solde de 38 500 FCFA).\n2. Nouveau bureau élu : Esther Kacou (présidente), Serge Kouassi (vice-président), Koffi Yao (secrétaire général), Mariam Coulibaly (trésorière).\n3. Cotisation annuelle fixée à 5 000 FCFA, payable en deux fois si besoin.', publie_le: DT(-39) }
    ];
    var documents = [
      { id: 1, nom: 'Statuts de l’association', categorie: 'Statuts', type: 'PDF', taille: 245760, date: J(-200), url: null },
      { id: 2, nom: 'Règlement intérieur', categorie: 'Règlement intérieur', type: 'PDF', taille: 184320, date: J(-200), url: null },
      { id: 3, nom: 'PV de l’assemblée générale de rentrée', categorie: 'Procès-verbal', type: 'PDF', taille: 96256, date: J(-39), url: null }
    ];
    var taches = [
      { id: 1, titre: 'Réserver le car pour Grand-Bassam', responsable_id: 8, echeance: J(10), fait: false, reunion_id: 2 },
      { id: 2, titre: 'Préparer le point financier du trimestre', responsable_id: 3, echeance: J(2), fait: false, reunion_id: 2 },
      { id: 3, titre: 'Publier les photos du tournoi', responsable_id: 7, echeance: J(-12), fait: true, reunion_id: null }
    ];

    /* ---------- Messages (membres et formulaire de contact) ---------- */
    var messages = [
      { id: 1, auteur_id: 1, nom: 'Aya Traoré', email: 'membre@club.ci', telephone: '', sujet: 'Proposition d’atelier', texte: 'Bonjour, pourrait-on organiser un atelier de design graphique (Canva, affiches) ? Plusieurs membres sont intéressés.', date: DT(-3, '20:15'), source: 'membre', reponse: '', date_reponse: null, repondu_par: '' },
      { id: 2, auteur_id: null, nom: 'Paul Brou', email: 'paul.brou@exemple.ci', telephone: '05 00 00 00 10', sujet: 'Partenariat', texte: 'Bonjour, je représente une imprimerie de Yamoussoukro et je souhaite vous proposer un partenariat pour vos affiches.', date: DT(-1, '11:40'), source: 'contact', reponse: '', date_reponse: null, repondu_par: '' },
      { id: 3, auteur_id: 9, nom: 'Fatou Diallo', email: 'fatou@club.ci', telephone: '', sujet: 'Paiement en deux fois', texte: 'Est-il possible de payer la cotisation annuelle en deux fois ?', date: DT(-42, '09:05'), source: 'membre', reponse: 'Oui, c’est possible : vous avez déjà réglé 2 500 FCFA, le reste peut être payé avant la fin du mois.', date_reponse: DT(-41, '10:00'), repondu_par: 'Mariam Coulibaly' }
    ];

    /* ---------- Sondages ---------- */
    var sondages = [
      { id: 1, question: 'Quel jour préférez-vous pour les réunions mensuelles ?', options: [{ id: 1, libelle: 'Mardi soir' }, { id: 2, libelle: 'Jeudi soir' }, { id: 3, libelle: 'Samedi matin' }],
        votes: [{ membre_id: 2, option_id: 2 }, { membre_id: 6, option_id: 3 }, { membre_id: 8, option_id: 2 }, { membre_id: 13, option_id: 3 }, { membre_id: 12, option_id: 3 }], date_fin: J(5), ferme: false, cree_le: DT(-2) },
      { id: 2, question: 'Destination de la sortie de cohésion', options: [{ id: 1, libelle: 'Grand-Bassam' }, { id: 2, libelle: 'Assinie' }, { id: 3, libelle: 'Parc national de la Comoé' }],
        votes: [{ membre_id: 1, option_id: 1 }, { membre_id: 2, option_id: 1 }, { membre_id: 3, option_id: 2 }, { membre_id: 7, option_id: 1 }, { membre_id: 9, option_id: 3 }, { membre_id: 12, option_id: 1 }], date_fin: J(-25), ferme: true, cree_le: DT(-35) }
    ];

    /* ---------- Notifications ---------- */
    var notifications = [
      { id: 1, cible: { type: 'tous' }, titre: 'Compte rendu publié', texte: 'Le compte rendu de l’assemblée générale de rentrée est disponible.', date: DT(-39), lien: '#/informations?onglet=comptes-rendus', lues: [1, 2, 3] },
      { id: 2, cible: { type: 'tous' }, titre: 'Nouvelle activité : atelier CV', texte: 'Inscriptions ouvertes pour l’atelier CV et entretien d’embauche.', date: DT(-8), lien: '#/activites', lues: [2] },
      { id: 3, cible: { type: 'tous' }, titre: 'Nouveau sondage', texte: 'Donnez votre avis : quel jour pour les réunions mensuelles ?', date: DT(-2), lien: '#/communication?onglet=sondages', lues: [] },
      { id: 4, cible: { type: 'bureau' }, titre: 'Convocation : réunion du bureau', texte: 'Réunion du bureau le ' + u.formatDate(J(3)) + ' à 18 h, salle du conseil.', date: DT(-2), lien: '', lues: [] },
      { id: 5, cible: { type: 'membre', id: 1 }, titre: 'Rappel : sortie à Grand-Bassam', texte: 'Pensez à confirmer votre présence et à régler la participation de 3 000 FCFA.', date: DT(-1, '08:30'), lien: '#/cotisations', lues: [] }
    ];

    /* ---------- Historique des envois et journal ---------- */
    var envois = [
      { id: 1, canal: 'email', cible: { type: 'tous' }, cible_libelle: 'Tous les membres actifs', sujet: 'Ouverture des adhésions', message: 'Les adhésions 2026-2027 sont ouvertes.', date: DT(-62), auteur: 'Esther Kacou', nb_destinataires: 10 },
      { id: 2, canal: 'sms', cible: { type: 'impayes' }, cible_libelle: 'Membres avec un impayé', sujet: '', message: 'Rappel : la cotisation annuelle est attendue. Merci !', date: DT(-15), auteur: 'Mariam Coulibaly', nb_destinataires: 3 }
    ];
    var journal = [
      { id: 1, date: DT(-3, '09:12'), auteur: 'Mariam Coulibaly', action: 'Paiement enregistré : Koffi Yao, atelier CV (2 000 FCFA)' },
      { id: 2, date: DT(-2, '18:02'), auteur: 'Koffi Yao', action: 'Réunion convoquée : réunion du bureau' },
      { id: 3, date: DT(-2, '18:05'), auteur: 'Grâce N’Guessan', action: 'Sondage lancé : jour des réunions mensuelles' }
    ];

    return {
      version: VERSION, cree_le: u.maintenant(),
      parametres: parametres, groupes: groupes, utilisateurs: utilisateurs, activites: activites, cotisations: cotisations,
      paiements: paiements, operations: operations, annonces: annonces, reunions: reunions, comptes_rendus: comptes_rendus,
      documents: documents, taches: taches, messages: messages, sondages: sondages, notifications: notifications,
      envois: envois, journal: journal, sauvegardes: [], sessions: {}, tentatives: {}, reinitialisations: {},
      prochain_recu: numRecu + 1
    };
  }

  return { creer: creer, VERSION: VERSION };
})();
