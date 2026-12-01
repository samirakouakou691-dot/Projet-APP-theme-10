/* =====================================================================
   ClubHub · constantes.js
   Rôle : listes fixes partagées par tout le site (postes, droits,
   statuts, modes de paiement...). Le backend doit utiliser les MÊMES
   valeurs (identifiants en minuscules sans accents).
   ===================================================================== */
window.CH = window.CH || {};

CH.constantes = {
  /* Postes du bureau (libellés inclusifs) */
  POSTES: ['Président(e)', 'Vice-président(e)', 'Secrétaire général(e)', 'Trésorier(ère)', 'Chargé(e) de communication', 'Membre'],

  /* Droits d'accès à l'espace d'administration (un droit = une rubrique) */
  PERMISSIONS: [
    { id: 'membres', libelle: 'Membres', description: 'Adhésions, fiches, groupes' },
    { id: 'finances', libelle: 'Finances', description: 'Cotisations, paiements, caisse' },
    { id: 'activites', libelle: 'Activités', description: 'Événements, inscrits, appel' },
    { id: 'reunions', libelle: 'Réunions', description: 'Convocations, comptes rendus, documents, tâches' },
    { id: 'communication', libelle: 'Communication', description: 'Annonces, envois, messages, sondages' },
    { id: 'administration', libelle: 'Administration', description: 'Comptes, paramètres, sauvegardes, journal' }
  ],

  /* Droits proposés automatiquement selon le poste (l'administrateur peut les ajuster) */
  PERMISSIONS_PAR_POSTE: {
    'Président(e)': ['membres', 'finances', 'activites', 'reunions', 'communication', 'administration'],
    'Vice-président(e)': ['membres', 'activites', 'reunions', 'communication'],
    'Secrétaire général(e)': ['membres', 'reunions', 'communication'],
    'Trésorier(ère)': ['finances'],
    'Chargé(e) de communication': ['communication', 'activites'],
    'Membre': []
  },

  /* Statuts d'un membre : libellé affiché + couleur du badge */
  STATUTS: {
    attente: { libelle: 'En attente', ton: 'warning' },
    actif: { libelle: 'Actif', ton: 'success' },
    suspendu: { libelle: 'Suspendu', ton: 'danger' },
    radie: { libelle: 'Radié', ton: 'neutral' }
  },

  /* État d'une cotisation pour un membre */
  ETATS_COTISATION: {
    paye: { libelle: 'Payée', ton: 'success' },
    partiel: { libelle: 'Partielle', ton: 'info' },
    a_payer: { libelle: 'À payer', ton: 'warning' },
    en_retard: { libelle: 'En retard', ton: 'danger' }
  },

  /* Modes de paiement enregistrés par le trésorier */
  MODES_PAIEMENT: ['Espèces', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Wave', 'Virement bancaire', 'Chèque'],

  /* Opérateurs proposés au membre pour payer lui-même */
  OPERATEURS_MOBILE: ['Orange Money', 'MTN MoMo', 'Moov Money', 'Wave'],

  /* Catégories de la caisse */
  CATEGORIES_DEPENSE: ['Communication', 'Matériel', 'Événements', 'Transport', 'Location de salle', 'Restauration', 'Autre'],
  CATEGORIES_RECETTE: ['Don', 'Subvention', 'Partenariat', 'Vente', 'Événement', 'Autre'],

  /* Catégories des documents archivés */
  CATEGORIES_DOCUMENT: ['Statuts', 'Règlement intérieur', 'Procès-verbal', 'Rapport', 'Autre'],

  /* Canaux d'envoi des messages */
  CANAUX: [
    { id: 'notification', libelle: 'Notification sur le site' },
    { id: 'email', libelle: 'E-mail' },
    { id: 'sms', libelle: 'SMS' },
    { id: 'whatsapp', libelle: 'WhatsApp' }
  ],

  /* Pointage à l'appel */
  PRESENCES: {
    P: { libelle: 'Présent(e)', ton: 'success' },
    A: { libelle: 'Absent(e)', ton: 'danger' },
    E: { libelle: 'Excusé(e)', ton: 'warning' }
  },

  /* Réponse d'un membre inscrit à une activité */
  REPONSES: {
    oui: { libelle: 'Je serai présent(e)', court: 'Présent(e)', classe: 'is-yes' },
    non: { libelle: 'Je serai absent(e)', court: 'Absent(e)', classe: 'is-no' },
    peut_etre: { libelle: 'Pas encore sûr(e)', court: 'Pas sûr(e)', classe: 'is-maybe' }
  },

  /* Longueur minimale des mots de passe */
  MOT_DE_PASSE_MIN: 8
};
