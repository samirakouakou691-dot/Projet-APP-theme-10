<?php
/* =====================================================================
   Le Grin · routes/reunions.php
   Routes de la vie de l'association :
   - lecture (tout membre connecté) : réunions, comptes rendus, documents ;
   - gestion (droit « reunions ») : planifier et convoquer une réunion,
     publier un compte rendu, archiver un document, suivre les tâches.
   ===================================================================== */
declare(strict_types=1);

/* ---------------------------------------------------------------------
   Représentations
   --------------------------------------------------------------------- */

function rep_reunion(array $r): array
{
    $r['id'] = (int) $r['id'];
    $r['ordre_du_jour'] = $r['ordre_du_jour'] ?? '';
    return $r;
}

function rep_compte_rendu(array $c): array
{
    $c['id'] = (int) $c['id'];
    $c['reunion_id'] = $c['reunion_id'] !== null ? (int) $c['reunion_id'] : null;
    return $c;
}

/** Document : l'adresse de téléchargement est calculée à partir du nom de fichier. */
function rep_document(array $d): array
{
    return [
        'id'        => (int) $d['id'],
        'nom'       => $d['nom'],
        'categorie' => $d['categorie'],
        'type'      => $d['type'],
        'taille'    => (int) $d['taille'],
        'date'      => $d['date'],
        'url'       => url_document($d['fichier']),
    ];
}

/** Tâche, avec le nom du responsable (« Non attribuée » s'il n'y en a plus). */
function rep_tache(array $t): array
{
    return [
        'id'              => (int) $t['id'],
        'titre'           => $t['titre'],
        'responsable_id'  => $t['responsable_id'] !== null ? (int) $t['responsable_id'] : null,
        'echeance'        => $t['echeance'],
        'fait'            => (bool) $t['fait'],
        'reunion_id'      => $t['reunion_id'] !== null ? (int) $t['reunion_id'] : null,
        'responsable_nom' => $t['responsable_id'] !== null && $t['r_nom'] !== null ? nom_complet(['prenoms' => $t['r_prenoms'], 'nom' => $t['r_nom']]) : 'Non attribuée',
    ];
}

/** Requête d'une tâche avec le nom de son responsable. */
const SQL_TACHES = 'SELECT t.*, u.nom AS r_nom, u.prenoms AS r_prenoms FROM taches t LEFT JOIN utilisateurs u ON u.id = t.responsable_id';

/** Charge une ligne d'une table par son id, ou renvoie 404 avec le libellé donné. */
function trouver_dans(string $table, $id, string $libelle): array
{
    $l = entier($id) !== null ? ligne('SELECT * FROM `' . $table . '` WHERE id = ?', [entier($id)]) : null;
    if (!$l) {
        erreur(404, $libelle . ' introuvable.');
    }
    return $l;
}

/* ---------------------------------------------------------------------
   Lecture (membres connectés)
   --------------------------------------------------------------------- */

/* GET /reunions -> les réunions « bureau » ne sont visibles que par le bureau */
route('GET', '/reunions', function (array $req) {
    $x = connecte($req);
    $sql = 'SELECT * FROM reunions';
    if (!a_perm($x, 'reunions')) {
        $sql .= est_bureau($x) ? '' : " WHERE cible = 'tous'";
    }
    return array_map('rep_reunion', lignes($sql . ' ORDER BY date DESC, id DESC'));
});

/* GET /comptes-rendus */
route('GET', '/comptes-rendus', function (array $req) {
    connecte($req);
    return array_map('rep_compte_rendu', lignes('SELECT * FROM comptes_rendus ORDER BY date DESC, id DESC'));
});

/* GET /documents */
route('GET', '/documents', function (array $req) {
    connecte($req);
    return array_map('rep_document', lignes('SELECT * FROM documents ORDER BY date DESC, id DESC'));
});

/* ---------------------------------------------------------------------
   Réunions (droit reunions)
   --------------------------------------------------------------------- */

/** Contrôle des champs d'une réunion. */
function valider_reunion(array $d, bool $creation): void
{
    $date = $d['date'] ?? '';
    valider([
        'titre' => texte($d['titre'] ?? '') === '' ? 'Le titre est obligatoire.' : '',
        'date'  => !$date ? 'La date est obligatoire.' : (!date_valide($date) ? 'Date invalide.' : ($creation && est_passee($date) ? 'La date doit être aujourd’hui ou plus tard.' : '')),
        'heure' => !heure_valide($d['heure'] ?? '') ? 'Heure invalide (format 14:30).' : '',
        'lieu'  => texte($d['lieu'] ?? '') === '' ? 'Le lieu est obligatoire.' : '',
    ]);
}

/** Champs d'une réunion prêts pour la base. */
function champs_reunion(array $d): array
{
    return [
        'titre'         => texte($d['titre'], 150),
        'date'          => $d['date'],
        'heure'         => (string) ($d['heure'] ?? ''),
        'lieu'          => texte($d['lieu'], 150),
        'ordre_du_jour' => texte($d['ordre_du_jour'] ?? '', 5000),
        'cible'         => ($d['cible'] ?? '') === 'bureau' ? 'bureau' : 'tous',
    ];
}

/** Envoie les convocations (notification au bureau ou à tous) et note la date d'envoi. */
function convoquer(array $r): void
{
    sql('UPDATE reunions SET convoquee_le = ? WHERE id = ?', [maintenant(), $r['id']]);
    notifier(['type' => $r['cible'] === 'bureau' ? 'bureau' : 'tous'], 'Convocation : ' . $r['titre'],
        format_date($r['date'], 'long') . ($r['heure'] ? ' à ' . format_heure($r['heure']) : '') . ' · ' . $r['lieu'], '#/informations?onglet=reunions');
}

/* POST /reunions { titre, date, heure, lieu, cible, ordre_du_jour, convoquer } */
route('POST', '/reunions', function (array $req) {
    exiger($req, 'reunions');
    $d = $req['donnees'];
    valider_reunion($d, true);
    $r = trouver_dans('reunions', inserer('reunions', champs_reunion($d)), 'Réunion');
    $convoquee = vrai_sauf_faux($d['convoquer'] ?? true);
    if ($convoquee) {
        convoquer($r);
    }
    journaliser($req, 'Réunion planifiée : ' . $r['titre'] . ($convoquee ? ' (convocations envoyées)' : ''));
    return rep_reunion(trouver_dans('reunions', $r['id'], 'Réunion'));
});

/* PUT /reunions/:id */
route('PUT', '/reunions/:id', function (array $req) {
    exiger($req, 'reunions');
    $r = trouver_dans('reunions', $req['params']['id'], 'Réunion');
    valider_reunion($req['donnees'], false);
    modifier('reunions', (int) $r['id'], champs_reunion($req['donnees']));
    $r = trouver_dans('reunions', $r['id'], 'Réunion');
    journaliser($req, 'Réunion modifiée : ' . $r['titre']);
    return rep_reunion($r);
});

/* DELETE /reunions/:id (les comptes rendus et tâches liés restent, sans réunion) */
route('DELETE', '/reunions/:id', function (array $req) {
    exiger($req, 'reunions');
    $r = trouver_dans('reunions', $req['params']['id'], 'Réunion');
    sql('DELETE FROM reunions WHERE id = ?', [$r['id']]);
    journaliser($req, 'Réunion supprimée : ' . $r['titre']);
    return ['ok' => true];
});

/* POST /reunions/:id/convoquer */
route('POST', '/reunions/:id/convoquer', function (array $req) {
    exiger($req, 'reunions');
    $r = trouver_dans('reunions', $req['params']['id'], 'Réunion');
    convoquer($r);
    journaliser($req, 'Convocations envoyées : ' . $r['titre']);
    return rep_reunion(trouver_dans('reunions', $r['id'], 'Réunion'));
});

/* ---------------------------------------------------------------------
   Comptes rendus (droit reunions)
   --------------------------------------------------------------------- */

function valider_compte_rendu(array $d): void
{
    $date = $d['date'] ?? '';
    valider([
        'titre'   => texte($d['titre'] ?? '') === '' ? 'Le titre est obligatoire.' : '',
        'date'    => !$date ? 'La date est obligatoire.' : (!date_valide($date) ? 'Date invalide.' : ''),
        'contenu' => mb_strlen(texte($d['contenu'] ?? '', 100000)) < 10 ? 'Rédigez le compte rendu (10 caractères minimum).' : '',
    ]);
}

/** Id de réunion valable (ou null si vide ou inconnu). */
function reunion_valide($id): ?int
{
    $id = entier($id);
    return $id && valeur('SELECT COUNT(*) FROM reunions WHERE id = ?', [$id]) ? $id : null;
}

/* POST /comptes-rendus { reunion_id, titre, date, contenu } -> tous les membres sont prévenus */
route('POST', '/comptes-rendus', function (array $req) {
    exiger($req, 'reunions');
    $d = $req['donnees'];
    valider_compte_rendu($d);
    $id = inserer('comptes_rendus', [
        'reunion_id' => reunion_valide($d['reunion_id'] ?? null),
        'titre'      => texte($d['titre'], 150),
        'date'       => $d['date'],
        'contenu'    => texte($d['contenu'], 100000),
        'publie_le'  => maintenant(),
    ]);
    $c = trouver_dans('comptes_rendus', $id, 'Compte rendu');
    notifier(['type' => 'tous'], 'Compte rendu publié', $c['titre'], '#/informations?onglet=comptes-rendus');
    journaliser($req, 'Compte rendu publié : ' . $c['titre']);
    return rep_compte_rendu($c);
});

/* PUT /comptes-rendus/:id */
route('PUT', '/comptes-rendus/:id', function (array $req) {
    exiger($req, 'reunions');
    $c = trouver_dans('comptes_rendus', $req['params']['id'], 'Compte rendu');
    $d = $req['donnees'];
    valider_compte_rendu($d);
    modifier('comptes_rendus', (int) $c['id'], [
        'reunion_id' => reunion_valide($d['reunion_id'] ?? null),
        'titre'      => texte($d['titre'], 150),
        'date'       => $d['date'],
        'contenu'    => texte($d['contenu'], 100000),
    ]);
    $c = trouver_dans('comptes_rendus', $c['id'], 'Compte rendu');
    journaliser($req, 'Compte rendu modifié : ' . $c['titre']);
    return rep_compte_rendu($c);
});

/* DELETE /comptes-rendus/:id */
route('DELETE', '/comptes-rendus/:id', function (array $req) {
    exiger($req, 'reunions');
    $c = trouver_dans('comptes_rendus', $req['params']['id'], 'Compte rendu');
    sql('DELETE FROM comptes_rendus WHERE id = ?', [$c['id']]);
    journaliser($req, 'Compte rendu supprimé : ' . $c['titre']);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Documents archivés (droit reunions)
   --------------------------------------------------------------------- */

/* POST /documents (multipart : fichier, nom, categorie ; 5 Mo maximum) */
route('POST', '/documents', function (array $req) {
    exiger($req, 'reunions');
    $d = $req['donnees'];
    $f = fichier_recu($req, 'fichier');
    valider([
        'fichier' => !$f ? 'Choisissez un fichier.' : ($f['size'] > 5 * 1048576 ? '5 Mo maximum.' : ''),
        'nom'     => texte($d['nom'] ?? '') === '' ? 'Donnez un nom au document.' : '',
    ]);
    $enregistre = enregistrer_document($f);
    $id = inserer('documents', [
        'nom'       => texte($d['nom'], 150),
        'categorie' => texte($d['categorie'] ?? '', 50) ?: 'Autre',
        'type'      => $enregistre['type'],
        'taille'    => $enregistre['taille'],
        'date'      => aujourdhui(),
        'fichier'   => $enregistre['fichier'],
    ]);
    $doc = trouver_dans('documents', $id, 'Document');
    journaliser($req, 'Document archivé : ' . $doc['nom']);
    return rep_document($doc);
});

/* DELETE /documents/:id (le fichier est aussi effacé du disque) */
route('DELETE', '/documents/:id', function (array $req) {
    exiger($req, 'reunions');
    $doc = trouver_dans('documents', $req['params']['id'], 'Document');
    sql('DELETE FROM documents WHERE id = ?', [$doc['id']]);
    supprimer_fichier(url_document($doc['fichier']));
    journaliser($req, 'Document supprimé : ' . $doc['nom']);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Tâches (droit reunions)
   --------------------------------------------------------------------- */

/* GET /taches -> à faire d'abord (échéance la plus proche en premier), puis terminées */
route('GET', '/taches', function (array $req) {
    exiger($req, 'reunions');
    return array_map('rep_tache', lignes(SQL_TACHES . ' ORDER BY t.fait, t.echeance IS NULL, t.echeance, t.id'));
});

/* POST /taches { titre, responsable_id, echeance, reunion_id } -> le responsable est notifié */
route('POST', '/taches', function (array $req) {
    exiger($req, 'reunions');
    $d = $req['donnees'];
    $responsable = entier($d['responsable_id'] ?? null);
    $echeance = $d['echeance'] ?? '';
    valider([
        'titre'          => texte($d['titre'] ?? '') === '' ? 'Décrivez la tâche.' : '',
        'responsable_id' => !$responsable ? 'Choisissez un responsable.' : (!valeur('SELECT COUNT(*) FROM utilisateurs WHERE id = ?', [$responsable]) ? 'Responsable introuvable.' : ''),
        'echeance'       => $echeance && !date_valide($echeance) ? 'Date invalide.' : '',
    ]);
    $id = inserer('taches', [
        'titre'          => texte($d['titre'], 200),
        'responsable_id' => $responsable,
        'echeance'       => $echeance ?: null,
        'fait'           => 0,
        'reunion_id'     => reunion_valide($d['reunion_id'] ?? null),
    ]);
    $t = ligne(SQL_TACHES . ' WHERE t.id = ?', [$id]);
    notifier(['type' => 'membre', 'id' => $responsable], 'Nouvelle tâche pour vous', $t['titre'] . ($t['echeance'] ? ' (avant le ' . format_date($t['echeance']) . ')' : ''));
    journaliser($req, 'Tâche assignée : ' . $t['titre']);
    return rep_tache($t);
});

/* PUT /taches/:id { fait } ou autres champs (seuls les champs envoyés changent) */
route('PUT', '/taches/:id', function (array $req) {
    exiger($req, 'reunions');
    $t = trouver_dans('taches', $req['params']['id'], 'Tâche');
    $d = $req['donnees'];
    $champs = [];
    if (array_key_exists('titre', $d) && texte($d['titre']) !== '') {
        $champs['titre'] = texte($d['titre'], 200);
    }
    if (array_key_exists('responsable_id', $d)) {
        $r = entier($d['responsable_id']);
        $champs['responsable_id'] = $r && valeur('SELECT COUNT(*) FROM utilisateurs WHERE id = ?', [$r]) ? $r : null;
    }
    if (array_key_exists('echeance', $d)) {
        $champs['echeance'] = date_valide($d['echeance']) ? $d['echeance'] : null;
    }
    if (array_key_exists('fait', $d)) {
        $champs['fait'] = booleen($d['fait']) ? 1 : 0;
    }
    modifier('taches', (int) $t['id'], $champs);
    $t = ligne(SQL_TACHES . ' WHERE t.id = ?', [$t['id']]);
    journaliser($req, 'Tâche ' . ($t['fait'] ? 'terminée' : 'modifiée') . ' : ' . $t['titre']);
    return rep_tache($t);
});

/* DELETE /taches/:id */
route('DELETE', '/taches/:id', function (array $req) {
    exiger($req, 'reunions');
    $t = trouver_dans('taches', $req['params']['id'], 'Tâche');
    sql('DELETE FROM taches WHERE id = ?', [$t['id']]);
    journaliser($req, 'Tâche supprimée : ' . $t['titre']);
    return ['ok' => true];
});
