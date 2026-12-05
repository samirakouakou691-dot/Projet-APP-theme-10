<?php
/* =====================================================================
   Le Grin · backend/metier/finances.php
   Rôle : les RÈGLES DE CALCUL financières (docs/API.md, section 4).
   ---------------------------------------------------------------------
   1. Membres concernés par une cotisation : tous les membres actifs,
      ou seulement les inscrits si elle est liée à une activité
      (et personne si l'activité est annulée).
   2. Payé = somme des paiements du membre pour cette cotisation.
      Reste = montant - payé (minimum 0).
   3. État : paye, en_retard (échéance passée), partiel, a_payer.
   4. Impayés = toutes les paires (membre concerné, cotisation) avec un reste > 0.
   ---------------------------------------------------------------------
   Méthode : fin_charger() lit en une fois tout ce qu'il faut (cotisations,
   activités, inscrits, membres, sommes payées), puis les fonctions fin_*
   calculent en mémoire. Une association compte quelques centaines de
   membres au plus : c'est simple, rapide et facile à vérifier.
   ===================================================================== */
declare(strict_types=1);

/**
 * Lit toutes les données utiles aux calculs financiers.
 * À rappeler après une modification si on veut des chiffres à jour.
 */
function fin_charger(): array
{
    $f = ['cotisations' => [], 'activites' => [], 'inscrits' => [], 'membres' => [], 'actifs' => [], 'payes' => []];
    foreach (lignes('SELECT * FROM cotisations ORDER BY id') as $c) {
        $c['montant'] = (int) $c['montant'];
        $f['cotisations'][$c['id']] = $c;
    }
    foreach (lignes('SELECT id, titre, statut FROM activites') as $a) {
        $f['activites'][$a['id']] = $a;
    }
    foreach (lignes('SELECT activite_id, membre_id FROM inscriptions ORDER BY date, membre_id') as $i) {
        $f['inscrits'][$i['activite_id']][] = (int) $i['membre_id'];
    }
    foreach (lignes('SELECT id, nom, prenoms, email, telephone, role, statut FROM utilisateurs ORDER BY id') as $m) {
        $f['membres'][$m['id']] = $m;
        if ($m['role'] === 'membre' && $m['statut'] === 'actif') {
            $f['actifs'][] = (int) $m['id'];
        }
    }
    // SUM() renvoie un nombre décimal sous forme de texte : on le convertit en entier
    foreach (lignes('SELECT membre_id, cotisation_id, SUM(montant) AS total FROM paiements WHERE membre_id IS NOT NULL GROUP BY membre_id, cotisation_id') as $p) {
        $f['payes'][$p['membre_id']][$p['cotisation_id']] = (int) $p['total'];
    }
    return $f;
}

/** Règle 1 : ids des membres qui doivent payer cette cotisation. */
function fin_concernes(array $f, array $cot): array
{
    if ($cot['activite_id']) {
        $a = $f['activites'][$cot['activite_id']] ?? null;
        if (!$a || $a['statut'] === 'annulee') {
            return [];                                               // activité annulée : plus personne ne doit payer
        }
        return $f['inscrits'][$cot['activite_id']] ?? [];
    }
    return $f['actifs'];
}

/** Vrai si le membre doit payer cette cotisation. */
function fin_est_concerne(array $f, array $cot, int $membreId): bool
{
    return in_array($membreId, fin_concernes($f, $cot), true);
}

/** Règle 2 : total déjà payé par le membre pour la cotisation. */
function fin_paye(array $f, int $membreId, int $cotisationId): int
{
    return $f['payes'][$membreId][$cotisationId] ?? 0;
}

/** Règle 3 : état de la cotisation pour un membre. */
function fin_etat(array $cot, int $paye): string
{
    if ($paye >= $cot['montant']) {
        return 'paye';
    }
    if (est_passee($cot['echeance'])) {
        return 'en_retard';
    }
    return $paye > 0 ? 'partiel' : 'a_payer';
}

/** Situation d'un membre pour une cotisation (format de /moi/cotisations). */
function fin_situation(array $f, array $cot, int $membreId): array
{
    $paye = fin_paye($f, $membreId, (int) $cot['id']);
    $act = $cot['activite_id'] ? ($f['activites'][$cot['activite_id']] ?? null) : null;
    return [
        'id'       => (int) $cot['id'],
        'libelle'  => $cot['libelle'],
        'montant'  => $cot['montant'],
        'echeance' => $cot['echeance'],
        'periode'  => $cot['periode'],
        'activite' => $act ? ['id' => (int) $act['id'], 'titre' => $act['titre']] : null,
        'paye'     => $paye,
        'reste'    => max(0, $cot['montant'] - $paye),
        'etat'     => fin_etat($cot, $paye),
    ];
}

/** Toutes les cotisations qui concernent un membre, avec sa situation. */
function fin_cotisations_de(array $f, int $membreId): array
{
    $liste = [];
    foreach ($f['cotisations'] as $c) {
        if (fin_est_concerne($f, $c, $membreId)) {
            $liste[] = fin_situation($f, $c, $membreId);
        }
    }
    return $liste;
}

/** Règle 4 : liste des impayés, de l'échéance la plus ancienne à la plus récente. */
function fin_impayes(array $f): array
{
    $resultat = [];
    foreach ($f['cotisations'] as $c) {
        foreach (fin_concernes($f, $c) as $membreId) {
            $m = $f['membres'][$membreId] ?? null;
            if (!$m) {
                continue;
            }
            $s = fin_situation($f, $c, $membreId);
            if ($s['reste'] > 0) {
                $resultat[] = [
                    'membre_id'     => $membreId,
                    'membre_nom'    => nom_complet($m),
                    'telephone'     => $m['telephone'],
                    'email'         => $m['email'],
                    'cotisation_id' => (int) $c['id'],
                    'libelle'       => $c['libelle'],
                    'montant'       => $c['montant'],
                    'paye'          => $s['paye'],
                    'reste'         => $s['reste'],
                    'echeance'      => $c['echeance'],
                    'en_retard'     => $s['etat'] === 'en_retard',
                ];
            }
        }
    }
    usort($resultat, fn($a, $b) => strcmp($a['echeance'], $b['echeance']));
    return $resultat;
}

/** Cotisation vue par la trésorerie : combien de concernés, de payés, attendu, encaissé, taux. */
function rep_cotisation(array $f, array $c): array
{
    $concernes = fin_concernes($f, $c);
    $encaisse = 0;
    $payes = 0;
    foreach ($concernes as $membreId) {
        $p = fin_paye($f, $membreId, (int) $c['id']);
        $encaisse += min($p, $c['montant']);                         // un trop-perçu ne compte pas deux fois
        if ($p >= $c['montant']) {
            $payes++;
        }
    }
    $attendu = $c['montant'] * count($concernes);
    $act = $c['activite_id'] ? ($f['activites'][$c['activite_id']] ?? null) : null;
    return [
        'id'             => (int) $c['id'],
        'libelle'        => $c['libelle'],
        'montant'        => $c['montant'],
        'echeance'       => $c['echeance'],
        'periode'        => $c['periode'],
        'activite_id'    => $c['activite_id'] !== null ? (int) $c['activite_id'] : null,
        'activite_titre' => $act['titre'] ?? null,
        'nb_concernes'   => count($concernes),
        'nb_payes'       => $payes,
        'attendu'        => $attendu,
        'encaisse'       => $encaisse,
        'taux'           => $attendu ? (int) round($encaisse / $attendu * 100) : 0,
    ];
}

/** Cotisation par son id, ou erreur 404. */
function trouver_cotisation($id): array
{
    $c = entier($id) !== null ? ligne('SELECT * FROM cotisations WHERE id = ?', [entier($id)]) : null;
    if (!$c) {
        erreur(404, 'Cotisation introuvable.');
    }
    $c['montant'] = (int) $c['montant'];
    return $c;
}

/* ---------------------------------------------------------------------
   Paiements
   --------------------------------------------------------------------- */

/** Requête de base d'un paiement, avec le libellé de sa cotisation. */
const SQL_PAIEMENTS = 'SELECT p.id, p.membre_id, p.membre_nom, p.cotisation_id, c.libelle AS cotisation_libelle, p.montant, p.mode, p.date,
                              p.reference, p.numero_recu, p.enregistre_par
                         FROM paiements p LEFT JOIN cotisations c ON c.id = p.cotisation_id';

/** Met un paiement au format du frontend. */
function rep_paiement(array $p): array
{
    $p['id'] = (int) $p['id'];
    $p['membre_id'] = $p['membre_id'] !== null ? (int) $p['membre_id'] : null;
    $p['cotisation_id'] = (int) $p['cotisation_id'];
    $p['montant'] = (int) $p['montant'];
    $p['cotisation_libelle'] = $p['cotisation_libelle'] ?? 'Cotisation supprimée';
    return $p;
}

/**
 * Enregistre un paiement et lui donne un numéro de reçu unique
 * REC-<année>-<numéro> (le numéro est l'id du paiement : jamais deux fois le même).
 */
function creer_paiement(array $donnees): array
{
    return transaction(function () use ($donnees) {
        $id = inserer('paiements', $donnees);
        $recu = 'REC-' . substr($donnees['date'], 0, 4) . '-' . str_pad((string) $id, 4, '0', STR_PAD_LEFT);
        sql('UPDATE paiements SET numero_recu = ? WHERE id = ?', [$recu, $id]);
        return rep_paiement(ligne(SQL_PAIEMENTS . ' WHERE p.id = ?', [$id]));
    });
}

/* ---------------------------------------------------------------------
   Recettes et dépenses (tableau de bord, bilan)
   Les paiements de cotisations comptent comme des recettes.
   --------------------------------------------------------------------- */

/**
 * Totaux par mois : ['2026-11' => ['recettes' => 62500, 'depenses' => 22000], ...]
 */
function fin_montants_par_mois(): array
{
    $mois = [];
    foreach (lignes("SELECT DATE_FORMAT(date, '%Y-%m') AS mois, SUM(montant) AS total FROM paiements GROUP BY mois") as $l) {
        $mois[$l['mois']]['recettes'] = ($mois[$l['mois']]['recettes'] ?? 0) + (int) $l['total'];
    }
    foreach (lignes("SELECT DATE_FORMAT(date, '%Y-%m') AS mois, type, SUM(montant) AS total FROM operations GROUP BY mois, type") as $l) {
        $cle = $l['type'] === 'recette' ? 'recettes' : 'depenses';
        $mois[$l['mois']][$cle] = ($mois[$l['mois']][$cle] ?? 0) + (int) $l['total'];
    }
    return $mois;
}

/** Lignes { mois, recettes, depenses, solde } pour la liste de mois demandée. */
function fin_par_mois(array $montants, array $cles): array
{
    return array_map(function ($cle) use ($montants) {
        $r = $montants[$cle]['recettes'] ?? 0;
        $d = $montants[$cle]['depenses'] ?? 0;
        return ['mois' => $cle, 'recettes' => $r, 'depenses' => $d, 'solde' => $r - $d];
    }, $cles);
}

/** Total des recettes et dépenses (toutes années, ou une seule année 'AAAA'). */
function fin_totaux(array $montants, ?string $annee = null): array
{
    $r = 0;
    $d = 0;
    foreach ($montants as $mois => $m) {
        if ($annee === null || str_starts_with((string) $mois, $annee)) {
            $r += $m['recettes'] ?? 0;
            $d += $m['depenses'] ?? 0;
        }
    }
    return ['recettes' => $r, 'depenses' => $d, 'solde' => $r - $d];
}

/** Clés des $n derniers mois, du plus ancien au mois en cours : ['2026-07', ..., '2026-12']. */
function derniers_mois(int $n): array
{
    $cles = [];
    $debut = strtotime(date('Y-m-01'));
    for ($i = $n - 1; $i >= 0; $i--) {
        $cles[] = date('Y-m', strtotime('-' . $i . ' months', $debut));
    }
    return $cles;
}
