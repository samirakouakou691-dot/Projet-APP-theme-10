-- =====================================================================
-- Le Grin · 01_structure.sql
-- Rôle : crée toutes les tables de la base MySQL (ou MariaDB).
-- ---------------------------------------------------------------------
-- ATTENTION : ce fichier SUPPRIME puis recrée les tables. Toutes les
-- données existantes sont effacées. À utiliser pour une installation
-- neuve ou pour repartir de zéro.
--
-- Utilisation :
--   - automatique : double-clic sur installer-base.bat (à la racine) ;
--   - à la main : dans phpMyAdmin, créer la base « legrin »
--     (interclassement utf8mb4_unicode_ci), puis onglet « Importer »
--     ce fichier, puis 02_donnees_demo.sql.
--
-- Conventions :
--   - identifiants : entiers auto-incrémentés ;
--   - montants : entiers en FCFA (jamais de virgule) ;
--   - dates seules : DATE ; date + heure : DATETIME (heure d'Abidjan, UTC+0) ;
--   - textes en utf8mb4 (accents, apostrophes typographiques, emojis).
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;   -- permet de supprimer les tables dans n'importe quel ordre

-- Suppression des anciennes tables (de la plus dépendante à la plus simple)
DROP TABLE IF EXISTS envois_simules;
DROP TABLE IF EXISTS sauvegardes;
DROP TABLE IF EXISTS reinitialisations;
DROP TABLE IF EXISTS tentatives_connexion;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS journal;
DROP TABLE IF EXISTS envois;
DROP TABLE IF EXISTS notifications_lues;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS votes;
DROP TABLE IF EXISTS sondage_options;
DROP TABLE IF EXISTS sondages;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS taches;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS comptes_rendus;
DROP TABLE IF EXISTS reunions;
DROP TABLE IF EXISTS annonces;
DROP TABLE IF EXISTS operations;
DROP TABLE IF EXISTS paiements;
DROP TABLE IF EXISTS cotisations;
DROP TABLE IF EXISTS inscriptions;
DROP TABLE IF EXISTS activites;
DROP TABLE IF EXISTS utilisateur_groupes;
DROP TABLE IF EXISTS groupes;
DROP TABLE IF EXISTS utilisateur_permissions;
DROP TABLE IF EXISTS utilisateurs;
DROP TABLE IF EXISTS parametres;

SET FOREIGN_KEY_CHECKS = 1;   -- on réactive le contrôle des liens entre tables


-- ---------------------------------------------------------------------
-- 1. Paramètres de l'association (une seule ligne, id = 1)
-- ---------------------------------------------------------------------
CREATE TABLE parametres (
  id            TINYINT UNSIGNED NOT NULL DEFAULT 1,        -- toujours 1 : il n'y a qu'une association
  nom           VARCHAR(40)  NOT NULL,                      -- nom affiché partout (40 caractères maximum)
  sigle         VARCHAR(10)  NOT NULL DEFAULT '',
  slogan        VARCHAR(150) NOT NULL DEFAULT '',
  mission       TEXT         NULL,                          -- texte de présentation (page d'accueil)
  devise        VARCHAR(6)   NOT NULL DEFAULT 'FCFA',       -- monnaie affichée après les montants
  annee         VARCHAR(20)  NOT NULL DEFAULT '',           -- année associative, ex. 2026-2027
  email         VARCHAR(150) NOT NULL DEFAULT '',
  telephone     VARCHAR(30)  NOT NULL DEFAULT '',
  adresse       VARCHAR(255) NOT NULL DEFAULT '',
  date_creation DATE         NULL,                          -- sert à calculer « X années d'existence »
  logo          VARCHAR(255) NULL,                          -- chemin du logo, ex. uploads/logos/abc.png
  mode_demo     TINYINT(1)   NOT NULL DEFAULT 0,            -- 1 = base de DÉMONSTRATION (comptes de démo affichés, paiements simulés)
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 2. Comptes : membres de l'association et administrateurs techniques
-- ---------------------------------------------------------------------
CREATE TABLE utilisateurs (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  numero         VARCHAR(12)  NULL,                         -- ADH-0007, attribué à la validation de l'adhésion
  nom            VARCHAR(100) NOT NULL,
  prenoms        VARCHAR(150) NOT NULL DEFAULT '',
  email          VARCHAR(190) NOT NULL,                     -- toujours enregistré en minuscules
  telephone      VARCHAR(30)  NOT NULL DEFAULT '',
  mot_de_passe   VARCHAR(255) NOT NULL,                     -- HACHÉ avec password_hash() (jamais en clair)
  mot_de_passe_provisoire TINYINT(1) NOT NULL DEFAULT 0,    -- 1 = donné par le bureau : le site demande de le changer
  role           ENUM('membre','admin') NOT NULL DEFAULT 'membre',
  poste          VARCHAR(40)  NULL,                         -- Président(e), Trésorier(ère)... (NULL pour un admin)
  statut         ENUM('attente','actif','suspendu','radie') NOT NULL DEFAULT 'attente',
  date_adhesion  DATE         NULL,
  date_demande   DATE         NULL,
  photo          VARCHAR(255) NULL,                         -- chemin de la photo, ex. uploads/photos/abc.jpg
  motivation     TEXT         NULL,                         -- texte libre de la demande d'adhésion
  preferences    JSON         NULL,                         -- { "rappels_email": true, "rappels_sms": false }
  cree_le        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY utilisateurs_email_unique (email),             -- deux comptes ne peuvent pas avoir le même e-mail
  UNIQUE KEY utilisateurs_numero_unique (numero)            -- ni le même numéro de membre (NULL autorisé plusieurs fois)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Droits d'accès à l'espace bureau : une ligne par droit
CREATE TABLE utilisateur_permissions (
  utilisateur_id INT UNSIGNED NOT NULL,
  permission     ENUM('membres','finances','activites','reunions','communication','administration') NOT NULL,
  PRIMARY KEY (utilisateur_id, permission),
  CONSTRAINT fk_permissions_utilisateur FOREIGN KEY (utilisateur_id)
    REFERENCES utilisateurs (id) ON DELETE CASCADE          -- compte supprimé = ses droits aussi
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Groupes et commissions (Communication, Sport...)
CREATE TABLE groupes (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom         VARCHAR(80)  NOT NULL,
  description VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  UNIQUE KEY groupes_nom_unique (nom)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Appartenance d'un membre à un groupe (un membre peut être dans plusieurs groupes)
CREATE TABLE utilisateur_groupes (
  utilisateur_id INT UNSIGNED NOT NULL,
  groupe_id      INT UNSIGNED NOT NULL,
  PRIMARY KEY (utilisateur_id, groupe_id),
  CONSTRAINT fk_ug_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE,
  CONSTRAINT fk_ug_groupe      FOREIGN KEY (groupe_id)      REFERENCES groupes (id)      ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 3. Activités et inscriptions
-- ---------------------------------------------------------------------
CREATE TABLE activites (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre            VARCHAR(150) NOT NULL,
  description      TEXT         NULL,
  date             DATE         NOT NULL,
  heure            VARCHAR(5)   NOT NULL DEFAULT '',        -- '14:00' ou vide
  lieu             VARCHAR(150) NOT NULL,
  places           INT UNSIGNED NOT NULL,
  publique         TINYINT(1)   NOT NULL DEFAULT 1,         -- 1 = visible sur le site public
  statut           ENUM('prevue','annulee') NOT NULL DEFAULT 'prevue',
  motif_annulation VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY activites_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Remarque : la cotisation d'une activité payante se trouve dans cotisations.activite_id
-- (le lien n'est écrit qu'à un seul endroit, pour éviter deux informations contradictoires).

CREATE TABLE inscriptions (
  activite_id   INT UNSIGNED NOT NULL,
  membre_id     INT UNSIGNED NOT NULL,
  date          DATETIME     NOT NULL,                      -- moment de l'inscription
  reponse       ENUM('oui','non','peut_etre') NULL,         -- « je serai présent(e) / absent(e) / pas sûr(e) »
  justification VARCHAR(300) NOT NULL DEFAULT '',           -- motif d'absence donné par le membre
  presence      ENUM('P','A','E') NULL,                     -- résultat de l'appel : Présent, Absent, Excusé
  PRIMARY KEY (activite_id, membre_id),                     -- un membre ne s'inscrit qu'une fois
  CONSTRAINT fk_inscriptions_activite FOREIGN KEY (activite_id) REFERENCES activites (id)    ON DELETE CASCADE,
  CONSTRAINT fk_inscriptions_membre   FOREIGN KEY (membre_id)   REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 4. Finances : cotisations, paiements, caisse
-- ---------------------------------------------------------------------
CREATE TABLE cotisations (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  libelle     VARCHAR(150) NOT NULL,
  montant     INT UNSIGNED NOT NULL,                        -- montant dû par chaque membre concerné
  echeance    DATE         NOT NULL,                        -- date limite de paiement
  periode     VARCHAR(150) NOT NULL DEFAULT '',
  activite_id INT UNSIGNED NULL,                            -- NULL = tous les membres actifs ; sinon les inscrits de l'activité
  PRIMARY KEY (id),
  CONSTRAINT fk_cotisations_activite FOREIGN KEY (activite_id)
    REFERENCES activites (id) ON DELETE CASCADE             -- activité supprimée = sa participation aussi
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE paiements (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  membre_id      INT UNSIGNED NULL,                         -- NULL si le membre a été supprimé depuis
  membre_nom     VARCHAR(255) NOT NULL,                     -- copié : le reçu reste lisible même sans le membre
  cotisation_id  INT UNSIGNED NOT NULL,
  montant        INT UNSIGNED NOT NULL,
  mode           VARCHAR(30)  NOT NULL,                     -- Espèces, Orange Money, Wave...
  date           DATE         NOT NULL,
  reference      VARCHAR(100) NOT NULL DEFAULT '',          -- numéro de transaction Mobile Money, de facture...
  numero_recu    VARCHAR(20)  NULL,                         -- REC-2026-0012 (rempli juste après l'insertion)
  enregistre_par VARCHAR(255) NOT NULL DEFAULT '',
  cree_le        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY paiements_recu_unique (numero_recu),
  KEY paiements_membre_cotisation (membre_id, cotisation_id),
  CONSTRAINT fk_paiements_membre FOREIGN KEY (membre_id)
    REFERENCES utilisateurs (id) ON DELETE SET NULL,        -- on GARDE le paiement (comptabilité)
  CONSTRAINT fk_paiements_cotisation FOREIGN KEY (cotisation_id)
    REFERENCES cotisations (id) ON DELETE RESTRICT          -- interdit de supprimer une cotisation déjà payée
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Caisse : recettes et dépenses autres que les cotisations
CREATE TABLE operations (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  type      ENUM('recette','depense') NOT NULL,
  libelle   VARCHAR(150) NOT NULL,
  montant   INT UNSIGNED NOT NULL,
  date      DATE         NOT NULL,
  categorie VARCHAR(50)  NOT NULL DEFAULT 'Autre',
  reference VARCHAR(100) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  KEY operations_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 5. Informations : annonces, réunions, comptes rendus, documents, tâches
-- ---------------------------------------------------------------------
CREATE TABLE annonces (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre    VARCHAR(150) NOT NULL,
  texte    TEXT         NOT NULL,
  date     DATETIME     NOT NULL,
  publique TINYINT(1)   NOT NULL DEFAULT 0,                 -- 1 = visible aussi sur le site public
  auteur   VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reunions (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre         VARCHAR(150) NOT NULL,
  date          DATE         NOT NULL,
  heure         VARCHAR(5)   NOT NULL DEFAULT '',
  lieu          VARCHAR(150) NOT NULL,
  ordre_du_jour TEXT         NULL,
  cible         ENUM('tous','bureau') NOT NULL DEFAULT 'tous', -- qui est convoqué
  convoquee_le  DATETIME     NULL,                          -- date d'envoi des convocations
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE comptes_rendus (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  reunion_id INT UNSIGNED NULL,
  titre      VARCHAR(150) NOT NULL,
  date       DATE         NOT NULL,
  contenu    MEDIUMTEXT   NOT NULL,
  publie_le  DATETIME     NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_cr_reunion FOREIGN KEY (reunion_id)
    REFERENCES reunions (id) ON DELETE SET NULL             -- la réunion supprimée, le compte rendu reste
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE documents (
  id        INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nom       VARCHAR(150) NOT NULL,
  categorie VARCHAR(50)  NOT NULL DEFAULT 'Autre',
  type      VARCHAR(10)  NOT NULL DEFAULT '',               -- extension en majuscules : PDF, DOCX...
  taille    INT UNSIGNED NOT NULL DEFAULT 0,                -- en octets
  date      DATE         NOT NULL,
  fichier   VARCHAR(100) NULL,                              -- nom du fichier dans uploads/documents/
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE taches (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre          VARCHAR(200) NOT NULL,
  responsable_id INT UNSIGNED NULL,
  echeance       DATE         NULL,
  fait           TINYINT(1)   NOT NULL DEFAULT 0,
  reunion_id     INT UNSIGNED NULL,
  PRIMARY KEY (id),
  CONSTRAINT fk_taches_responsable FOREIGN KEY (responsable_id) REFERENCES utilisateurs (id) ON DELETE SET NULL,
  CONSTRAINT fk_taches_reunion     FOREIGN KEY (reunion_id)     REFERENCES reunions (id)     ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 6. Communication : messages, sondages, notifications, envois
-- ---------------------------------------------------------------------
-- Messages reçus : d'un membre (espace membre) ou d'un visiteur (formulaire de contact)
CREATE TABLE messages (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  auteur_id    INT UNSIGNED NULL,                           -- NULL = visiteur du site public
  nom          VARCHAR(255) NOT NULL,
  email        VARCHAR(190) NOT NULL DEFAULT '',
  telephone    VARCHAR(30)  NOT NULL DEFAULT '',
  sujet        VARCHAR(150) NOT NULL,
  texte        TEXT         NOT NULL,
  date         DATETIME     NOT NULL,
  source       ENUM('membre','contact') NOT NULL,
  reponse      TEXT         NULL,                           -- NULL tant que le bureau n'a pas répondu
  date_reponse DATETIME     NULL,
  repondu_par  VARCHAR(255) NOT NULL DEFAULT '',
  PRIMARY KEY (id),
  CONSTRAINT fk_messages_auteur FOREIGN KEY (auteur_id) REFERENCES utilisateurs (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sondages (
  id       INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question VARCHAR(255) NOT NULL,
  date_fin DATE         NULL,                               -- après cette date, le sondage est fermé
  ferme    TINYINT(1)   NOT NULL DEFAULT 0,                 -- 1 = fermé à la main par le bureau
  cree_le  DATETIME     NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sondage_options (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sondage_id INT UNSIGNED NOT NULL,
  libelle    VARCHAR(150) NOT NULL,
  ordre      TINYINT UNSIGNED NOT NULL DEFAULT 0,           -- ordre d'affichage des réponses
  PRIMARY KEY (id),
  CONSTRAINT fk_options_sondage FOREIGN KEY (sondage_id) REFERENCES sondages (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE votes (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  sondage_id INT UNSIGNED NOT NULL,
  membre_id  INT UNSIGNED NULL,                             -- NULL si le membre a été supprimé (le vote compte toujours)
  option_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY votes_un_par_membre (sondage_id, membre_id),   -- un seul vote par membre et par sondage
  CONSTRAINT fk_votes_sondage FOREIGN KEY (sondage_id) REFERENCES sondages (id)        ON DELETE CASCADE,
  CONSTRAINT fk_votes_membre  FOREIGN KEY (membre_id)  REFERENCES utilisateurs (id)    ON DELETE SET NULL,
  CONSTRAINT fk_votes_option  FOREIGN KEY (option_id)  REFERENCES sondage_options (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Notifications affichées dans la cloche du site
CREATE TABLE notifications (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cible_type ENUM('tous','membre','groupe','bureau') NOT NULL, -- à qui elle s'adresse
  cible_id   INT UNSIGNED NULL,                             -- id du membre ou du groupe (sinon NULL)
  titre      VARCHAR(200) NOT NULL,
  texte      TEXT         NULL,
  date       DATETIME     NOT NULL,
  lien       VARCHAR(255) NOT NULL DEFAULT '',              -- page à ouvrir au clic, ex. #/cotisations
  PRIMARY KEY (id),
  KEY notifications_cible (cible_type, cible_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Qui a déjà lu quelle notification
CREATE TABLE notifications_lues (
  notification_id INT UNSIGNED NOT NULL,
  utilisateur_id  INT UNSIGNED NOT NULL,
  PRIMARY KEY (notification_id, utilisateur_id),
  CONSTRAINT fk_nl_notification FOREIGN KEY (notification_id) REFERENCES notifications (id) ON DELETE CASCADE,
  CONSTRAINT fk_nl_utilisateur  FOREIGN KEY (utilisateur_id)  REFERENCES utilisateurs (id)  ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Historique des envois groupés (notification, e-mail, SMS, WhatsApp)
CREATE TABLE envois (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  canal            VARCHAR(20)  NOT NULL,
  cible            JSON         NULL,                       -- { "type": "groupe", "id": 2 }
  cible_libelle    VARCHAR(255) NOT NULL DEFAULT '',
  sujet            VARCHAR(200) NOT NULL DEFAULT '',
  message          TEXT         NOT NULL,
  date             DATETIME     NOT NULL,
  auteur           VARCHAR(255) NOT NULL DEFAULT '',
  nb_destinataires INT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 7. Administration : journal, sauvegardes
-- ---------------------------------------------------------------------
-- Journal : trace de chaque action importante (qui, quand, quoi)
CREATE TABLE journal (
  id     INT UNSIGNED NOT NULL AUTO_INCREMENT,
  date   DATETIME     NOT NULL,
  auteur VARCHAR(255) NOT NULL,
  action VARCHAR(500) NOT NULL,
  PRIMARY KEY (id),
  KEY journal_date (date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Liste des sauvegardes (le contenu est un fichier JSON dans backend/stockage/sauvegardes/)
CREATE TABLE sauvegardes (
  id      INT UNSIGNED NOT NULL AUTO_INCREMENT,
  date    DATETIME     NOT NULL,
  auteur  VARCHAR(255) NOT NULL,
  taille  INT UNSIGNED NOT NULL DEFAULT 0,                  -- en octets
  fichier VARCHAR(100) NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 8. Sécurité : sessions, tentatives de connexion, mots de passe oubliés
-- ---------------------------------------------------------------------
-- Une ligne par appareil connecté. On ne garde que l'EMPREINTE du jeton (SHA-256) :
-- même si quelqu'un vole la base, il ne peut pas se connecter avec.
CREATE TABLE sessions (
  jeton_hash     CHAR(64)     NOT NULL,
  utilisateur_id INT UNSIGNED NOT NULL,
  cree_le        DATETIME     NOT NULL,
  expire_le      DATETIME     NOT NULL,
  PRIMARY KEY (jeton_hash),
  KEY sessions_utilisateur (utilisateur_id),
  CONSTRAINT fk_sessions_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Compteur d'échecs de connexion par e-mail (verrouillage 15 min après 5 échecs)
CREATE TABLE tentatives_connexion (
  email         VARCHAR(190) NOT NULL,
  nb            INT UNSIGNED NOT NULL DEFAULT 0,
  bloque_jusqua DATETIME     NULL,
  PRIMARY KEY (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Liens « mot de passe oublié » (valables 1 heure, empreinte du jeton seulement)
CREATE TABLE reinitialisations (
  jeton_hash     CHAR(64)     NOT NULL,
  utilisateur_id INT UNSIGNED NOT NULL,
  expire_le      DATETIME     NOT NULL,
  PRIMARY KEY (jeton_hash),
  CONSTRAINT fk_reinit_utilisateur FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ---------------------------------------------------------------------
-- 9. Boîte d'envoi simulée (e-mails et SMS)
-- ---------------------------------------------------------------------
-- Tant qu'aucun service d'envoi (Brevo, API SMS...) n'est branché, chaque
-- e-mail ou SMS que le site « enverrait » est écrit ici. On peut le lire
-- dans phpMyAdmin pour montrer au jury ce qui serait parti.
CREATE TABLE envois_simules (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  date         DATETIME     NOT NULL,
  canal        ENUM('email','sms') NOT NULL,
  destinataire VARCHAR(190) NOT NULL,
  sujet        VARCHAR(200) NOT NULL DEFAULT '',
  texte        TEXT         NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
