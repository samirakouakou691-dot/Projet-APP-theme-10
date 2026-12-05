<?php
/* =====================================================================
   Le Grin · routes/administration.php
   Routes réservées au droit « administration » : comptes et droits,
   paramètres de l'association (nom, logo...), sauvegardes, journal.
   ===================================================================== */
declare(strict_types=1);

/** Ligne du journal au format du frontend. */
function rep_journal(array $j): array
{
    return ['id' => (int) $j['id'], 'date' => $j['date'], 'auteur' => $j['auteur'], 'action' => $j['action']];
}

/* ---------------------------------------------------------------------
   Comptes et droits
   --------------------------------------------------------------------- */

/* GET /comptes -> administrateurs techniques + membres qui ont au moins un droit */
route('GET', '/comptes', function (array $req) {
    exiger($req, 'administration');
    $liste = completer_utilisateurs(lignes("SELECT * FROM utilisateurs u
        WHERE u.role = 'admin' OR EXISTS (SELECT 1 FROM utilisateur_permissions p WHERE p.utilisateur_id = u.id) ORDER BY u.id"));
    return array_map(fn($x) => [
        'id' => (int) $x['id'], 'nom' => $x['nom'], 'prenoms' => $x['prenoms'], 'email' => $x['email'], 'role' => $x['role'],
        'poste' => $x['poste'], 'statut' => $x['statut'], 'photo' => $x['photo'], 'permissions' => $x['permissions'],
    ], $liste);
});

/* POST /comptes { nom, prenoms, email, mot_de_passe, permissions } -> crée un administrateur technique */
route('POST', '/comptes', function (array $req) {
    exiger($req, 'administration');
    $d = $req['donnees'];
    $email = mb_strtolower(texte($d['email'] ?? '', 190));
    $permissions = filtrer_permissions($d['permissions'] ?? []);
    valider([
        'nom'          => texte($d['nom'] ?? '') === '' ? 'Le nom est obligatoire.' : '',
        'email'        => !email_valide($email) ? 'Adresse e-mail invalide.' : (email_deja_pris($email) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
        'mot_de_passe' => erreur_mot_de_passe($d['mot_de_passe'] ?? ''),
        'permissions'  => !$permissions ? 'Cochez au moins un droit.' : '',
    ]);
    $id = transaction(function () use ($d, $email, $permissions) {
        $id = inserer('utilisateurs', [
            'nom'           => texte($d['nom'], 100),
            'prenoms'       => texte($d['prenoms'] ?? '', 150),
            'email'         => $email,
            'telephone'     => texte($d['telephone'] ?? '', 30),
            'mot_de_passe'  => hacher_mot_de_passe($d['mot_de_passe']),
            'mot_de_passe_provisoire' => 1,                       // choisi par un autre : à changer
            'role'          => 'admin',
            'poste'         => null,
            'statut'        => 'actif',
            'date_adhesion' => aujourdhui(),
            'motivation'    => '',
            'preferences'   => json_encode(PREFERENCES_DEFAUT),
        ]);
        definir_permissions($id, $permissions);
        return $id;
    });
    $x = charger_utilisateur($id);
    journaliser($req, 'Compte administrateur créé : ' . nom_complet($x));
    return rep_utilisateur($x);
});

/* POST /comptes/:id/mot-de-passe -> nouveau mot de passe provisoire (comptes admin et bureau) */
route('POST', '/comptes/:id/mot-de-passe', function (array $req) {
    $moi = exiger($req, 'administration');
    return nouveau_mot_de_passe_provisoire($req, $moi, trouver_utilisateur($req['params']['id'], 'Compte'));
});

/* PUT /comptes/:id/permissions { permissions } */
route('PUT', '/comptes/:id/permissions', function (array $req) {
    $moi = exiger($req, 'administration');
    $x = trouver_utilisateur($req['params']['id'], 'Compte');
    $permissions = filtrer_permissions($req['donnees']['permissions'] ?? []);
    if ((int) $x['id'] === (int) $moi['id'] && !in_array('administration', $permissions, true)) {
        erreur(409, 'Vous ne pouvez pas retirer votre propre droit « Administration ».');
    }
    if ($x['role'] === 'admin' && !$permissions) {
        erreur(409, 'Un compte administrateur doit garder au moins un droit.');
    }
    verifier_dernier_admin($x, $permissions);
    transaction(fn() => definir_permissions((int) $x['id'], $permissions));
    journaliser($req, 'Droits de ' . nom_complet($x) . ' : ' . ($permissions ? implode(', ', $permissions) : 'aucun'));
    return rep_utilisateur(charger_utilisateur((int) $x['id']));
});

/* DELETE /comptes/:id -> seulement les administrateurs techniques, jamais soi-même */
route('DELETE', '/comptes/:id', function (array $req) {
    $moi = exiger($req, 'administration');
    $x = trouver_utilisateur($req['params']['id'], 'Compte');
    if ((int) $x['id'] === (int) $moi['id']) {
        erreur(409, 'Vous ne pouvez pas supprimer votre propre compte.');
    }
    if ($x['role'] !== 'admin') {
        erreur(409, 'Pour un membre du bureau, retirez ses droits au lieu de supprimer son compte.');
    }
    verifier_dernier_admin($x, []);
    sql('DELETE FROM utilisateurs WHERE id = ?', [$x['id']]);
    supprimer_fichier($x['photo']);
    journaliser($req, 'Compte administrateur supprimé : ' . nom_complet($x));
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Paramètres de l'association
   --------------------------------------------------------------------- */

/* PUT /parametres { nom, sigle, slogan, mission, devise, annee, email, telephone, adresse } */
route('PUT', '/parametres', function (array $req) {
    exiger($req, 'administration');
    $d = $req['donnees'];
    $nom = texte($d['nom'] ?? '', 200);
    $devise = texte($d['devise'] ?? '', 50);
    $email = texte($d['email'] ?? '', 150);
    valider([
        'nom'    => $nom === '' ? 'Le nom est obligatoire.' : (mb_strlen($nom) > 40 ? '40 caractères maximum.' : ''),
        'devise' => $devise === '' ? 'La devise est obligatoire.' : (mb_strlen($devise) > 6 ? '6 caractères maximum.' : ''),
        'email'  => $email !== '' && !email_valide($email) ? 'Adresse e-mail invalide.' : '',
    ]);
    // Longueur maximale de chaque champ (taille de la colonne dans la base)
    $tailles = ['nom' => 40, 'sigle' => 10, 'slogan' => 150, 'mission' => 2000, 'devise' => 6, 'annee' => 20, 'email' => 150, 'telephone' => 30, 'adresse' => 255];
    $champs = [];
    foreach ($tailles as $cle => $max) {
        if (array_key_exists($cle, $d)) {                            // seuls les champs envoyés sont modifiés
            $champs[$cle] = texte($d[$cle], $max);
        }
    }
    modifier('parametres', 1, $champs);
    journaliser($req, 'Paramètres modifiés');
    return parametres(true);
});

/* POST /parametres/logo (multipart, champ « logo ») */
route('POST', '/parametres/logo', function (array $req) {
    exiger($req, 'administration');
    $f = fichier_recu($req, 'logo');
    if (!$f) {
        erreur(422, 'Choisissez une image (PNG ou JPG).', ['logo' => 'Format non accepté.']);
    }
    $url = enregistrer_image($f, 'logo', 'logos', 2 * 1048576, 600);
    supprimer_fichier(parametres()['logo']);
    sql('UPDATE parametres SET logo = ? WHERE id = 1', [$url]);
    journaliser($req, 'Logo modifié');
    return parametres(true);
});

/* DELETE /parametres/logo */
route('DELETE', '/parametres/logo', function (array $req) {
    exiger($req, 'administration');
    supprimer_fichier(parametres()['logo']);
    sql('UPDATE parametres SET logo = NULL WHERE id = 1');
    journaliser($req, 'Logo supprimé');
    return parametres(true);
});

/* ---------------------------------------------------------------------
   Sauvegardes
   Une sauvegarde = un fichier JSON avec le contenu de toutes les tables
   (sauf les sessions et les jetons, qui n'ont pas à être restaurés).
   Les fichiers envoyés (photos, documents) ne sont pas dans la sauvegarde :
   copier aussi le dossier uploads/ pour une sauvegarde complète.
   --------------------------------------------------------------------- */

/** Tables sauvegardées, dans un ordre qui respecte les liens entre elles. */
const TABLES_SAUVEGARDEES = [
    'parametres', 'groupes', 'utilisateurs', 'utilisateur_permissions', 'utilisateur_groupes',
    'activites', 'inscriptions', 'cotisations', 'paiements', 'operations', 'annonces',
    'reunions', 'comptes_rendus', 'documents', 'taches', 'messages',
    'sondages', 'sondage_options', 'votes', 'notifications', 'notifications_lues',
    'envois', 'journal', 'envois_simules',
];

/** Dossier des fichiers de sauvegarde (privé : jamais accessible depuis le web). */
const DOSSIER_SAUVEGARDES = __DIR__ . '/../stockage/sauvegardes';

/** Nombre de sauvegardes gardées (les plus anciennes sont effacées). */
const SAUVEGARDES_GARDEES = 10;

function rep_sauvegarde(array $s): array
{
    return ['id' => (int) $s['id'], 'date' => $s['date'], 'auteur' => $s['auteur'], 'taille' => (int) $s['taille']];
}

/** Charge une sauvegarde (ligne + contenu du fichier décodé) ou renvoie 404. */
function lire_sauvegarde($id): array
{
    $s = entier($id) !== null ? ligne('SELECT * FROM sauvegardes WHERE id = ?', [entier($id)]) : null;
    $chemin = $s ? DOSSIER_SAUVEGARDES . '/' . basename($s['fichier']) : '';
    if (!$s || !is_file($chemin)) {
        erreur(404, 'Sauvegarde introuvable.');
    }
    $contenu = json_decode((string) file_get_contents($chemin), true);
    if (!is_array($contenu) || ($contenu['application'] ?? '') !== 'Le Grin' || !is_array($contenu['tables'] ?? null)) {
        erreur(409, 'Ce fichier de sauvegarde est abîmé.');
    }
    return [$s, $contenu];
}

/* GET /sauvegardes */
route('GET', '/sauvegardes', function (array $req) {
    exiger($req, 'administration');
    return array_map('rep_sauvegarde', lignes('SELECT * FROM sauvegardes ORDER BY date DESC, id DESC'));
});

/* POST /sauvegardes -> photographie de toutes les tables */
route('POST', '/sauvegardes', function (array $req) {
    $moi = exiger($req, 'administration');
    $tables = [];
    foreach (TABLES_SAUVEGARDEES as $t) {
        $tables[$t] = sql('SELECT * FROM `' . $t . '`')->fetchAll();   // valeurs brutes, sans conversion
    }
    $json = json_encode(['application' => 'Le Grin', 'format' => 1, 'date' => maintenant(), 'tables' => $tables], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    if (!is_dir(DOSSIER_SAUVEGARDES)) {
        mkdir(DOSSIER_SAUVEGARDES, 0775, true);
    }
    $fichier = 'sauvegarde-' . date('Ymd-His') . '-' . aleatoire(4) . '.json';
    if (file_put_contents(DOSSIER_SAUVEGARDES . '/' . $fichier, $json) === false) {
        erreur(500, 'Impossible d’écrire le fichier de sauvegarde.');
    }
    $id = inserer('sauvegardes', ['date' => maintenant(), 'auteur' => nom_complet($moi), 'taille' => strlen($json), 'fichier' => $fichier]);
    // On ne garde que les plus récentes
    foreach (lignes('SELECT id, fichier FROM sauvegardes ORDER BY date DESC, id DESC LIMIT 1000 OFFSET ' . SAUVEGARDES_GARDEES) as $vieille) {
        @unlink(DOSSIER_SAUVEGARDES . '/' . basename($vieille['fichier']));
        sql('DELETE FROM sauvegardes WHERE id = ?', [$vieille['id']]);
    }
    journaliser($req, 'Sauvegarde effectuée');
    return rep_sauvegarde(ligne('SELECT * FROM sauvegardes WHERE id = ?', [$id]));
});

/* POST /sauvegardes/:id/restaurer -> remet toutes les tables dans l'état de la sauvegarde */
route('POST', '/sauvegardes/:id/restaurer', function (array $req) {
    exiger($req, 'administration');
    [$s, $contenu] = lire_sauvegarde($req['params']['id']);
    $pdo = bd();
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');                        // on vide et on remplit sans se soucier de l'ordre
    try {
        transaction(function () use ($contenu) {
            foreach (TABLES_SAUVEGARDEES as $t) {
                sql('DELETE FROM `' . $t . '`');
                $colonnesExistantes = colonne('SHOW COLUMNS FROM `' . $t . '`');
                foreach ($contenu['tables'][$t] ?? [] as $ligneSauvee) {
                    // On ne garde que les colonnes qui existent vraiment dans la table (sécurité)
                    $ligneSauvee = array_intersect_key((array) $ligneSauvee, array_flip($colonnesExistantes));
                    if ($ligneSauvee) {
                        inserer($t, $ligneSauvee);
                    }
                }
            }
        });
    } finally {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
    }
    journaliser($req, 'Restauration de la sauvegarde du ' . format_date_heure($s['date']));
    return ['ok' => true];
});

/* GET /sauvegardes/:id/telecharger -> contenu JSON (le frontend en fait un fichier) */
route('GET', '/sauvegardes/:id/telecharger', function (array $req) {
    exiger($req, 'administration');
    [, $contenu] = lire_sauvegarde($req['params']['id']);
    return $contenu;
});

/* ---------------------------------------------------------------------
   Journal
   --------------------------------------------------------------------- */

/* GET /journal?q= -> 200 dernières lignes, avec recherche */
route('GET', '/journal', function (array $req) {
    exiger($req, 'administration');
    $q = texte($req['donnees']['q'] ?? '', 100);
    if ($q !== '') {
        return array_map('rep_journal', lignes("SELECT * FROM journal WHERE CONCAT(auteur, ' ', action) LIKE ? ORDER BY date DESC, id DESC LIMIT 200", ['%' . addcslashes($q, '%_\\') . '%']));
    }
    return array_map('rep_journal', lignes('SELECT * FROM journal ORDER BY date DESC, id DESC LIMIT 200'));
});
