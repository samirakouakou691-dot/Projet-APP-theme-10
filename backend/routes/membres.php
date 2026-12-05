<?php
/* =====================================================================
   Le Grin · routes/membres.php
   Routes des membres :
   - annuaire (tout membre connecté) ;
   - gestion (droit « membres ») : liste, fiche, ajout, modification,
     changement de statut (valider une adhésion, suspendre...), suppression ;
   - groupes et commissions.
   ===================================================================== */
declare(strict_types=1);

/* GET /annuaire -> membres actifs ; e-mail et téléphone seulement pour le bureau */
route('GET', '/annuaire', function (array $req) {
    connecte($req);
    $liste = completer_utilisateurs(lignes("SELECT * FROM utilisateurs WHERE role = 'membre' AND statut = 'actif' ORDER BY nom, prenoms"));
    usort($liste, fn($a, $b) => ordre_poste($a['poste']) <=> ordre_poste($b['poste']));  // le bureau d'abord, puis par nom
    return array_map(function ($x) {
        $o = ['id' => (int) $x['id'], 'nom' => $x['nom'], 'prenoms' => $x['prenoms'], 'poste' => $x['poste'], 'photo' => $x['photo'], 'groupes' => noms_groupes($x['groupes'])];
        if ($x['poste'] && $x['poste'] !== 'Membre') {               // contacts publiés seulement pour le bureau
            $o['email'] = $x['email'];
            $o['telephone'] = $x['telephone'];
        }
        return $o;
    }, $liste);
});

/* GET /membres?q=&statut=&groupe= */
route('GET', '/membres', function (array $req) {
    exiger($req, 'membres');
    $f = $req['donnees'];
    $conditions = ["u.role = 'membre'"];
    $params = [];
    if (isset(STATUTS[$f['statut'] ?? ''])) {
        $conditions[] = 'u.statut = ?';
        $params[] = $f['statut'];
    }
    if (entier($f['groupe'] ?? null)) {
        $conditions[] = 'EXISTS (SELECT 1 FROM utilisateur_groupes g WHERE g.utilisateur_id = u.id AND g.groupe_id = ?)';
        $params[] = entier($f['groupe']);
    }
    $q = texte($f['q'] ?? '', 100);
    if ($q !== '') {
        // Recherche dans le nom, l'e-mail, le téléphone et le numéro (sans tenir compte des majuscules ni des accents)
        $conditions[] = "CONCAT_WS(' ', u.prenoms, u.nom, u.nom, u.email, u.telephone, IFNULL(u.numero, '')) LIKE ?";
        $params[] = '%' . addcslashes($q, '%_\\') . '%';
    }
    $liste = lignes('SELECT u.* FROM utilisateurs u WHERE ' . implode(' AND ', $conditions) . ' ORDER BY u.nom, u.prenoms', $params);
    return array_map('rep_utilisateur', completer_utilisateurs($liste));
});

/* GET /membres/:id -> fiche + situation des cotisations + paiements + nombre d'activités */
route('GET', '/membres/:id', function (array $req) {
    exiger($req, 'membres');
    $x = trouver_utilisateur($req['params']['id']);
    $o = rep_utilisateur($x);
    $o['cotisations'] = $x['role'] === 'membre' ? fin_cotisations_de(fin_charger(), (int) $x['id']) : [];
    $o['paiements'] = array_map('rep_paiement', lignes(SQL_PAIEMENTS . ' WHERE p.membre_id = ? ORDER BY p.date DESC, p.id DESC', [$x['id']]));
    $o['activites'] = (int) valeur('SELECT COUNT(*) FROM inscriptions WHERE membre_id = ?', [$x['id']]);
    return $o;
});

/** Contrôle des champs d'une fiche membre. */
function valider_membre(array $d, ?int $id): void
{
    $email = mb_strtolower(texte($d['email'] ?? '', 190));
    $poste = $d['poste'] ?? '';
    valider([
        'nom'       => texte($d['nom'] ?? '') === '' ? 'Le nom est obligatoire.' : '',
        'prenoms'   => texte($d['prenoms'] ?? '') === '' ? 'Les prénoms sont obligatoires.' : '',
        'email'     => !email_valide($email) ? 'Adresse e-mail invalide.' : (email_deja_pris($email, $id) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
        'telephone' => !telephone_valide($d['telephone'] ?? '') ? 'Numéro de téléphone invalide.' : '',
        'poste'     => $poste !== '' && $poste !== null && !in_array($poste, POSTES, true) ? 'Poste inconnu.' : '',
    ]);
}

/* POST /membres -> membre ajouté directement par le bureau (actif, numéro attribué, invitation envoyée) */
route('POST', '/membres', function (array $req) {
    $moi = exiger($req, 'membres');
    $d = $req['donnees'];
    valider_membre($d, null);
    $temporaire = mot_de_passe_provisoire();                         // à transmettre au membre, qui le changera
    $id = transaction(function () use ($d, $moi, $temporaire) {
        $id = inserer('utilisateurs', [
            'nom'           => texte($d['nom'], 100),
            'prenoms'       => texte($d['prenoms'], 150),
            'email'         => mb_strtolower(texte($d['email'], 190)),
            'telephone'     => texte($d['telephone'], 30),
            'mot_de_passe'  => hacher_mot_de_passe($temporaire),
            'mot_de_passe_provisoire' => 1,
            'role'          => 'membre',
            'poste'         => in_array($d['poste'] ?? '', POSTES, true) ? $d['poste'] : 'Membre',
            'statut'        => 'actif',
            'date_adhesion' => aujourdhui(),
            'date_demande'  => aujourdhui(),
            'motivation'    => '',
            'preferences'   => json_encode(PREFERENCES_DEFAUT),
        ]);
        definir_groupes($id, $d['groupes'] ?? []);
        if (a_perm($moi, 'administration')) {                        // seuls les administrateurs donnent des droits
            definir_permissions($id, filtrer_permissions($d['permissions'] ?? []));
        }
        attribuer_numero($id);
        return $id;
    });
    $x = charger_utilisateur($id);
    envoyer_courriel($x['email'], 'Bienvenue dans l’association',
        'Bonjour ' . nom_complet($x) . ",\n\nVotre compte a été créé par le bureau. Numéro de membre : " . $x['numero']
        . "\nAdresse : " . url_site() . "index.html#/connexion\nE-mail : " . $x['email'] . "\nMot de passe provisoire : " . $temporaire
        . "\n\nPensez à le changer dans « Mon profil » dès votre première connexion.");
    journaliser($req, 'Membre ajouté : ' . nom_complet($x));
    $o = rep_utilisateur($x);
    // Montré UNE fois au membre du bureau qui a créé le compte : il le transmet (WhatsApp, en main propre).
    // Il n'est enregistré nulle part en clair. Le membre devra le changer à sa première connexion.
    $o['mot_de_passe_temporaire'] = $temporaire;
    return $o;
});

/**
 * Donne un nouveau mot de passe provisoire à un compte (mot de passe oublié sans e-mail).
 * Garde-fou : un compte qui a des droits (bureau) ou un compte administrateur ne peut être
 * réinitialisé que par quelqu'un qui a le droit « administration ». Sinon, une personne qui
 * gère seulement les membres pourrait prendre le compte du président.
 */
function nouveau_mot_de_passe_provisoire(array $req, array $moi, array $x): array
{
    if ((int) $x['id'] === (int) $moi['id']) {
        erreur(409, 'Pour votre propre compte, utilisez Mon profil › Sécurité.');
    }
    if (($x['role'] === 'admin' || $x['permissions']) && !a_perm($moi, 'administration')) {
        erreur(403, 'Seul un administrateur peut réinitialiser le mot de passe d’un membre du bureau.');
    }
    $temporaire = mot_de_passe_provisoire();
    sql('UPDATE utilisateurs SET mot_de_passe = ?, mot_de_passe_provisoire = 1 WHERE id = ?', [hacher_mot_de_passe($temporaire), $x['id']]);
    sql('DELETE FROM tentatives_connexion WHERE email = ?', [$x['email']]);     // le verrou éventuel est levé
    sql('DELETE FROM reinitialisations WHERE utilisateur_id = ?', [$x['id']]);  // les anciens liens ne servent plus
    fermer_sessions((int) $x['id']);                                            // déconnecte tous ses appareils
    journaliser($req, 'Nouveau mot de passe provisoire : ' . nom_complet($x));
    return ['message' => 'Nouveau mot de passe provisoire créé.', 'mot_de_passe_temporaire' => $temporaire];
}

/* POST /membres/:id/mot-de-passe -> nouveau mot de passe provisoire pour un membre */
route('POST', '/membres/:id/mot-de-passe', function (array $req) {
    $moi = exiger($req, 'membres');
    $x = trouver_utilisateur($req['params']['id']);
    if ($x['role'] !== 'membre') {
        erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    }
    return nouveau_mot_de_passe_provisoire($req, $moi, $x);
});

/* PUT /membres/:id -> les droits ne sont pris en compte que si l'auteur a « administration » */
route('PUT', '/membres/:id', function (array $req) {
    $moi = exiger($req, 'membres');
    $x = trouver_utilisateur($req['params']['id']);
    $d = $req['donnees'];
    if ($x['role'] !== 'membre') {
        erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    }
    valider_membre($d, (int) $x['id']);
    $nouvellesPermissions = null;
    if (isset($d['permissions']) && is_array($d['permissions']) && a_perm($moi, 'administration')) {
        $nouvellesPermissions = filtrer_permissions($d['permissions']);
        if ((int) $x['id'] === (int) $moi['id'] && !in_array('administration', $nouvellesPermissions, true)) {
            erreur(409, 'Vous ne pouvez pas retirer votre propre droit « Administration ».');
        }
        verifier_dernier_admin($x, $nouvellesPermissions);
    }
    transaction(function () use ($x, $d, $nouvellesPermissions) {
        $champs = [
            'nom'       => texte($d['nom'], 100),
            'prenoms'   => texte($d['prenoms'], 150),
            'email'     => mb_strtolower(texte($d['email'], 190)),
            'telephone' => texte($d['telephone'], 30),
        ];
        if (in_array($d['poste'] ?? '', POSTES, true)) {
            $champs['poste'] = $d['poste'];
        }
        modifier('utilisateurs', (int) $x['id'], $champs);
        if (isset($d['groupes']) && is_array($d['groupes'])) {
            definir_groupes((int) $x['id'], $d['groupes']);
        }
        if ($nouvellesPermissions !== null) {
            definir_permissions((int) $x['id'], $nouvellesPermissions);
        }
    });
    $x = charger_utilisateur((int) $x['id']);
    journaliser($req, 'Fiche modifiée : ' . nom_complet($x));
    return rep_utilisateur($x);
});

/* PUT /membres/:id/statut { statut, motif } -> valider une adhésion, suspendre, radier, réactiver */
route('PUT', '/membres/:id/statut', function (array $req) {
    $moi = exiger($req, 'membres');
    $x = trouver_utilisateur($req['params']['id']);
    $statut = $req['donnees']['statut'] ?? '';
    if (!isset(STATUTS[$statut])) {
        erreur(422, 'Statut inconnu.');
    }
    if ($x['role'] !== 'membre') {
        erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    }
    if ((int) $x['id'] === (int) $moi['id']) {
        erreur(409, 'Vous ne pouvez pas changer votre propre statut.');
    }
    if ($statut !== 'actif' && in_array('administration', $x['permissions'], true)) {
        verifier_dernier_admin($x, []);                              // on ne suspend pas le dernier administrateur
    }
    $ancien = $x['statut'];
    transaction(function () use ($x, $statut) {
        sql('UPDATE utilisateurs SET statut = ? WHERE id = ?', [$statut, $x['id']]);
        if ($statut === 'actif') {
            if (!$x['date_adhesion']) {
                sql('UPDATE utilisateurs SET date_adhesion = ? WHERE id = ?', [aujourdhui(), $x['id']]);
            }
            attribuer_numero((int) $x['id']);
        } else {
            fermer_sessions((int) $x['id']);                         // un compte suspendu est déconnecté tout de suite
        }
    });
    $x = charger_utilisateur((int) $x['id']);
    if ($ancien === 'attente' && $statut === 'actif') {
        notifier(['type' => 'membre', 'id' => $x['id']], 'Bienvenue dans l’association !', 'Votre adhésion a été validée. Votre numéro de membre : ' . $x['numero'] . '.', '#/profil');
        envoyer_courriel($x['email'], 'Votre adhésion est validée',
            'Bonjour ' . nom_complet($x) . ",\n\nBonne nouvelle : le bureau a validé votre adhésion. Votre numéro de membre : " . $x['numero']
            . ".\nConnectez-vous ici : " . url_site() . 'index.html#/connexion');
    }
    $motif = texte($req['donnees']['motif'] ?? '', 200);
    journaliser($req, 'Statut de ' . nom_complet($x) . ' : ' . STATUTS[$ancien] . ' → ' . STATUTS[$statut] . ($motif !== '' ? ' (' . $motif . ')' : ''));
    return rep_utilisateur($x);
});

/* DELETE /membres/:id -> inscriptions et tâches nettoyées, paiements GARDÉS (règle 9) */
route('DELETE', '/membres/:id', function (array $req) {
    $moi = exiger($req, 'membres');
    $x = trouver_utilisateur($req['params']['id']);
    if ((int) $x['id'] === (int) $moi['id']) {
        erreur(409, 'Vous ne pouvez pas supprimer votre propre compte.');
    }
    if ($x['role'] !== 'membre') {
        erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    }
    if (in_array('administration', $x['permissions'], true)) {
        verifier_dernier_admin($x, []);
    }
    // Les liens sont gérés par la base (voir 01_structure.sql) :
    // - inscriptions, droits, groupes, sessions : supprimés (ON DELETE CASCADE) ;
    // - paiements, tâches, messages, votes : gardés, le lien vers le membre devient NULL (ON DELETE SET NULL).
    sql('DELETE FROM utilisateurs WHERE id = ?', [$x['id']]);
    supprimer_fichier($x['photo']);
    journaliser($req, 'Membre supprimé : ' . nom_complet($x));
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Groupes et commissions
   --------------------------------------------------------------------- */

/** Charge un groupe ou renvoie 404. */
function trouver_groupe($id): array
{
    $g = entier($id) !== null ? ligne('SELECT id, nom, description FROM groupes WHERE id = ?', [entier($id)]) : null;
    if (!$g) {
        erreur(404, 'Groupe introuvable.');
    }
    $g['id'] = (int) $g['id'];
    return $g;
}

/** Contrôle du nom d'un groupe (obligatoire et unique). */
function valider_groupe(array $d, ?int $id): void
{
    $nom = texte($d['nom'] ?? '', 80);
    $existe = $nom !== '' && valeur('SELECT COUNT(*) FROM groupes WHERE nom = ? AND id <> ?', [$nom, $id ?? 0]);
    valider(['nom' => $nom === '' ? 'Le nom est obligatoire.' : ($existe ? 'Ce groupe existe déjà.' : '')]);
}

/* GET /groupes -> avec le nombre de membres actifs */
route('GET', '/groupes', function (array $req) {
    connecte($req);
    return array_map(function ($g) {
        return ['id' => (int) $g['id'], 'nom' => $g['nom'], 'description' => $g['description'], 'nb_membres' => (int) $g['nb_membres']];
    }, lignes("SELECT g.id, g.nom, g.description,
                      (SELECT COUNT(*) FROM utilisateur_groupes ug JOIN utilisateurs u ON u.id = ug.utilisateur_id
                        WHERE ug.groupe_id = g.id AND u.statut = 'actif') AS nb_membres
                 FROM groupes g ORDER BY g.id"));
});

/* POST /groupes { nom, description } */
route('POST', '/groupes', function (array $req) {
    exiger($req, 'membres');
    valider_groupe($req['donnees'], null);
    $id = inserer('groupes', ['nom' => texte($req['donnees']['nom'], 80), 'description' => texte($req['donnees']['description'] ?? '', 255)]);
    $g = trouver_groupe($id);
    journaliser($req, 'Groupe créé : ' . $g['nom']);
    return $g;
});

/* PUT /groupes/:id */
route('PUT', '/groupes/:id', function (array $req) {
    exiger($req, 'membres');
    $g = trouver_groupe($req['params']['id']);
    valider_groupe($req['donnees'], $g['id']);
    modifier('groupes', $g['id'], ['nom' => texte($req['donnees']['nom'], 80), 'description' => texte($req['donnees']['description'] ?? '', 255)]);
    $g = trouver_groupe($g['id']);
    journaliser($req, 'Groupe modifié : ' . $g['nom']);
    return $g;
});

/* DELETE /groupes/:id -> les membres quittent simplement le groupe */
route('DELETE', '/groupes/:id', function (array $req) {
    exiger($req, 'membres');
    $g = trouver_groupe($req['params']['id']);
    sql('DELETE FROM groupes WHERE id = ?', [$g['id']]);
    journaliser($req, 'Groupe supprimé : ' . $g['nom']);
    return ['ok' => true];
});
