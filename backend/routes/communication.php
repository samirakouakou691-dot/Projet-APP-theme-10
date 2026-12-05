<?php
/* =====================================================================
   Le Grin · routes/communication.php
   Routes de la communication :
   - notifications (cloche) de chaque compte ;
   - annonces : lecture par tous, gestion par le droit « communication » ;
   - messages : un membre écrit au bureau, le bureau répond ;
   - sondages : vote des membres, création par le bureau ;
   - envois groupés (notification, e-mail, SMS, WhatsApp).
   ===================================================================== */
declare(strict_types=1);

/** Canaux d'envoi (mêmes identifiants que constantes.js). */
const CANAUX = ['notification', 'email', 'sms', 'whatsapp'];

/* ---------------------------------------------------------------------
   Notifications
   --------------------------------------------------------------------- */

/* GET /notifications -> mes 60 dernières notifications, lues ou non */
route('GET', '/notifications', function (array $req) {
    $x = connecte($req);
    [$condition, $params] = condition_notifications($x);
    array_unshift($params, (int) $x['id']);
    $liste = lignes("SELECT n.id, n.titre, n.texte, n.date, n.lien,
                            EXISTS (SELECT 1 FROM notifications_lues l WHERE l.notification_id = n.id AND l.utilisateur_id = ?) AS lue
                       FROM notifications n WHERE $condition ORDER BY n.date DESC, n.id DESC LIMIT 60", $params);
    return array_map(fn($n) => ['id' => (int) $n['id'], 'titre' => $n['titre'], 'texte' => $n['texte'] ?? '', 'date' => $n['date'], 'lien' => $n['lien'], 'lue' => (bool) $n['lue']], $liste);
});

/* PUT /notifications/:id/lue */
route('PUT', '/notifications/:id/lue', function (array $req) {
    $x = connecte($req);
    $id = entier($req['params']['id']);
    if ($id === null || !valeur('SELECT COUNT(*) FROM notifications WHERE id = ?', [$id])) {
        erreur(404, 'Notification introuvable.');
    }
    sql('INSERT IGNORE INTO notifications_lues (notification_id, utilisateur_id) VALUES (?, ?)', [$id, $x['id']]);
    return ['ok' => true];
});

/* PUT /notifications/tout-lu */
route('PUT', '/notifications/tout-lu', function (array $req) {
    $x = connecte($req);
    [$condition, $params] = condition_notifications($x);
    array_unshift($params, (int) $x['id']);
    sql("INSERT IGNORE INTO notifications_lues (notification_id, utilisateur_id) SELECT n.id, ? FROM notifications n WHERE $condition", $params);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Annonces
   --------------------------------------------------------------------- */

/** Charge une annonce ou renvoie 404. */
function trouver_annonce($id): array
{
    $a = entier($id) !== null ? ligne('SELECT * FROM annonces WHERE id = ?', [entier($id)]) : null;
    if (!$a) {
        erreur(404, 'Annonce introuvable.');
    }
    return $a;
}

/** Contrôle des champs d'une annonce. */
function valider_annonce(array $d): void
{
    valider([
        'titre' => texte($d['titre'] ?? '') === '' ? 'Le titre est obligatoire.' : '',
        'texte' => mb_strlen(texte($d['texte'] ?? '', 10000)) < 10 ? 'Le texte est trop court (10 caractères minimum).' : '',
    ]);
}

/* GET /annonces -> toutes les annonces (publiques et internes) pour les comptes connectés */
route('GET', '/annonces', function (array $req) {
    connecte($req);
    return array_map('rep_annonce', lignes('SELECT * FROM annonces ORDER BY date DESC, id DESC'));
});

/* POST /annonces { titre, texte, publique, notifier } */
route('POST', '/annonces', function (array $req) {
    $moi = exiger($req, 'communication');
    $d = $req['donnees'];
    valider_annonce($d);
    $id = inserer('annonces', [
        'titre'    => texte($d['titre'], 150),
        'texte'    => texte($d['texte'], 10000),
        'date'     => maintenant(),
        'publique' => booleen($d['publique'] ?? false) ? 1 : 0,
        'auteur'   => nom_complet($moi),
    ]);
    $a = trouver_annonce($id);
    if (vrai_sauf_faux($d['notifier'] ?? true)) {
        notifier(['type' => 'tous'], 'Annonce : ' . $a['titre'], tronquer($a['texte'], 100), '#/informations');
    }
    journaliser($req, 'Annonce publiée : ' . $a['titre']);
    return rep_annonce($a);
});

/* PUT /annonces/:id */
route('PUT', '/annonces/:id', function (array $req) {
    exiger($req, 'communication');
    $a = trouver_annonce($req['params']['id']);
    $d = $req['donnees'];
    valider_annonce($d);
    modifier('annonces', (int) $a['id'], ['titre' => texte($d['titre'], 150), 'texte' => texte($d['texte'], 10000), 'publique' => booleen($d['publique'] ?? false) ? 1 : 0]);
    $a = trouver_annonce($a['id']);
    journaliser($req, 'Annonce modifiée : ' . $a['titre']);
    return rep_annonce($a);
});

/* DELETE /annonces/:id */
route('DELETE', '/annonces/:id', function (array $req) {
    exiger($req, 'communication');
    $a = trouver_annonce($req['params']['id']);
    sql('DELETE FROM annonces WHERE id = ?', [$a['id']]);
    journaliser($req, 'Annonce supprimée : ' . $a['titre']);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Messages
   --------------------------------------------------------------------- */

/** Message au format du frontend (réponse vide tant que le bureau n'a pas répondu). */
function rep_message(array $m): array
{
    return [
        'id'           => (int) $m['id'],
        'auteur_id'    => $m['auteur_id'] !== null ? (int) $m['auteur_id'] : null,
        'nom'          => $m['nom'],
        'email'        => $m['email'],
        'telephone'    => $m['telephone'],
        'sujet'        => $m['sujet'],
        'texte'        => $m['texte'],
        'date'         => $m['date'],
        'source'       => $m['source'],
        'reponse'      => $m['reponse'] ?? '',
        'date_reponse' => $m['date_reponse'],
        'repondu_par'  => $m['repondu_par'],
    ];
}

/** Charge un message ou renvoie 404. */
function trouver_message($id): array
{
    $m = entier($id) !== null ? ligne('SELECT * FROM messages WHERE id = ?', [entier($id)]) : null;
    if (!$m) {
        erreur(404, 'Message introuvable.');
    }
    return $m;
}

/* POST /messages { sujet, texte } (un membre écrit au bureau) */
route('POST', '/messages', function (array $req) {
    $x = exiger_membre($req);
    $d = $req['donnees'];
    valider([
        'sujet' => texte($d['sujet'] ?? '') === '' ? 'Indiquez un sujet.' : '',
        'texte' => mb_strlen(texte($d['texte'] ?? '', 5000)) < 5 ? 'Votre message est trop court.' : '',
    ]);
    $id = inserer('messages', [
        'auteur_id' => $x['id'],
        'nom'       => nom_complet($x),
        'email'     => $x['email'],
        'telephone' => $x['telephone'],
        'sujet'     => texte($d['sujet'], 150),
        'texte'     => texte($d['texte'], 5000),
        'date'      => maintenant(),
        'source'    => 'membre',
    ]);
    return rep_message(trouver_message($id));
});

/* GET /moi/messages -> mes messages et les réponses du bureau */
route('GET', '/moi/messages', function (array $req) {
    $x = exiger_membre($req);
    return array_map('rep_message', lignes('SELECT * FROM messages WHERE auteur_id = ? ORDER BY date DESC, id DESC', [$x['id']]));
});

/* GET /messages?statut=non_repondu|repondu (droit communication) */
route('GET', '/messages', function (array $req) {
    exiger($req, 'communication');
    $statut = $req['donnees']['statut'] ?? '';
    $where = '';
    if ($statut === 'non_repondu') {
        $where = " WHERE reponse IS NULL OR reponse = ''";
    } elseif ($statut === 'repondu') {
        $where = " WHERE reponse IS NOT NULL AND reponse <> ''";
    }
    return array_map('rep_message', lignes('SELECT * FROM messages' . $where . ' ORDER BY date DESC, id DESC'));
});

/* PUT /messages/:id/reponse { reponse } -> le membre est notifié, le visiteur reçoit un e-mail */
route('PUT', '/messages/:id/reponse', function (array $req) {
    $moi = exiger($req, 'communication');
    $m = trouver_message($req['params']['id']);
    $reponse = texte($req['donnees']['reponse'] ?? '', 5000);
    valider(['reponse' => mb_strlen($reponse) < 2 ? 'Écrivez une réponse.' : '']);
    modifier('messages', (int) $m['id'], ['reponse' => $reponse, 'date_reponse' => maintenant(), 'repondu_par' => nom_complet($moi)]);
    if ($m['auteur_id']) {
        notifier(['type' => 'membre', 'id' => $m['auteur_id']], 'Réponse à votre message', '« ' . $m['sujet'] . ' » : ' . tronquer($reponse, 90), '#/communication?onglet=messages');
    } else {
        envoyer_courriel($m['email'], 'Re : ' . $m['sujet'], 'Bonjour ' . $m['nom'] . ",\n\n" . $reponse . "\n\n" . nom_complet($moi) . ', pour le bureau');
    }
    journaliser($req, 'Réponse au message de ' . $m['nom']);
    return rep_message(trouver_message($m['id']));
});

/* DELETE /messages/:id */
route('DELETE', '/messages/:id', function (array $req) {
    exiger($req, 'communication');
    $m = trouver_message($req['params']['id']);
    sql('DELETE FROM messages WHERE id = ?', [$m['id']]);
    journaliser($req, 'Message supprimé : ' . $m['sujet']);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Sondages
   --------------------------------------------------------------------- */

/** Charge un sondage ou renvoie 404. */
function trouver_sondage($id): array
{
    $s = entier($id) !== null ? ligne('SELECT * FROM sondages WHERE id = ?', [entier($id)]) : null;
    if (!$s) {
        erreur(404, 'Sondage introuvable.');
    }
    return $s;
}

/**
 * Sondage au format du frontend : réponses avec leur nombre de voix,
 * total, mon vote, et « ferme » (fermé à la main ou date de fin passée).
 */
function rep_sondage(array $s, ?array $moi): array
{
    $options = lignes('SELECT o.id, o.libelle, (SELECT COUNT(*) FROM votes v WHERE v.option_id = o.id) AS votes
                         FROM sondage_options o WHERE o.sondage_id = ? ORDER BY o.ordre, o.id', [$s['id']]);
    $monVote = $moi ? valeur('SELECT option_id FROM votes WHERE sondage_id = ? AND membre_id = ?', [$s['id'], $moi['id']]) : null;
    return [
        'id'       => (int) $s['id'],
        'question' => $s['question'],
        'date_fin' => $s['date_fin'],
        'cree_le'  => $s['cree_le'],
        'total'    => (int) valeur('SELECT COUNT(*) FROM votes WHERE sondage_id = ?', [$s['id']]),
        'ferme'    => (bool) $s['ferme'] || est_passee($s['date_fin']),
        'mon_vote' => $monVote !== null ? (int) $monVote : null,
        'options'  => array_map(fn($o) => ['id' => (int) $o['id'], 'libelle' => $o['libelle'], 'votes' => (int) $o['votes']], $options),
    ];
}

/* GET /sondages */
route('GET', '/sondages', function (array $req) {
    $x = connecte($req);
    return array_map(fn($s) => rep_sondage($s, $x), lignes('SELECT * FROM sondages ORDER BY cree_le DESC, id DESC'));
});

/* POST /sondages/:id/vote { option_id } (un seul vote par membre) */
route('POST', '/sondages/:id/vote', function (array $req) {
    $x = exiger_membre($req);
    $s = trouver_sondage($req['params']['id']);
    if (rep_sondage($s, $x)['ferme']) {
        erreur(409, 'Ce sondage est terminé.');
    }
    if (valeur('SELECT COUNT(*) FROM votes WHERE sondage_id = ? AND membre_id = ?', [$s['id'], $x['id']])) {
        erreur(409, 'Vous avez déjà voté.');
    }
    $option = entier($req['donnees']['option_id'] ?? null);
    if ($option === null || !valeur('SELECT COUNT(*) FROM sondage_options WHERE id = ? AND sondage_id = ?', [$option, $s['id']])) {
        erreur(422, 'Choisissez une réponse.');
    }
    // La clé unique (sondage_id, membre_id) empêche aussi un double vote envoyé deux fois très vite
    inserer('votes', ['sondage_id' => $s['id'], 'membre_id' => $x['id'], 'option_id' => $option]);
    return rep_sondage($s, $x);
});

/* POST /sondages { question, options: ['…'] (2 à 6), date_fin } (droit communication) */
route('POST', '/sondages', function (array $req) {
    exiger($req, 'communication');
    $d = $req['donnees'];
    $options = array_values(array_filter(array_map(fn($o) => texte($o, 150), is_array($d['options'] ?? null) ? $d['options'] : []), fn($o) => $o !== ''));
    $doublon = count($options) !== count(array_unique(array_map('mb_strtolower', $options)));
    $dateFin = $d['date_fin'] ?? '';
    valider([
        'question' => mb_strlen(texte($d['question'] ?? '')) < 5 ? 'Écrivez la question (5 caractères minimum).' : '',
        'options'  => count($options) < 2 ? 'Au moins deux réponses possibles.' : (count($options) > 6 ? 'Six réponses au maximum.' : ($doublon ? 'Deux réponses sont identiques.' : '')),
        'date_fin' => $dateFin !== '' && $dateFin !== null && !date_valide($dateFin) ? 'Date invalide.' : ($dateFin && est_passee($dateFin) ? 'La date de fin est déjà passée.' : ''),
    ]);
    $s = transaction(function () use ($d, $options, $dateFin) {
        $id = inserer('sondages', ['question' => texte($d['question'], 255), 'date_fin' => $dateFin ?: null, 'ferme' => 0, 'cree_le' => maintenant()]);
        foreach ($options as $i => $libelle) {
            inserer('sondage_options', ['sondage_id' => $id, 'libelle' => $libelle, 'ordre' => $i + 1]);
        }
        return trouver_sondage($id);
    });
    notifier(['type' => 'tous'], 'Nouveau sondage', $s['question'], '#/communication?onglet=sondages');
    journaliser($req, 'Sondage lancé : ' . $s['question']);
    return rep_sondage($s, $req['utilisateur']);
});

/* PUT /sondages/:id/fermer */
route('PUT', '/sondages/:id/fermer', function (array $req) {
    exiger($req, 'communication');
    $s = trouver_sondage($req['params']['id']);
    sql('UPDATE sondages SET ferme = 1 WHERE id = ?', [$s['id']]);
    journaliser($req, 'Sondage clôturé : ' . $s['question']);
    return rep_sondage(trouver_sondage($s['id']), $req['utilisateur']);
});

/* DELETE /sondages/:id (les réponses et les votes partent avec, ON DELETE CASCADE) */
route('DELETE', '/sondages/:id', function (array $req) {
    exiger($req, 'communication');
    $s = trouver_sondage($req['params']['id']);
    sql('DELETE FROM sondages WHERE id = ?', [$s['id']]);
    journaliser($req, 'Sondage supprimé : ' . $s['question']);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Envois groupés (droit communication)
   --------------------------------------------------------------------- */

/** Envoi au format du frontend (la cible est stockée en JSON). */
function rep_envoi(array $e): array
{
    $e['id'] = (int) $e['id'];
    $e['nb_destinataires'] = (int) $e['nb_destinataires'];
    $e['cible'] = $e['cible'] ? json_decode($e['cible'], true) : ['type' => 'tous'];
    return $e;
}

/**
 * Membres qui reçoivent un envoi selon la cible choisie.
 * Renvoie des lignes { id, nom, prenoms, email, telephone }.
 */
function destinataires(array $cible): array
{
    $type = $cible['type'] ?? 'tous';
    $id = entier($cible['id'] ?? null);
    $actifs = "SELECT u.id, u.nom, u.prenoms, u.email, u.telephone FROM utilisateurs u WHERE u.role = 'membre' AND u.statut = 'actif'";
    if ($type === 'groupe') {
        return lignes($actifs . ' AND EXISTS (SELECT 1 FROM utilisateur_groupes g WHERE g.utilisateur_id = u.id AND g.groupe_id = ?) ORDER BY u.id', [$id ?? 0]);
    }
    if ($type === 'bureau') {
        return lignes($actifs . ' AND EXISTS (SELECT 1 FROM utilisateur_permissions p WHERE p.utilisateur_id = u.id) ORDER BY u.id');
    }
    if ($type === 'impayes') {
        $ids = array_unique(array_column(fin_impayes(fin_charger()), 'membre_id'));
        return $ids ? lignes($actifs . ' AND u.id IN (' . marques($ids) . ') ORDER BY u.id', array_values($ids)) : [];
    }
    if ($type === 'membre') {
        return lignes('SELECT id, nom, prenoms, email, telephone FROM utilisateurs WHERE id = ?', [$id ?? 0]);
    }
    return lignes($actifs . ' ORDER BY u.id');
}

/** Libellé lisible de la cible, pour l'historique des envois. */
function libelle_cible(array $cible): string
{
    $id = entier($cible['id'] ?? null);
    switch ($cible['type'] ?? 'tous') {
        case 'groupe':
            return 'Groupe ' . (valeur('SELECT nom FROM groupes WHERE id = ?', [$id ?? 0]) ?? '');
        case 'bureau':
            return 'Membres du bureau';
        case 'impayes':
            return 'Membres avec un impayé';
        case 'membre':
            $m = ligne('SELECT nom, prenoms FROM utilisateurs WHERE id = ?', [$id ?? 0]);
            return $m ? nom_complet($m) : 'Membre';
        default:
            return 'Tous les membres actifs';
    }
}

/* GET /envois -> historique */
route('GET', '/envois', function (array $req) {
    exiger($req, 'communication');
    return array_map('rep_envoi', lignes('SELECT * FROM envois ORDER BY date DESC, id DESC'));
});

/* POST /envois { canal, cible: { type, id }, sujet, message } */
route('POST', '/envois', function (array $req) {
    $moi = exiger($req, 'communication');
    $d = $req['donnees'];
    $canal = $d['canal'] ?? '';
    $cible = is_array($d['cible'] ?? null) ? $d['cible'] : ['type' => 'tous'];
    if (!in_array($cible['type'] ?? '', ['tous', 'bureau', 'impayes', 'groupe', 'membre'], true)) {
        $cible = ['type' => 'tous'];
    }
    $message = texte($d['message'] ?? '', 5000);
    $sujet = texte($d['sujet'] ?? '', 200);
    valider([
        'canal'   => !in_array($canal, CANAUX, true) ? 'Choisissez un canal.' : '',
        'message' => mb_strlen($message) < 5 ? 'Le message est trop court.' : ($canal === 'sms' && mb_strlen($message) > 480 ? 'SMS : 480 caractères maximum (3 SMS).' : ''),
        'sujet'   => $canal === 'email' && $sujet === '' ? 'Le sujet est obligatoire pour un e-mail.' : '',
    ]);
    $liste = destinataires($cible);
    if (!$liste) {
        erreur(422, 'Aucun destinataire ne correspond à ce choix.');
    }
    // 1. Copie dans les notifications du site (pour tous les canaux)
    $titre = $sujet !== '' ? $sujet : 'Message du bureau';
    if ($cible['type'] === 'impayes') {
        foreach ($liste as $x) {
            notifier(['type' => 'membre', 'id' => $x['id']], $titre, $message);
        }
    } else {
        notifier(['type' => $cible['type'], 'id' => $cible['id'] ?? null], $titre, $message);
    }
    // 2. E-mails ou SMS (simulés tant qu'aucun service n'est branché). WhatsApp s'ouvre sur le téléphone de l'expéditeur.
    foreach ($liste as $x) {
        if ($canal === 'email') {
            envoyer_courriel($x['email'], $titre, $message);
        } elseif ($canal === 'sms') {
            envoyer_sms($x['telephone'], $message);
        }
    }
    $cibleEnregistree = ['type' => $cible['type']] + (entier($cible['id'] ?? null) ? ['id' => entier($cible['id'])] : []);
    $id = inserer('envois', [
        'canal'            => $canal,
        'cible'            => json_encode($cibleEnregistree),
        'cible_libelle'    => tronquer(libelle_cible($cible), 255),
        'sujet'            => $sujet,
        'message'          => $message,
        'date'             => maintenant(),
        'auteur'           => nom_complet($moi),
        'nb_destinataires' => count($liste),
    ]);
    journaliser($req, 'Envoi (' . $canal . ') à ' . libelle_cible($cible) . ' : ' . count($liste) . ' destinataire(s)');
    return rep_envoi(ligne('SELECT * FROM envois WHERE id = ?', [$id]));
});
