<?php
/* =====================================================================
   Le Grin · routes/tableau-de-bord.php
   Route du tableau de bord du bureau : tous les chiffres clés en une
   seule requête (membres, finances, présences, impayés, messages...).
   ===================================================================== */
declare(strict_types=1);

/* GET /admin/tableau-de-bord (tout membre du bureau, quel que soit son droit) */
route('GET', '/admin/tableau-de-bord', function (array $req) {
    $x = connecte($req);
    if (!est_bureau($x)) {
        erreur(403, 'Accès réservé au bureau.');
    }

    // Membres par statut
    $statuts = ['actif' => 0, 'attente' => 0, 'suspendu' => 0, 'radie' => 0];
    foreach (lignes("SELECT statut, COUNT(*) AS nb FROM utilisateurs WHERE role = 'membre' GROUP BY statut") as $l) {
        $statuts[$l['statut']] = (int) $l['nb'];
    }

    // Cotisations : attendu et encaissé (un trop-perçu ne compte pas)
    $f = fin_charger();
    $attendu = 0;
    $encaisse = 0;
    foreach ($f['cotisations'] as $c) {
        foreach (fin_concernes($f, $c) as $membreId) {
            $attendu += $c['montant'];
            $encaisse += min($c['montant'], fin_paye($f, $membreId, (int) $c['id']));
        }
    }
    $montants = fin_montants_par_mois();
    $totaux = fin_totaux($montants);

    // Présences à toutes les activités
    $presences = ['P' => 0, 'A' => 0, 'E' => 0];
    foreach (lignes('SELECT presence, COUNT(*) AS nb FROM inscriptions WHERE presence IS NOT NULL GROUP BY presence') as $l) {
        $presences[$l['presence']] = (int) $l['nb'];
    }

    $impayes = fin_impayes($f);
    return [
        'membres'               => [
            'actifs'    => $statuts['actif'],
            'attente'   => $statuts['attente'],
            'suspendus' => $statuts['suspendu'],
            'radies'    => $statuts['radie'],
            'total'     => array_sum($statuts),
        ],
        'finances'              => [
            'recettes' => $totaux['recettes'],
            'depenses' => $totaux['depenses'],
            'solde'    => $totaux['solde'],
            'attendu'  => $attendu,
            'encaisse' => $encaisse,
            'taux'     => $attendu ? (int) round($encaisse / $attendu * 100) : 0,
        ],
        'par_mois'              => fin_par_mois($montants, derniers_mois(6)),
        'presences'             => $presences,
        'activites_a_venir'     => rep_activites(lignes("SELECT * FROM activites WHERE statut <> 'annulee' AND date >= ? ORDER BY date, heure, id LIMIT 4", [aujourdhui()]), null),
        'impayes'               => [
            'nombre'    => count($impayes),
            'en_retard' => count(array_filter($impayes, fn($i) => $i['en_retard'])),
            'montant'   => array_sum(array_column($impayes, 'reste')),
        ],
        'messages_non_repondus' => (int) valeur("SELECT COUNT(*) FROM messages WHERE reponse IS NULL OR reponse = ''"),
        'derniers_paiements'    => array_map('rep_paiement', lignes(SQL_PAIEMENTS . ' ORDER BY p.date DESC, p.id DESC LIMIT 5')),
        'journal'               => array_map('rep_journal', lignes('SELECT * FROM journal ORDER BY date DESC, id DESC LIMIT 6')),
    ];
});
