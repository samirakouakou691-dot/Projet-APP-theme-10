<?php
/* =====================================================================
   Le Grin · routes/activites.php
   Routes des activités :
   - côté membre : liste, inscription, désinscription, réponse (présent,
     absent avec motif, pas sûr) ;
   - côté bureau (droit « activites ») : créer, modifier, annuler,
     supprimer, liste des inscrits, appel (présences).
   ===================================================================== */
declare(strict_types=1);

/* GET /activites?periode=a_venir|passees|toutes */
route('GET', '/activites', function (array $req) {
    $x = connecte($req);
    $periode = $req['donnees']['periode'] ?? 'toutes';
    $conditions = [];
    $params = [];
    if (!a_perm($x, 'activites')) {
        $conditions[] = "statut <> 'annulee'";                       // les simples membres ne voient pas les annulées
    }
    if ($periode === 'a_venir') {
        $conditions[] = 'date >= ?';
        $params[] = aujourdhui();
    } elseif ($periode === 'passees') {
        $conditions[] = 'date < ?';
        $params[] = aujourdhui();
    }
    $ordre = $periode === 'passees' ? 'date DESC, id DESC' : 'date, heure, id';
    $where = $conditions ? ' WHERE ' . implode(' AND ', $conditions) : '';
    return rep_activites(lignes('SELECT * FROM activites' . $where . ' ORDER BY ' . $ordre, $params), $x);
});

/* POST /activites/:id/inscription (membre) */
route('POST', '/activites/:id/inscription', function (array $req) {
    $x = exiger_membre($req);
    $a = trouver_activite($req['params']['id']);
    transaction(function () use ($a, $x) {
        // FOR UPDATE : si deux membres s'inscrivent à la même seconde, MySQL les fait passer
        // l'un après l'autre, et la dernière place ne peut pas être donnée deux fois.
        sql('SELECT id FROM activites WHERE id = ? FOR UPDATE', [$a['id']]);
        if ($a['statut'] === 'annulee') {
            erreur(409, 'Cette activité a été annulée.');
        }
        if (est_passee($a['date'])) {
            erreur(409, 'Cette activité est terminée.');
        }
        if (valeur('SELECT COUNT(*) FROM inscriptions WHERE activite_id = ? AND membre_id = ?', [$a['id'], $x['id']])) {
            erreur(409, 'Vous êtes déjà inscrit(e).');
        }
        if ((int) valeur('SELECT COUNT(*) FROM inscriptions WHERE activite_id = ?', [$a['id']]) >= (int) $a['places']) {
            erreur(409, 'Il n’y a plus de place pour cette activité.');
        }
        inserer('inscriptions', ['activite_id' => $a['id'], 'membre_id' => $x['id'], 'date' => maintenant(), 'reponse' => 'oui', 'justification' => '', 'presence' => null]);
    });
    journaliser($req, 'Inscription : ' . $a['titre']);
    return rep_activite($a, $x);
});

/* DELETE /activites/:id/inscription (membre) */
route('DELETE', '/activites/:id/inscription', function (array $req) {
    $x = exiger_membre($req);
    $a = trouver_activite($req['params']['id']);
    if (est_passee($a['date'])) {
        erreur(409, 'Cette activité est terminée.');
    }
    $cot = cotisation_de_activite((int) $a['id']);
    if ($cot && (int) valeur('SELECT COALESCE(SUM(montant), 0) FROM paiements WHERE membre_id = ? AND cotisation_id = ?', [$x['id'], $cot]) > 0) {
        erreur(409, 'Vous avez déjà payé la participation : contactez la trésorerie pour vous désinscrire.');
    }
    sql('DELETE FROM inscriptions WHERE activite_id = ? AND membre_id = ?', [$a['id'], $x['id']]);
    journaliser($req, 'Désinscription : ' . $a['titre']);
    return rep_activite($a, $x);
});

/* PUT /activites/:id/reponse { reponse: oui|non|peut_etre, justification } (membre) */
route('PUT', '/activites/:id/reponse', function (array $req) {
    $x = exiger_membre($req);
    $a = trouver_activite($req['params']['id']);
    $d = $req['donnees'];
    $i = ligne('SELECT justification FROM inscriptions WHERE activite_id = ? AND membre_id = ?', [$a['id'], $x['id']]);
    if (!$i) {
        erreur(409, 'Inscrivez-vous d’abord à l’activité.');
    }
    $reponse = $d['reponse'] ?? null;
    if (!in_array($reponse, ['oui', 'non', 'peut_etre'], true)) {
        erreur(422, 'Réponse invalide.');
    }
    $justification = array_key_exists('justification', $d) ? texte($d['justification'], 300) : $i['justification'];
    if ($reponse !== 'non') {
        $justification = '';                                         // un motif d'absence n'a de sens que pour « non »
    }
    sql('UPDATE inscriptions SET reponse = ?, justification = ? WHERE activite_id = ? AND membre_id = ?', [$reponse, $justification, $a['id'], $x['id']]);
    return rep_activite($a, $x);
});

/**
 * Contrôle des champs d'une activité (création ou modification).
 */
function valider_activite(array $d, bool $creation): void
{
    $date = $d['date'] ?? '';
    $montant = $d['montant_participation'] ?? null;
    valider([
        'titre'                 => texte($d['titre'] ?? '') === '' ? 'Le titre est obligatoire.' : '',
        'date'                  => !$date ? 'La date est obligatoire.' : (!date_valide($date) ? 'Date invalide.' : ($creation && est_passee($date) ? 'La date doit être aujourd’hui ou plus tard.' : '')),
        'heure'                 => !heure_valide($d['heure'] ?? '') ? 'Heure invalide (format 14:30).' : '',
        'lieu'                  => texte($d['lieu'] ?? '') === '' ? 'Le lieu est obligatoire.' : '',
        'places'                => !(entier($d['places'] ?? null) > 0) ? 'Nombre de places invalide.' : '',
        'montant_participation' => $montant !== '' && $montant !== null && !(entier($montant) >= 0) ? 'Montant invalide.' : '',
    ]);
}

/* POST /activites (droit activites) */
route('POST', '/activites', function (array $req) {
    exiger($req, 'activites');
    $d = $req['donnees'];
    valider_activite($d, true);
    $a = transaction(function () use ($d) {
        $id = inserer('activites', [
            'titre'       => texte($d['titre'], 150),
            'description' => texte($d['description'] ?? '', 5000),
            'date'        => $d['date'],
            'heure'       => (string) ($d['heure'] ?? ''),
            'lieu'        => texte($d['lieu'], 150),
            'places'      => entier($d['places']),
            'publique'    => vrai_sauf_faux($d['publique'] ?? true) ? 1 : 0,
            'statut'      => 'prevue',
        ]);
        // Activité payante : une cotisation « Participation » est créée, due par les seuls inscrits
        $montant = entier($d['montant_participation'] ?? null) ?? 0;
        if ($montant > 0) {
            inserer('cotisations', [
                'libelle'     => tronquer('Participation : ' . texte($d['titre'], 150), 150),
                'montant'     => $montant,
                'echeance'    => $d['date'],
                'periode'     => texte($d['titre'], 150),
                'activite_id' => $id,
            ]);
        }
        return ligne('SELECT * FROM activites WHERE id = ?', [$id]);
    });
    if (vrai_sauf_faux($d['notifier'] ?? true)) {
        notifier(['type' => 'tous'], 'Nouvelle activité : ' . $a['titre'], format_date($a['date'], 'long') . ' · ' . $a['lieu'], '#/activites');
    }
    journaliser($req, 'Activité créée : ' . $a['titre']);
    return rep_activite($a, $req['utilisateur']);
});

/* PUT /activites/:id (droit activites) : prévient les inscrits si la date, l'heure ou le lieu change */
route('PUT', '/activites/:id', function (array $req) {
    exiger($req, 'activites');
    $a = trouver_activite($req['params']['id']);
    $d = $req['donnees'];
    valider_activite($d, false);
    $inscrits = inscrits_de((int) $a['id']);
    if (entier($d['places']) < count($inscrits)) {
        erreur(422, 'Il y a déjà ' . count($inscrits) . ' inscrits.', ['places' => 'Minimum ' . count($inscrits) . ' (inscrits actuels).']);
    }
    $nouveau = [
        'titre'       => texte($d['titre'], 150),
        'description' => texte($d['description'] ?? '', 5000),
        'date'        => $d['date'],
        'heure'       => (string) ($d['heure'] ?? ''),
        'lieu'        => texte($d['lieu'], 150),
        'places'      => entier($d['places']),
        'publique'    => vrai_sauf_faux($d['publique'] ?? true) ? 1 : 0,
    ];
    $changement = $a['date'] !== $nouveau['date'] || $a['heure'] !== $nouveau['heure'] || $a['lieu'] !== $nouveau['lieu'];
    modifier('activites', (int) $a['id'], $nouveau);
    if ($changement) {
        foreach ($inscrits as $membreId) {
            notifier(['type' => 'membre', 'id' => $membreId], 'Changement : ' . $nouveau['titre'],
                'Nouvelle date ou lieu : ' . format_date($nouveau['date'], 'long') . ' · ' . $nouveau['lieu'], '#/activites');
        }
    }
    journaliser($req, 'Activité modifiée : ' . $nouveau['titre']);
    return rep_activite(trouver_activite($a['id']), $req['utilisateur']);
});

/* PUT /activites/:id/annuler { motif } (droit activites) */
route('PUT', '/activites/:id/annuler', function (array $req) {
    exiger($req, 'activites');
    $a = trouver_activite($req['params']['id']);
    if (est_passee($a['date'])) {
        erreur(409, 'Impossible d’annuler une activité terminée.');
    }
    $motif = texte($req['donnees']['motif'] ?? '', 255);
    sql("UPDATE activites SET statut = 'annulee', motif_annulation = ? WHERE id = ?", [$motif, $a['id']]);
    foreach (inscrits_de((int) $a['id']) as $membreId) {
        notifier(['type' => 'membre', 'id' => $membreId], 'Activité annulée : ' . $a['titre'], $motif !== '' ? $motif : 'Le bureau a annulé cette activité.', '#/activites');
    }
    journaliser($req, 'Activité annulée : ' . $a['titre']);
    return rep_activite(trouver_activite($a['id']), $req['utilisateur']);
});

/* DELETE /activites/:id (droit activites) : interdit si des paiements y sont liés */
route('DELETE', '/activites/:id', function (array $req) {
    exiger($req, 'activites');
    $a = trouver_activite($req['params']['id']);
    $payes = (int) valeur('SELECT COUNT(*) FROM paiements p JOIN cotisations c ON c.id = p.cotisation_id WHERE c.activite_id = ?', [$a['id']]);
    if ($payes > 0) {
        erreur(409, 'Des paiements sont liés à cette activité : annulez-la plutôt que de la supprimer.');
    }
    // La base supprime aussi les inscriptions et la cotisation liée (ON DELETE CASCADE)
    sql('DELETE FROM activites WHERE id = ?', [$a['id']]);
    journaliser($req, 'Activité supprimée : ' . $a['titre']);
    return ['ok' => true];
});

/* GET /activites/:id/inscrits (droit activites) */
route('GET', '/activites/:id/inscrits', function (array $req) {
    exiger($req, 'activites');
    $a = trouver_activite($req['params']['id']);
    $liste = lignes('SELECT i.membre_id, u.nom, u.prenoms, u.photo, u.telephone, i.reponse, i.justification, i.presence, i.date
                       FROM inscriptions i JOIN utilisateurs u ON u.id = i.membre_id
                      WHERE i.activite_id = ? ORDER BY u.nom, u.prenoms', [$a['id']]);
    return array_map(function ($i) {
        $i['membre_id'] = (int) $i['membre_id'];
        return $i;
    }, $liste);
});

/* PUT /activites/:id/presences { presences: [{ membre_id, presence: P|A|E }] } (droit activites) */
route('PUT', '/activites/:id/presences', function (array $req) {
    exiger($req, 'activites');
    $a = trouver_activite($req['params']['id']);
    if (jours_avant($a['date']) > 0) {
        erreur(409, 'L’appel se fait le jour de l’activité ou après.');
    }
    $presences = $req['donnees']['presences'] ?? [];
    transaction(function () use ($presences, $a) {
        foreach (is_array($presences) ? $presences : [] as $p) {
            if (!is_array($p) || entier($p['membre_id'] ?? null) === null) {
                continue;
            }
            $valeur = in_array($p['presence'] ?? null, ['P', 'A', 'E'], true) ? $p['presence'] : null;
            sql('UPDATE inscriptions SET presence = ? WHERE activite_id = ? AND membre_id = ?', [$valeur, $a['id'], entier($p['membre_id'])]);
        }
    });
    journaliser($req, 'Appel enregistré : ' . $a['titre']);
    return rep_activite($a, $req['utilisateur']);
});
