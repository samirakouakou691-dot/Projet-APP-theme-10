<?php
/* =====================================================================
   Le Grin · backend/metier/activites.php
   Rôle : transformer les activités de la base en objets « activite »
   pour le frontend, avec les calculs (places restantes, passée ou non,
   taux de présence, inscription du membre connecté).
   ===================================================================== */
declare(strict_types=1);

/** Charge une activité ou renvoie une erreur 404. */
function trouver_activite($id): array
{
    $a = entier($id) !== null ? ligne('SELECT * FROM activites WHERE id = ?', [entier($id)]) : null;
    if (!$a) {
        erreur(404, 'Activité introuvable.');
    }
    return $a;
}

/**
 * Objets « activite » pour une liste d'activités (voir docs/API.md).
 * $moi : membre connecté (pour « mon_inscription »), ou null.
 * Trois requêtes en tout, même pour 100 activités.
 */
function rep_activites(array $activites, ?array $moi): array
{
    if (!$activites) {
        return [];
    }
    $ids = array_column($activites, 'id');

    // Inscriptions de ces activités, rangées par activité
    $inscriptions = [];
    foreach (lignes('SELECT activite_id, membre_id, date, reponse, justification, presence FROM inscriptions WHERE activite_id IN (' . marques($ids) . ') ORDER BY date, membre_id', $ids) as $i) {
        $inscriptions[$i['activite_id']][] = $i;
    }

    // Cotisation (participation) liée à chaque activité : la plus récente si plusieurs
    $cotisations = [];
    foreach (lignes('SELECT id, libelle, montant, activite_id FROM cotisations WHERE activite_id IN (' . marques($ids) . ') ORDER BY id', $ids) as $c) {
        $cotisations[$c['activite_id']] = ['id' => (int) $c['id'], 'libelle' => $c['libelle'], 'montant' => (int) $c['montant']];
    }

    $resultat = [];
    foreach ($activites as $a) {
        $liste = $inscriptions[$a['id']] ?? [];
        $mienne = null;
        foreach ($liste as $i) {
            if ($moi && (int) $i['membre_id'] === (int) $moi['id']) {
                $mienne = ['membre_id' => (int) $i['membre_id'], 'date' => $i['date'], 'reponse' => $i['reponse'], 'justification' => $i['justification'], 'presence' => $i['presence']];
            }
        }
        $resultat[] = [
            'id'               => (int) $a['id'],
            'titre'            => $a['titre'],
            'description'      => $a['description'] ?? '',
            'date'             => $a['date'],
            'heure'            => $a['heure'],
            'lieu'             => $a['lieu'],
            'places'           => (int) $a['places'],
            'publique'         => (bool) $a['publique'],
            'statut'           => $a['statut'],
            'motif_annulation' => $a['motif_annulation'],
            'passee'           => est_passee($a['date']),
            'nb_inscrits'      => count($liste),
            'places_restantes' => max(0, (int) $a['places'] - count($liste)),
            'cotisation'       => $cotisations[$a['id']] ?? null,
            'mon_inscription'  => $mienne,
            'taux_presence'    => taux_presence($liste),
        ];
    }
    return $resultat;
}

/** Une seule activité (même format que rep_activites). */
function rep_activite(array $a, ?array $moi): array
{
    return rep_activites([$a], $moi)[0];
}

/**
 * Taux de présence en % parmi les inscrits déjà pointés à l'appel
 * (null si l'appel n'a pas encore été fait).
 */
function taux_presence(array $inscriptions): ?int
{
    $pointes = array_filter($inscriptions, fn($i) => $i['presence'] !== null);
    if (!$pointes) {
        return null;
    }
    $presents = array_filter($pointes, fn($i) => $i['presence'] === 'P');
    return (int) round(count($presents) / count($pointes) * 100);
}

/** Id de la cotisation liée à une activité (ou null si elle est gratuite). */
function cotisation_de_activite(int $activiteId): ?int
{
    $id = valeur('SELECT id FROM cotisations WHERE activite_id = ? ORDER BY id DESC LIMIT 1', [$activiteId]);
    return $id ? (int) $id : null;
}

/** Ids des membres inscrits à une activité. */
function inscrits_de(int $activiteId): array
{
    return array_map('intval', colonne('SELECT membre_id FROM inscriptions WHERE activite_id = ?', [$activiteId]));
}

/**
 * Vrai sauf si la valeur est explicitement « faux ».
 * Pour les cases cochées par défaut (publique, notifier, convoquer) :
 * comme le faux serveur, seul false les désactive.
 */
function vrai_sauf_faux($valeur): bool
{
    return !($valeur === false || $valeur === 0 || $valeur === '0' || $valeur === 'false');
}
