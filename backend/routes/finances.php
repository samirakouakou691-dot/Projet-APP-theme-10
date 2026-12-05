<?php
/* =====================================================================
   Le Grin · routes/finances.php
   Routes de l'argent :
   - côté membre : mes cotisations, mes paiements, payer par Mobile Money ;
   - côté trésorerie (droit « finances ») : cotisations, paiements,
     impayés, relances, caisse (recettes et dépenses), bilan annuel.
   Les calculs (reste à payer, état, impayés) sont dans metier/finances.php.
   ===================================================================== */
declare(strict_types=1);

/** Modes de paiement et opérateurs (mêmes textes que constantes.js). */
const MODES_PAIEMENT = ['Espèces', 'Orange Money', 'MTN MoMo', 'Moov Money', 'Wave', 'Virement bancaire', 'Chèque'];
const OPERATEURS_MOBILE = ['Orange Money', 'MTN MoMo', 'Moov Money', 'Wave'];

/* ---------------------------------------------------------------------
   Espace membre
   --------------------------------------------------------------------- */

/* GET /moi/cotisations -> ce que je dois, avec payé / reste / état */
route('GET', '/moi/cotisations', function (array $req) {
    $x = exiger_membre($req);
    $liste = fin_cotisations_de(fin_charger(), (int) $x['id']);
    usort($liste, fn($a, $b) => strcmp($a['echeance'], $b['echeance']));
    return $liste;
});

/* GET /moi/paiements -> mes reçus */
route('GET', '/moi/paiements', function (array $req) {
    $x = exiger_membre($req);
    return array_map('rep_paiement', lignes(SQL_PAIEMENTS . ' WHERE p.membre_id = ? ORDER BY p.date DESC, p.id DESC', [$x['id']]));
});

/*
 * POST /moi/paiements { cotisation_id, montant, operateur, telephone }
 * Paiement Mobile Money SIMULÉ : il est validé tout de suite.
 * Avec un vrai agrégateur (CinetPay, FedaPay...), on répondrait
 * { statut: 'en_attente', url_paiement } et le paiement ne serait créé
 * qu'à la confirmation de l'agrégateur (voir docs/API.md).
 */
route('POST', '/moi/paiements', function (array $req) {
    $x = exiger_membre($req);
    if (!mode_demo()) {
        // Vraie base : sans agrégateur (CinetPay, FedaPay...), un paiement « simulé » permettrait
        // à un membre de se déclarer payé sans payer. Le trésorier enregistre donc les paiements.
        erreur(409, 'Le paiement en ligne n’est pas encore activé. Payez auprès du trésorier : il enregistrera votre paiement et votre reçu apparaîtra ici.');
    }
    $d = $req['donnees'];
    $cot = trouver_cotisation($d['cotisation_id'] ?? null);
    $f = fin_charger();
    if (!fin_est_concerne($f, $f['cotisations'][$cot['id']], (int) $x['id'])) {
        erreur(403, 'Cette cotisation ne vous concerne pas.');
    }
    $s = fin_situation($f, $f['cotisations'][$cot['id']], (int) $x['id']);
    $montant = entier($d['montant'] ?? null);
    valider([
        'operateur' => !in_array($d['operateur'] ?? '', OPERATEURS_MOBILE, true) ? 'Choisissez un opérateur.' : '',
        'telephone' => !telephone_valide($d['telephone'] ?? '') ? 'Numéro Mobile Money invalide.' : '',
        'montant'   => !($montant > 0) ? 'Montant invalide.' : ($montant > $s['reste'] ? 'Le montant dépasse le reste à payer (' . format_montant($s['reste']) . ').' : ''),
    ]);
    $paiement = creer_paiement([
        'membre_id'      => $x['id'],
        'membre_nom'     => nom_complet($x),
        'cotisation_id'  => $cot['id'],
        'montant'        => $montant,
        'mode'           => $d['operateur'],
        'date'           => aujourdhui(),
        'reference'      => 'MM' . substr((string) hrtime(true), -9),  // référence de transaction simulée
        'enregistre_par' => 'Paiement en ligne',
    ]);
    notifier(['type' => 'membre', 'id' => $x['id']], 'Paiement reçu', format_montant($montant) . ' pour « ' . $cot['libelle'] . ' ». Merci !', '#/cotisations');
    journaliser($req, 'Paiement en ligne (' . $d['operateur'] . ') : ' . $cot['libelle'] . ', ' . format_montant($montant));
    return ['statut' => 'valide', 'paiement' => $paiement];
});

/* ---------------------------------------------------------------------
   Cotisations (droit finances)
   --------------------------------------------------------------------- */

/* GET /cotisations -> liste avec concernés, payés, attendu, encaissé, taux */
route('GET', '/cotisations', function (array $req) {
    exiger($req, 'finances');
    $f = fin_charger();
    $liste = array_values($f['cotisations']);
    usort($liste, fn($a, $b) => strcmp($b['echeance'], $a['echeance']));   // échéance la plus lointaine d'abord
    return array_map(fn($c) => rep_cotisation($f, $c), $liste);
});

/** Contrôle des champs d'une cotisation. */
function valider_cotisation(array $d): void
{
    $echeance = $d['echeance'] ?? '';
    valider([
        'libelle'  => texte($d['libelle'] ?? '') === '' ? 'Le libellé est obligatoire.' : '',
        'montant'  => !(entier($d['montant'] ?? null) > 0) ? 'Le montant doit être supérieur à 0.' : '',
        'echeance' => !$echeance ? 'La date limite est obligatoire.' : (!date_valide($echeance) ? 'Date invalide.' : ''),
    ]);
}

/* POST /cotisations { libelle, montant, echeance, periode, activite_id } */
route('POST', '/cotisations', function (array $req) {
    exiger($req, 'finances');
    $d = $req['donnees'];
    valider_cotisation($d);
    $activiteId = entier($d['activite_id'] ?? null) ?: null;
    if ($activiteId !== null) {
        trouver_activite($activiteId);                               // 404 si l'activité n'existe pas
    }
    $libelle = texte($d['libelle'], 150);
    $id = inserer('cotisations', [
        'libelle'     => $libelle,
        'montant'     => entier($d['montant']),
        'echeance'    => $d['echeance'],
        'periode'     => texte($d['periode'] ?? '', 150) ?: $libelle,
        'activite_id' => $activiteId,
    ]);
    $f = fin_charger();
    $c = $f['cotisations'][$id];
    // On prévient seulement les membres concernés : tous les actifs, ou les inscrits de l'activité
    $texteNotif = format_montant($c['montant']) . ' avant le ' . format_date($c['echeance']);
    if ($activiteId !== null) {
        foreach (fin_concernes($f, $c) as $membreId) {
            notifier(['type' => 'membre', 'id' => $membreId], 'Nouvelle cotisation : ' . $libelle, $texteNotif, '#/cotisations');
        }
    } else {
        notifier(['type' => 'tous'], 'Nouvelle cotisation : ' . $libelle, $texteNotif, '#/cotisations');
    }
    journaliser($req, 'Cotisation créée : ' . $libelle);
    return rep_cotisation($f, $c);
});

/* PUT /cotisations/:id */
route('PUT', '/cotisations/:id', function (array $req) {
    exiger($req, 'finances');
    $c = trouver_cotisation($req['params']['id']);
    $d = $req['donnees'];
    valider_cotisation($d);
    $libelle = texte($d['libelle'], 150);
    modifier('cotisations', (int) $c['id'], [
        'libelle'  => $libelle,
        'montant'  => entier($d['montant']),
        'echeance' => $d['echeance'],
        'periode'  => texte($d['periode'] ?? '', 150) ?: $libelle,
    ]);
    journaliser($req, 'Cotisation modifiée : ' . $libelle);
    $f = fin_charger();
    return rep_cotisation($f, $f['cotisations'][$c['id']]);
});

/* DELETE /cotisations/:id : 409 si des paiements existent */
route('DELETE', '/cotisations/:id', function (array $req) {
    exiger($req, 'finances');
    $c = trouver_cotisation($req['params']['id']);
    if (valeur('SELECT COUNT(*) FROM paiements WHERE cotisation_id = ?', [$c['id']])) {
        erreur(409, 'Des paiements existent pour cette cotisation : suppression impossible.');
    }
    sql('DELETE FROM cotisations WHERE id = ?', [$c['id']]);
    journaliser($req, 'Cotisation supprimée : ' . $c['libelle']);
    return ['ok' => true];
});

/* ---------------------------------------------------------------------
   Paiements (droit finances)
   --------------------------------------------------------------------- */

/* GET /paiements?membre_id=&cotisation_id= */
route('GET', '/paiements', function (array $req) {
    exiger($req, 'finances');
    $conditions = [];
    $params = [];
    if (entier($req['donnees']['membre_id'] ?? null)) {
        $conditions[] = 'p.membre_id = ?';
        $params[] = entier($req['donnees']['membre_id']);
    }
    if (entier($req['donnees']['cotisation_id'] ?? null)) {
        $conditions[] = 'p.cotisation_id = ?';
        $params[] = entier($req['donnees']['cotisation_id']);
    }
    $where = $conditions ? ' WHERE ' . implode(' AND ', $conditions) : '';
    return array_map('rep_paiement', lignes(SQL_PAIEMENTS . $where . ' ORDER BY p.date DESC, p.id DESC', $params));
});

/* POST /paiements { membre_id, cotisation_id, montant, mode, date, reference } (encaissement par la trésorerie) */
route('POST', '/paiements', function (array $req) {
    $moi = exiger($req, 'finances');
    $d = $req['donnees'];
    $x = trouver_utilisateur($d['membre_id'] ?? null, 'Membre');
    $c = trouver_cotisation($d['cotisation_id'] ?? null);
    $f = fin_charger();
    $concerne = fin_est_concerne($f, $f['cotisations'][$c['id']], (int) $x['id']);
    $s = $concerne ? fin_situation($f, $f['cotisations'][$c['id']], (int) $x['id']) : null;
    $montant = entier($d['montant'] ?? null);
    $date = $d['date'] ?? '';
    valider([
        'cotisation_id' => !$s ? 'Ce membre n’est pas concerné par cette cotisation.' : '',
        'montant'       => !($montant > 0) ? 'Montant invalide.' : ($s && $montant > $s['reste'] ? 'Le montant dépasse le reste à payer (' . format_montant($s['reste']) . ').' : ''),
        'mode'          => !in_array($d['mode'] ?? '', MODES_PAIEMENT, true) ? 'Choisissez un mode de paiement.' : '',
        'date'          => !$date ? 'La date est obligatoire.' : (!date_valide($date) ? 'Date invalide.' : ($date > aujourdhui() ? 'La date ne peut pas être dans le futur.' : '')),
    ]);
    $paiement = creer_paiement([
        'membre_id'      => $x['id'],
        'membre_nom'     => nom_complet($x),
        'cotisation_id'  => $c['id'],
        'montant'        => $montant,
        'mode'           => $d['mode'],
        'date'           => $date,
        'reference'      => texte($d['reference'] ?? '', 100),
        'enregistre_par' => nom_complet($moi),
    ]);
    notifier(['type' => 'membre', 'id' => $x['id']], 'Paiement enregistré', format_montant($montant) . ' pour « ' . $c['libelle'] . ' ». Votre reçu est disponible.', '#/cotisations');
    journaliser($req, 'Paiement enregistré : ' . nom_complet($x) . ', ' . $c['libelle'] . ' (' . format_montant($montant) . ')');
    return $paiement;
});

/* DELETE /paiements/:id : annulation d'un paiement (tracée dans le journal) */
route('DELETE', '/paiements/:id', function (array $req) {
    exiger($req, 'finances');
    $p = entier($req['params']['id']) !== null ? ligne('SELECT * FROM paiements WHERE id = ?', [entier($req['params']['id'])]) : null;
    if (!$p) {
        erreur(404, 'Paiement introuvable.');
    }
    sql('DELETE FROM paiements WHERE id = ?', [$p['id']]);
    journaliser($req, 'Paiement annulé : ' . $p['numero_recu'] . ' (' . $p['membre_nom'] . ', ' . format_montant((int) $p['montant']) . ')');
    return ['ok' => true];
});

/* GET /impayes */
route('GET', '/impayes', function (array $req) {
    exiger($req, 'finances');
    return fin_impayes(fin_charger());
});

/* POST /relances { elements: [{ membre_id, cotisation_id }], canal } */
route('POST', '/relances', function (array $req) {
    $moi = exiger($req, 'finances');
    $elements = $req['donnees']['elements'] ?? [];
    if (!is_array($elements) || !$elements) {
        erreur(422, 'Aucun impayé sélectionné.');
    }
    $canal = in_array($req['donnees']['canal'] ?? '', ['notification', 'email', 'sms', 'whatsapp'], true) ? $req['donnees']['canal'] : 'notification';
    // On ne relance que de VRAIS impayés (un élément inventé est ignoré)
    $impayes = [];
    foreach (fin_impayes(fin_charger()) as $i) {
        $impayes[$i['membre_id'] . '-' . $i['cotisation_id']] = $i;
    }
    $n = 0;
    foreach ($elements as $e) {
        $i = is_array($e) ? ($impayes[entier($e['membre_id'] ?? null) . '-' . entier($e['cotisation_id'] ?? null)] ?? null) : null;
        if (!$i) {
            continue;
        }
        $texteRelance = 'Reste à payer : ' . format_montant($i['reste']) . ' (date limite : ' . format_date($i['echeance']) . ').';
        notifier(['type' => 'membre', 'id' => $i['membre_id']], 'Rappel : ' . $i['libelle'], $texteRelance, '#/cotisations');
        if ($canal === 'email') {
            envoyer_courriel($i['email'], 'Rappel : ' . $i['libelle'], 'Bonjour ' . $i['membre_nom'] . ",\n\n" . $texteRelance . "\n\nMerci !");
        } elseif ($canal === 'sms') {
            envoyer_sms($i['telephone'], 'Rappel ' . $i['libelle'] . '. ' . $texteRelance);
        }
        $n++;
    }
    inserer('envois', [
        'canal'            => $canal,
        'cible'            => json_encode(['type' => 'impayes']),
        'cible_libelle'    => $n . ' relance(s) de cotisation',
        'sujet'            => 'Relance',
        'message'          => 'Rappel automatique des sommes restant à payer.',
        'date'             => maintenant(),
        'auteur'           => nom_complet($moi),
        'nb_destinataires' => $n,
    ]);
    journaliser($req, 'Relances envoyées : ' . $n);
    return ['envoyees' => $n];
});

/* ---------------------------------------------------------------------
   Caisse : recettes et dépenses hors cotisations (droit finances)
   --------------------------------------------------------------------- */

/** Opération au format du frontend. */
function rep_operation(array $o): array
{
    $o['id'] = (int) $o['id'];
    $o['montant'] = (int) $o['montant'];
    return $o;
}

/** Charge une opération ou renvoie 404. */
function trouver_operation($id): array
{
    $o = entier($id) !== null ? ligne('SELECT * FROM operations WHERE id = ?', [entier($id)]) : null;
    if (!$o) {
        erreur(404, 'Opération introuvable.');
    }
    return $o;
}

/** Contrôle des champs d'une opération de caisse. */
function valider_operation(array $d): void
{
    $date = $d['date'] ?? '';
    valider([
        'type'    => !in_array($d['type'] ?? '', ['recette', 'depense'], true) ? 'Type invalide.' : '',
        'libelle' => texte($d['libelle'] ?? '') === '' ? 'Le libellé est obligatoire.' : '',
        'montant' => !(entier($d['montant'] ?? null) > 0) ? 'Le montant doit être supérieur à 0.' : '',
        'date'    => !$date ? 'La date est obligatoire.' : (!date_valide($date) ? 'Date invalide.' : ($date > aujourdhui() ? 'La date ne peut pas être dans le futur.' : '')),
    ]);
}

/** Champs d'une opération prêts pour la base. */
function champs_operation(array $d): array
{
    return [
        'type'      => $d['type'],
        'libelle'   => texte($d['libelle'], 150),
        'montant'   => entier($d['montant']),
        'date'      => $d['date'],
        'categorie' => texte($d['categorie'] ?? '', 50) ?: 'Autre',
        'reference' => texte($d['reference'] ?? '', 100),
    ];
}

/* GET /operations?type=recette|depense */
route('GET', '/operations', function (array $req) {
    exiger($req, 'finances');
    $type = $req['donnees']['type'] ?? '';
    if (in_array($type, ['recette', 'depense'], true)) {
        return array_map('rep_operation', lignes('SELECT * FROM operations WHERE type = ? ORDER BY date DESC, id DESC', [$type]));
    }
    return array_map('rep_operation', lignes('SELECT * FROM operations ORDER BY date DESC, id DESC'));
});

/* POST /operations */
route('POST', '/operations', function (array $req) {
    exiger($req, 'finances');
    valider_operation($req['donnees']);
    $champs = champs_operation($req['donnees']);
    $id = inserer('operations', $champs);
    journaliser($req, ($champs['type'] === 'recette' ? 'Recette' : 'Dépense') . ' ajoutée : ' . $champs['libelle'] . ' (' . format_montant($champs['montant']) . ')');
    return rep_operation(trouver_operation($id));
});

/* PUT /operations/:id */
route('PUT', '/operations/:id', function (array $req) {
    exiger($req, 'finances');
    $o = trouver_operation($req['params']['id']);
    valider_operation($req['donnees']);
    $champs = champs_operation($req['donnees']);
    modifier('operations', (int) $o['id'], $champs);
    journaliser($req, 'Opération modifiée : ' . $champs['libelle']);
    return rep_operation(trouver_operation($o['id']));
});

/* DELETE /operations/:id */
route('DELETE', '/operations/:id', function (array $req) {
    exiger($req, 'finances');
    $o = trouver_operation($req['params']['id']);
    sql('DELETE FROM operations WHERE id = ?', [$o['id']]);
    journaliser($req, 'Opération supprimée : ' . $o['libelle'] . ' (' . format_montant((int) $o['montant']) . ')');
    return ['ok' => true];
});

/* GET /finances/bilan?annee=2026 -> 12 mois, totaux, répartition par catégorie */
route('GET', '/finances/bilan', function (array $req) {
    exiger($req, 'finances');
    $annee = (string) ($req['donnees']['annee'] ?? date('Y'));
    if (!preg_match('/^\d{4}$/', $annee)) {
        $annee = date('Y');
    }
    $montants = fin_montants_par_mois();
    $cles = [];
    for ($m = 1; $m <= 12; $m++) {
        $cles[] = $annee . '-' . str_pad((string) $m, 2, '0', STR_PAD_LEFT);
    }

    // Répartition par catégorie (les cotisations sont une catégorie de recettes)
    $parCategorie = function (string $type) use ($annee) {
        $t = [];
        foreach (lignes('SELECT categorie, SUM(montant) AS total FROM operations WHERE type = ? AND YEAR(date) = ? GROUP BY categorie', [$type, (int) $annee]) as $l) {
            $t[$l['categorie']] = (int) $l['total'];
        }
        if ($type === 'recette') {
            $cot = (int) valeur('SELECT COALESCE(SUM(montant), 0) FROM paiements WHERE YEAR(date) = ?', [(int) $annee]);
            if ($cot > 0) {
                $t['Cotisations'] = $cot;
            }
        }
        arsort($t);                                                  // du plus gros montant au plus petit
        $liste = [];
        foreach ($t as $categorie => $montant) {
            $liste[] = ['categorie' => (string) $categorie, 'montant' => $montant];
        }
        return $liste;
    };

    // Années pour lesquelles il existe des chiffres (+ l'année en cours)
    $annees = array_map('strval', colonne('SELECT DISTINCT YEAR(date) FROM paiements UNION SELECT DISTINCT YEAR(date) FROM operations'));
    $annees[] = date('Y');
    $annees = array_values(array_unique($annees));
    rsort($annees);

    return [
        'annee'                  => $annee,
        'annees_disponibles'     => $annees,
        'mois'                   => fin_par_mois($montants, $cles),
        'total'                  => fin_totaux($montants, $annee),
        'recettes_par_categorie' => $parCategorie('recette'),
        'depenses_par_categorie' => $parCategorie('depense'),
    ];
});
