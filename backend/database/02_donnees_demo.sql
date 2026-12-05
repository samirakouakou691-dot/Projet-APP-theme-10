-- =====================================================================
-- Le Grin · 02_donnees_demo.sql
-- Rôle : remplit la base avec des données FICTIVES de démonstration
-- (les mêmes que le faux serveur du frontend, assets/js/api/mock-data.js).
-- ---------------------------------------------------------------------
-- À importer APRÈS 01_structure.sql.
-- Toutes les dates sont calculées à partir du jour de l'import :
--   CURDATE() + INTERVAL -45 DAY  = il y a 45 jours
--   TIMESTAMP(CURDATE() + INTERVAL -3 DAY, '20:15:00') = il y a 3 jours à 20 h 15
-- Ainsi les activités « à venir » le restent, quel que soit le jour de la démo.
--
-- Comptes de démonstration (mots de passe hachés avec password_hash) :
--   esther@club.ci / passe1234   Présidente (tous les droits)
--   koffi@club.ci  / koffi1234   Secrétaire général (membres, réunions, communication)
--   mariam@club.ci / mariam123   Trésorière (finances)
--   membre@club.ci / membre123   Simple membre (Aya Traoré)
--   admin@club.ci  / admin123    Administrateur technique (sans cotisation)
-- Les autres membres ont le mot de passe passe1234.
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- Paramètres de l'association
-- ---------------------------------------------------------------------
INSERT INTO parametres (id, nom, sigle, slogan, mission, devise, annee, email, telephone, adresse, date_creation, logo, mode_demo) VALUES
(1, 'Le Grin', 'LG', 'On est ensemble',
 'Rassembler les étudiants autour d’activités culturelles, sportives et solidaires, encourager l’entraide et préparer chacun à s’engager dans la vie associative.',
 'FCFA', '2026-2027', 'contact@legrin.ci', '+225 07 00 00 00 00',
 'Campus universitaire, Yamoussoukro, Côte d’Ivoire', '2021-10-01', NULL, 1);

-- ---------------------------------------------------------------------
-- Groupes et commissions
-- ---------------------------------------------------------------------
INSERT INTO groupes (id, nom, description) VALUES
(1, 'Communication', 'Affiches, réseaux sociaux, photos'),
(2, 'Événements', 'Organisation des activités et de la logistique'),
(3, 'Finances', 'Suivi des cotisations et recherche de partenaires'),
(4, 'Sport', 'Tournois et sorties sportives');

-- ---------------------------------------------------------------------
-- Comptes (membres + administrateur)
-- Mots de passe hachés (bcrypt) :
--   membre123 / koffi1234 / mariam123 / passe1234 / admin123
-- ---------------------------------------------------------------------
INSERT INTO utilisateurs (id, numero, nom, prenoms, email, telephone, mot_de_passe, role, poste, statut, date_adhesion, date_demande, photo, motivation, preferences) VALUES
(1,  'ADH-0001', 'Traoré',     'Aya',        'membre@club.ci',     '07 00 00 00 01', '$2y$10$UIAWTzFbOa0hMSrAHmD3wufLE3DaF/mQkRvfyYcckP.UHzuD12lN6', 'membre', 'Membre',                     'actif',    CURDATE() + INTERVAL -80 DAY, CURDATE() + INTERVAL -83 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(2,  'ADH-0002', 'Yao',        'Koffi',      'koffi@club.ci',      '07 00 00 00 02', '$2y$10$GyRDPGPR.y/zrBOKSUvvY.baQAjNUFqQKEKEc2A6b7MyQTIWgA0E2', 'membre', 'Secrétaire général(e)',      'actif',    CURDATE() + INTERVAL -84 DAY, CURDATE() + INTERVAL -87 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(3,  'ADH-0003', 'Coulibaly',  'Mariam',     'mariam@club.ci',     '07 00 00 00 03', '$2y$10$DxXCvT6Oln1zKrPZiUkoc.s5zaVQ8Y3F0cn4dqV5xvvNwFggwl8P.', 'membre', 'Trésorier(ère)',             'actif',    CURDATE() + INTERVAL -84 DAY, CURDATE() + INTERVAL -87 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(4,  'ADH-0004', 'Kouadio',    'Yann',       'yann@club.ci',       '07 00 00 00 04', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'suspendu', CURDATE() + INTERVAL -79 DAY, CURDATE() + INTERVAL -82 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(5,  NULL,       'Konaté',     'Awa',        'awa@club.ci',        '07 00 00 00 05', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'attente',  NULL,                         CURDATE() + INTERVAL -2 DAY,  NULL, 'Je souhaite rejoindre la commission Communication et aider à l’organisation des événements.', '{"rappels_email": true, "rappels_sms": false}'),
(6,  'ADH-0006', 'Bamba',      'Ismaël',     'ismael@club.ci',     '07 00 00 00 06', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'actif',    CURDATE() + INTERVAL -70 DAY, CURDATE() + INTERVAL -73 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(7,  'ADH-0007', 'N’Guessan',  'Grâce',      'grace@club.ci',      '07 00 00 00 07', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Chargé(e) de communication', 'actif',    CURDATE() + INTERVAL -84 DAY, CURDATE() + INTERVAL -87 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(8,  'ADH-0008', 'Kouassi',    'Serge',      'serge@club.ci',      '07 00 00 00 08', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Vice-président(e)',          'actif',    CURDATE() + INTERVAL -85 DAY, CURDATE() + INTERVAL -88 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(9,  'ADH-0009', 'Diallo',     'Fatou',      'fatou@club.ci',      '07 00 00 00 09', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'actif',    CURDATE() + INTERVAL -66 DAY, CURDATE() + INTERVAL -69 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(10, 'ADH-0010', 'Aka',        'Jean-Marc',  'jeanmarc@club.ci',   '07 00 00 00 10', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'actif',    CURDATE() + INTERVAL -60 DAY, CURDATE() + INTERVAL -63 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(11, NULL,       'Koné',       'Adjoua',     'adjoua@club.ci',     '07 00 00 00 11', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'attente',  NULL,                         CURDATE() + INTERVAL -1 DAY,  NULL, 'Étudiante en L1, je veux participer aux activités sportives.', '{"rappels_email": true, "rappels_sms": false}'),
(12, 'ADH-0012', 'Ouattara',   'Moussa',     'moussa@club.ci',     '07 00 00 00 12', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'actif',    CURDATE() + INTERVAL -55 DAY, CURDATE() + INTERVAL -58 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(13, 'ADH-0013', 'Gnagne',     'Christelle', 'christelle@club.ci', '07 00 00 00 13', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Membre',                     'actif',    CURDATE() + INTERVAL -50 DAY, CURDATE() + INTERVAL -53 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(14, 'ADH-0014', 'Kacou',      'Esther',     'esther@club.ci',     '07 00 00 00 14', '$2y$10$rLdCCs37KqWKs4O34EcFx.VWbCZdKqv37YdJLQSeQ2SAdszzt/nb2', 'membre', 'Président(e)',               'actif',    CURDATE() + INTERVAL -90 DAY, CURDATE() + INTERVAL -93 DAY, NULL, '', '{"rappels_email": true, "rappels_sms": false}'),
(99, NULL,       'Administrateur', '',       'admin@club.ci',      '07 00 00 00 99', '$2y$10$6zMNdvTpOdkKavQSoW4SBOL/p.v95f1RGKGtX52xKQbI1/f63Fx9G', 'admin',  NULL,                         'actif',    CURDATE() + INTERVAL -90 DAY, NULL,                         NULL, '', '{"rappels_email": true, "rappels_sms": false}');

-- Droits du bureau
INSERT INTO utilisateur_permissions (utilisateur_id, permission) VALUES
(2, 'membres'), (2, 'reunions'), (2, 'communication'),
(3, 'finances'),
(7, 'communication'), (7, 'activites'),
(8, 'membres'), (8, 'activites'), (8, 'reunions'), (8, 'communication'),
(14, 'membres'), (14, 'finances'), (14, 'activites'), (14, 'reunions'), (14, 'communication'), (14, 'administration'),
(99, 'membres'), (99, 'finances'), (99, 'activites'), (99, 'reunions'), (99, 'communication'), (99, 'administration');

-- Appartenance aux groupes
INSERT INTO utilisateur_groupes (utilisateur_id, groupe_id) VALUES
(1, 1), (2, 2), (3, 3), (6, 4), (7, 1), (8, 2), (9, 2), (12, 4), (13, 2);

-- ---------------------------------------------------------------------
-- Activités
-- ---------------------------------------------------------------------
INSERT INTO activites (id, titre, description, date, heure, lieu, places, publique, statut, motif_annulation) VALUES
(1, 'Rentrée associative', 'Présentation du bureau, des commissions et du programme de l’année. Cocktail de bienvenue.', CURDATE() + INTERVAL -45 DAY, '15:00', 'Amphithéâtre A', 80, 1, 'prevue', ''),
(2, 'Tournoi de football inter-promotions', 'Huit équipes, matchs de 2 x 20 minutes. Buvette sur place au profit de l’association.', CURDATE() + INTERVAL -18 DAY, '08:30', 'Stade universitaire', 60, 1, 'prevue', ''),
(3, 'Journée de salubrité du campus', 'Nettoyage des espaces verts et des abords des résidences. Gants et sacs fournis.', CURDATE() + INTERVAL -6 DAY, '07:30', 'Résidences universitaires', 40, 1, 'prevue', ''),
(4, 'Atelier CV et entretien d’embauche', 'Rédiger un CV clair et préparer un entretien, avec une conseillère en recrutement.', CURDATE() + INTERVAL 4 DAY, '14:00', 'Salle B12', 30, 1, 'prevue', ''),
(5, 'Réunion d’information des nouveaux membres', 'Fonctionnement de l’association, cotisations, commissions. Questions-réponses.', CURDATE() + INTERVAL 9 DAY, '17:00', 'Amphithéâtre B', 100, 1, 'prevue', ''),
(6, 'Sortie de cohésion à Grand-Bassam', 'Visite du quartier historique et après-midi à la plage. Départ en car depuis le campus.', CURDATE() + INTERVAL 24 DAY, '06:00', 'Grand-Bassam', 40, 1, 'prevue', ''),
(7, 'Soirée culturelle de fin d’année', 'Danses, défilé de pagnes, slam et repas partagé.', CURDATE() + INTERVAL 37 DAY, '19:00', 'Salle polyvalente', 120, 1, 'prevue', '');

-- Inscriptions (date d'inscription : il y a 50 jours à 10 h)
INSERT INTO inscriptions (activite_id, membre_id, date, reponse, justification, presence) VALUES
-- 1. Rentrée associative (passée, appel fait)
(1, 1,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 2,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 3,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 6,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 7,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 8,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 9,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'non', 'Examen de rattrapage', 'E'),
(1, 10, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'A'),
(1, 12, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 13, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(1, 14, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
-- 2. Tournoi de football (passé, appel fait)
(2, 1,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'non', 'Malade, certificat médical fourni', 'E'),
(2, 6,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(2, 8,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(2, 10, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(2, 12, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(2, 13, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'A'),
-- 3. Journée de salubrité (passée, appel incomplet)
(3, 1,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(3, 2,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
(3, 7,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(3, 9,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(3, 14, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', 'P'),
-- 4. Atelier CV (à venir, payant)
(4, 2,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(4, 6,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(4, 9,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'peut_etre', '', NULL),
(4, 13, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
-- 5. Réunion d'information (à venir)
(5, 1,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(5, 8,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(5, 12, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
-- 6. Sortie à Grand-Bassam (à venir, payante ; Aya n'a pas encore répondu)
(6, 1,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), NULL,  '', NULL),
(6, 3,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(6, 7,  TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL),
(6, 12, TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00'), 'oui', '', NULL);

-- ---------------------------------------------------------------------
-- Cotisations (montants dus)
-- ---------------------------------------------------------------------
INSERT INTO cotisations (id, libelle, montant, echeance, periode, activite_id) VALUES
(1, 'Cotisation annuelle 2026-2027', 5000, CURDATE() + INTERVAL -20 DAY, 'Année 2026-2027', NULL),
(2, 'Participation : atelier CV et entretien', 2000, CURDATE() + INTERVAL 2 DAY, 'Atelier CV', 4),
(3, 'Participation : sortie à Grand-Bassam', 3000, CURDATE() + INTERVAL 19 DAY, 'Sortie de cohésion', 6);

-- ---------------------------------------------------------------------
-- Paiements (reçus REC-année-numéro)
-- ---------------------------------------------------------------------
INSERT INTO paiements (id, membre_id, membre_nom, cotisation_id, montant, mode, date, reference, numero_recu, enregistre_par) VALUES
(1,  14, 'Esther Kacou',      1, 5000, 'Espèces',           CURDATE() + INTERVAL -61 DAY, '',             CONCAT('REC-', YEAR(CURDATE()), '-0001'), 'Mariam Coulibaly'),
(2,  1,  'Aya Traoré',        1, 5000, 'Orange Money',      CURDATE() + INTERVAL -60 DAY, 'TX4815178180', CONCAT('REC-', YEAR(CURDATE()), '-0002'), 'Mariam Coulibaly'),
(3,  2,  'Koffi Yao',         1, 5000, 'Espèces',           CURDATE() + INTERVAL -58 DAY, '',             CONCAT('REC-', YEAR(CURDATE()), '-0003'), 'Mariam Coulibaly'),
(4,  3,  'Mariam Coulibaly',  1, 5000, 'Virement bancaire', CURDATE() + INTERVAL -57 DAY, 'TX4815194018', CONCAT('REC-', YEAR(CURDATE()), '-0004'), 'Mariam Coulibaly'),
(5,  7,  'Grâce N’Guessan',   1, 5000, 'Wave',              CURDATE() + INTERVAL -50 DAY, 'TX4815201937', CONCAT('REC-', YEAR(CURDATE()), '-0005'), 'Mariam Coulibaly'),
(6,  8,  'Serge Kouassi',     1, 5000, 'MTN MoMo',          CURDATE() + INTERVAL -49 DAY, 'TX4815209856', CONCAT('REC-', YEAR(CURDATE()), '-0006'), 'Mariam Coulibaly'),
(7,  9,  'Fatou Diallo',      1, 2500, 'Orange Money',      CURDATE() + INTERVAL -40 DAY, 'TX4815217775', CONCAT('REC-', YEAR(CURDATE()), '-0007'), 'Mariam Coulibaly'),
(8,  13, 'Christelle Gnagne', 1, 5000, 'Moov Money',        CURDATE() + INTERVAL -35 DAY, 'TX4815225694', CONCAT('REC-', YEAR(CURDATE()), '-0008'), 'Mariam Coulibaly'),
(9,  10, 'Jean-Marc Aka',     1, 5000, 'Espèces',           CURDATE() + INTERVAL -30 DAY, '',             CONCAT('REC-', YEAR(CURDATE()), '-0009'), 'Mariam Coulibaly'),
(10, 2,  'Koffi Yao',         2, 2000, 'Wave',              CURDATE() + INTERVAL -3 DAY,  'TX4815241532', CONCAT('REC-', YEAR(CURDATE()), '-0010'), 'Mariam Coulibaly'),
(11, 3,  'Mariam Coulibaly',  3, 3000, 'Orange Money',      CURDATE() + INTERVAL -2 DAY,  'TX4815249451', CONCAT('REC-', YEAR(CURDATE()), '-0011'), 'Mariam Coulibaly');

-- ---------------------------------------------------------------------
-- Caisse : recettes et dépenses hors cotisations
-- ---------------------------------------------------------------------
INSERT INTO operations (id, type, libelle, montant, date, categorie, reference) VALUES
(1, 'recette', 'Don d’un ancien membre', 20000, CURDATE() + INTERVAL -55 DAY, 'Don', ''),
(2, 'depense', 'Impression des affiches de rentrée', 6000, CURDATE() + INTERVAL -47 DAY, 'Communication', 'Facture 0112'),
(3, 'depense', 'Location de la sono (rentrée)', 15000, CURDATE() + INTERVAL -44 DAY, 'Location de salle', 'Reçu 58'),
(4, 'recette', 'Subvention du bureau des étudiants', 50000, CURDATE() + INTERVAL -30 DAY, 'Subvention', 'Virement BDE'),
(5, 'depense', 'Ballons et maillots du tournoi', 22000, CURDATE() + INTERVAL -19 DAY, 'Matériel', 'Facture 2207'),
(6, 'recette', 'Buvette du tournoi', 12500, CURDATE() + INTERVAL -17 DAY, 'Vente', ''),
(7, 'depense', 'Gants et sacs pour la salubrité', 8000, CURDATE() + INTERVAL -6 DAY, 'Matériel', 'Ticket 914');

-- ---------------------------------------------------------------------
-- Annonces
-- ---------------------------------------------------------------------
INSERT INTO annonces (id, titre, texte, date, publique, auteur) VALUES
(1, 'Ouverture des adhésions 2026-2027', 'Les adhésions sont ouvertes ! Remplissez le formulaire en ligne, le bureau valide votre demande sous 48 heures.', TIMESTAMP(CURDATE() + INTERVAL -62 DAY, '09:00:00'), 1, 'Esther Kacou'),
(2, 'Résultats du tournoi de football', 'Bravo à l’équipe de L3 Informatique, championne de cette édition. Merci à tous les participants et aux bénévoles de la buvette.', TIMESTAMP(CURDATE() + INTERVAL -17 DAY, '18:30:00'), 1, 'Grâce N’Guessan'),
(3, 'Cotisation annuelle : dernier rappel', 'La cotisation annuelle de 5 000 FCFA était attendue avant la date limite. Pensez à la régler, par Mobile Money depuis votre espace ou en espèces auprès de la trésorière.', TIMESTAMP(CURDATE() + INTERVAL -15 DAY, '08:00:00'), 0, 'Mariam Coulibaly'),
(4, 'Atelier CV : inscrivez-vous', 'Places limitées à 30. Apportez votre CV actuel, même incomplet : nous le retravaillerons ensemble.', TIMESTAMP(CURDATE() + INTERVAL -8 DAY, '12:00:00'), 1, 'Koffi Yao');

-- ---------------------------------------------------------------------
-- Réunions, comptes rendus, documents, tâches
-- ---------------------------------------------------------------------
INSERT INTO reunions (id, titre, date, heure, lieu, ordre_du_jour, cible, convoquee_le) VALUES
(1, 'Assemblée générale de rentrée', CURDATE() + INTERVAL -40 DAY, '16:00', 'Amphithéâtre A', 'Bilan de l’année passée\nÉlection du bureau\nMontant de la cotisation', 'tous', TIMESTAMP(CURDATE() + INTERVAL -50 DAY, '10:00:00')),
(2, 'Réunion du bureau', CURDATE() + INTERVAL 3 DAY, '18:00', 'Salle du conseil', 'Point financier\nPréparation de la sortie à Grand-Bassam\nSoirée culturelle', 'bureau', TIMESTAMP(CURDATE() + INTERVAL -2 DAY, '10:00:00'));

INSERT INTO comptes_rendus (id, reunion_id, titre, date, contenu, publie_le) VALUES
(1, 1, 'Compte rendu : assemblée générale de rentrée', CURDATE() + INTERVAL -40 DAY,
 'Présents : 41 membres.\n\nDécisions :\n1. Le bureau sortant présente un bilan positif (solde de 38 500 FCFA).\n2. Nouveau bureau élu : Esther Kacou (présidente), Serge Kouassi (vice-président), Koffi Yao (secrétaire général), Mariam Coulibaly (trésorière).\n3. Cotisation annuelle fixée à 5 000 FCFA, payable en deux fois si besoin.',
 TIMESTAMP(CURDATE() + INTERVAL -39 DAY, '10:00:00'));

-- Les trois fichiers PDF de démonstration sont fournis dans uploads/documents/
INSERT INTO documents (id, nom, categorie, type, taille, date, fichier) VALUES
(1, 'Statuts de l’association', 'Statuts', 'PDF', 2526, CURDATE() + INTERVAL -200 DAY, 'demo-statuts.pdf'),
(2, 'Règlement intérieur', 'Règlement intérieur', 'PDF', 1900, CURDATE() + INTERVAL -200 DAY, 'demo-reglement-interieur.pdf'),
(3, 'PV de l’assemblée générale de rentrée', 'Procès-verbal', 'PDF', 1669, CURDATE() + INTERVAL -39 DAY, 'demo-pv-assemblee-generale.pdf');

INSERT INTO taches (id, titre, responsable_id, echeance, fait, reunion_id) VALUES
(1, 'Réserver le car pour Grand-Bassam', 8, CURDATE() + INTERVAL 10 DAY, 0, 2),
(2, 'Préparer le point financier du trimestre', 3, CURDATE() + INTERVAL 2 DAY, 0, 2),
(3, 'Publier les photos du tournoi', 7, CURDATE() + INTERVAL -12 DAY, 1, NULL);

-- ---------------------------------------------------------------------
-- Messages (membres et formulaire de contact)
-- ---------------------------------------------------------------------
INSERT INTO messages (id, auteur_id, nom, email, telephone, sujet, texte, date, source, reponse, date_reponse, repondu_par) VALUES
(1, 1, 'Aya Traoré', 'membre@club.ci', '', 'Proposition d’atelier', 'Bonjour, pourrait-on organiser un atelier de design graphique (Canva, affiches) ? Plusieurs membres sont intéressés.', TIMESTAMP(CURDATE() + INTERVAL -3 DAY, '20:15:00'), 'membre', NULL, NULL, ''),
(2, NULL, 'Paul Brou', 'paul.brou@exemple.ci', '05 00 00 00 10', 'Partenariat', 'Bonjour, je représente une imprimerie de Yamoussoukro et je souhaite vous proposer un partenariat pour vos affiches.', TIMESTAMP(CURDATE() + INTERVAL -1 DAY, '11:40:00'), 'contact', NULL, NULL, ''),
(3, 9, 'Fatou Diallo', 'fatou@club.ci', '', 'Paiement en deux fois', 'Est-il possible de payer la cotisation annuelle en deux fois ?', TIMESTAMP(CURDATE() + INTERVAL -42 DAY, '09:05:00'), 'membre', 'Oui, c’est possible : vous avez déjà réglé 2 500 FCFA, le reste peut être payé avant la fin du mois.', TIMESTAMP(CURDATE() + INTERVAL -41 DAY, '10:00:00'), 'Mariam Coulibaly');

-- ---------------------------------------------------------------------
-- Sondages, réponses possibles et votes
-- ---------------------------------------------------------------------
INSERT INTO sondages (id, question, date_fin, ferme, cree_le) VALUES
(1, 'Quel jour préférez-vous pour les réunions mensuelles ?', CURDATE() + INTERVAL 5 DAY, 0, TIMESTAMP(CURDATE() + INTERVAL -2 DAY, '10:00:00')),
(2, 'Destination de la sortie de cohésion', CURDATE() + INTERVAL -25 DAY, 1, TIMESTAMP(CURDATE() + INTERVAL -35 DAY, '10:00:00'));

INSERT INTO sondage_options (id, sondage_id, libelle, ordre) VALUES
(1, 1, 'Mardi soir', 1), (2, 1, 'Jeudi soir', 2), (3, 1, 'Samedi matin', 3),
(4, 2, 'Grand-Bassam', 1), (5, 2, 'Assinie', 2), (6, 2, 'Parc national de la Comoé', 3);

INSERT INTO votes (sondage_id, membre_id, option_id) VALUES
(1, 2, 2), (1, 6, 3), (1, 8, 2), (1, 13, 3), (1, 12, 3),
(2, 1, 4), (2, 2, 4), (2, 3, 5), (2, 7, 4), (2, 9, 6), (2, 12, 4);

-- ---------------------------------------------------------------------
-- Notifications et lectures
-- ---------------------------------------------------------------------
INSERT INTO notifications (id, cible_type, cible_id, titre, texte, date, lien) VALUES
(1, 'tous', NULL, 'Compte rendu publié', 'Le compte rendu de l’assemblée générale de rentrée est disponible.', TIMESTAMP(CURDATE() + INTERVAL -39 DAY, '10:00:00'), '#/informations?onglet=comptes-rendus'),
(2, 'tous', NULL, 'Nouvelle activité : atelier CV', 'Inscriptions ouvertes pour l’atelier CV et entretien d’embauche.', TIMESTAMP(CURDATE() + INTERVAL -8 DAY, '10:00:00'), '#/activites'),
(3, 'tous', NULL, 'Nouveau sondage', 'Donnez votre avis : quel jour pour les réunions mensuelles ?', TIMESTAMP(CURDATE() + INTERVAL -2 DAY, '10:00:00'), '#/communication?onglet=sondages'),
(4, 'bureau', NULL, 'Convocation : réunion du bureau', CONCAT('Réunion du bureau le ', DATE_FORMAT(CURDATE() + INTERVAL 3 DAY, '%d/%m/%Y'), ' à 18 h, salle du conseil.'), TIMESTAMP(CURDATE() + INTERVAL -2 DAY, '10:00:00'), ''),
(5, 'membre', 1, 'Rappel : sortie à Grand-Bassam', 'Pensez à confirmer votre présence et à régler la participation de 3 000 FCFA.', TIMESTAMP(CURDATE() + INTERVAL -1 DAY, '08:30:00'), '#/cotisations');

INSERT INTO notifications_lues (notification_id, utilisateur_id) VALUES
(1, 1), (1, 2), (1, 3),
(2, 2);

-- ---------------------------------------------------------------------
-- Historique des envois et journal
-- ---------------------------------------------------------------------
INSERT INTO envois (id, canal, cible, cible_libelle, sujet, message, date, auteur, nb_destinataires) VALUES
(1, 'email', '{"type": "tous"}', 'Tous les membres actifs', 'Ouverture des adhésions', 'Les adhésions 2026-2027 sont ouvertes.', TIMESTAMP(CURDATE() + INTERVAL -62 DAY, '10:00:00'), 'Esther Kacou', 10),
(2, 'sms', '{"type": "impayes"}', 'Membres avec un impayé', '', 'Rappel : la cotisation annuelle est attendue. Merci !', TIMESTAMP(CURDATE() + INTERVAL -15 DAY, '10:00:00'), 'Mariam Coulibaly', 3);

INSERT INTO journal (id, date, auteur, action) VALUES
(1, TIMESTAMP(CURDATE() + INTERVAL -3 DAY, '09:12:00'), 'Mariam Coulibaly', 'Paiement enregistré : Koffi Yao, atelier CV (2 000 FCFA)'),
(2, TIMESTAMP(CURDATE() + INTERVAL -2 DAY, '18:02:00'), 'Koffi Yao', 'Réunion convoquée : réunion du bureau'),
(3, TIMESTAMP(CURDATE() + INTERVAL -2 DAY, '18:05:00'), 'Grâce N’Guessan', 'Sondage lancé : jour des réunions mensuelles');
