<?php
/* =====================================================================
   Le Grin · backend/metier/utilisateurs.php
   Rôle : lire un compte avec ses droits et ses groupes, le transformer
   en objet « utilisateur » pour le frontend (sans le mot de passe),
   et les règles communes aux comptes (numéro de membre, dernier admin).
   ===================================================================== */
declare(strict_types=1);

/** Postes du bureau, dans l'ordre d'affichage (mêmes textes que constantes.js). */
const POSTES = ['Président(e)', 'Vice-président(e)', 'Secrétaire général(e)', 'Trésorier(ère)', 'Chargé(e) de communication', 'Membre'];

/** Statuts possibles d'un membre et leur libellé (pour le journal). */
const STATUTS = ['attente' => 'En attente', 'actif' => 'Actif', 'suspendu' => 'Suspendu', 'radie' => 'Radié'];

/** Préférences par défaut d'un nouveau compte. */
const PREFERENCES_DEFAUT = ['rappels_email' => true, 'rappels_sms' => false];

/**
 * Charge un compte complet (avec droits, groupes et mot de passe haché),
 * ou null s'il n'existe pas. Usage interne au serveur uniquement.
 */
function charger_utilisateur(int $id): ?array
{
    $x = ligne('SELECT * FROM utilisateurs WHERE id = ?', [$id]);
    return $x ? completer_utilisateurs([$x])[0] : null;
}

/** Comme charger_utilisateur(), mais renvoie une erreur 404 si le compte n'existe pas. */
function trouver_utilisateur($id, string $libelle = 'Membre'): array
{
    $x = entier($id) !== null ? charger_utilisateur(entier($id)) : null;
    if (!$x) {
        erreur(404, $libelle . ' introuvable.');
    }
    return $x;
}

/**
 * Ajoute à chaque compte de la liste : ses droits, ses groupes et ses
 * préférences décodées. Deux requêtes seulement, quel que soit le nombre de comptes.
 */
function completer_utilisateurs(array $liste): array
{
    if (!$liste) {
        return [];
    }
    $ids = array_column($liste, 'id');
    $droits = [];
    foreach (lignes('SELECT utilisateur_id, permission FROM utilisateur_permissions WHERE utilisateur_id IN (' . marques($ids) . ') ORDER BY permission', $ids) as $p) {
        $droits[$p['utilisateur_id']][] = $p['permission'];          // ORDER BY sur un ENUM = ordre de PERMISSIONS
    }
    $groupes = [];
    foreach (lignes('SELECT utilisateur_id, groupe_id FROM utilisateur_groupes WHERE utilisateur_id IN (' . marques($ids) . ') ORDER BY groupe_id', $ids) as $g) {
        $groupes[$g['utilisateur_id']][] = (int) $g['groupe_id'];
    }
    foreach ($liste as &$x) {
        $x['permissions'] = $droits[$x['id']] ?? [];
        $x['groupes'] = $groupes[$x['id']] ?? [];
        $prefs = $x['preferences'] ? json_decode($x['preferences'], true) : null;
        $x['preferences'] = [
            'rappels_email' => (bool) ($prefs['rappels_email'] ?? true),
            'rappels_sms'   => (bool) ($prefs['rappels_sms'] ?? false),
        ];
    }
    return $liste;
}

/**
 * Objet « utilisateur » envoyé au frontend : JAMAIS le mot de passe.
 * Champs : voir docs/API.md (id, numero, nom, prenoms, email...).
 */
function rep_utilisateur(array $x): array
{
    return [
        'id'            => (int) $x['id'],
        'numero'        => $x['numero'],
        'nom'           => $x['nom'],
        'prenoms'       => $x['prenoms'],
        'email'         => $x['email'],
        'telephone'     => $x['telephone'],
        'role'          => $x['role'],
        'poste'         => $x['poste'],
        'statut'        => $x['statut'],
        'date_adhesion' => $x['date_adhesion'],
        'date_demande'  => $x['date_demande'],
        'groupes'       => $x['groupes'],
        'permissions'   => $x['permissions'],
        'photo'         => $x['photo'],
        'motivation'    => $x['motivation'] ?? '',
        'preferences'   => $x['preferences'],
        // vrai tant que la personne garde le mot de passe donné par le bureau
        'mot_de_passe_provisoire' => (bool) ($x['mot_de_passe_provisoire'] ?? false),
    ];
}

/** Garde seulement les droits qui existent, sans doublon. */
function filtrer_permissions($liste): array
{
    if (!is_array($liste)) {
        return [];
    }
    return array_values(array_intersect(PERMISSIONS, $liste));     // dans l'ordre officiel
}

/** Remplace tous les droits d'un compte. */
function definir_permissions(int $id, array $permissions): void
{
    sql('DELETE FROM utilisateur_permissions WHERE utilisateur_id = ?', [$id]);
    foreach (filtrer_permissions($permissions) as $p) {
        inserer('utilisateur_permissions', ['utilisateur_id' => $id, 'permission' => $p]);
    }
}

/** Remplace tous les groupes d'un membre (les groupes inconnus sont ignorés). */
function definir_groupes(int $id, $groupes): void
{
    sql('DELETE FROM utilisateur_groupes WHERE utilisateur_id = ?', [$id]);
    $ids = array_unique(array_filter(array_map('entier', is_array($groupes) ? $groupes : [])));
    if (!$ids) {
        return;
    }
    $existants = colonne('SELECT id FROM groupes WHERE id IN (' . marques($ids) . ')', array_values($ids));
    foreach ($existants as $g) {
        inserer('utilisateur_groupes', ['utilisateur_id' => $id, 'groupe_id' => (int) $g]);
    }
}

/**
 * Donne un numéro de membre (ADH-0015) s'il n'en a pas encore :
 * le plus grand numéro existant + 1.
 */
function attribuer_numero(int $id): void
{
    if (valeur('SELECT numero FROM utilisateurs WHERE id = ?', [$id])) {
        return;
    }
    $max = (int) valeur("SELECT COALESCE(MAX(CAST(SUBSTRING(numero, 5) AS UNSIGNED)), 0) FROM utilisateurs WHERE numero LIKE 'ADH-%'");
    sql('UPDATE utilisateurs SET numero = ? WHERE id = ?', ['ADH-' . str_pad((string) ($max + 1), 4, '0', STR_PAD_LEFT), $id]);
}

/**
 * Garde-fou : il doit TOUJOURS rester au moins un compte actif avec le droit
 * « administration », sinon plus personne ne pourrait gérer le site.
 * $nouvelles = droits que le compte $x aura après l'action.
 */
function verifier_dernier_admin(array $x, array $nouvelles): void
{
    if (in_array('administration', $nouvelles, true)) {
        return;
    }
    $autres = (int) valeur(
        "SELECT COUNT(*) FROM utilisateurs u
           JOIN utilisateur_permissions p ON p.utilisateur_id = u.id AND p.permission = 'administration'
          WHERE u.id <> ? AND u.statut = 'actif'",
        [(int) $x['id']]
    );
    if ($autres === 0) {
        erreur(409, 'Il doit rester au moins un compte avec le droit « Administration ».');
    }
}

/** Vrai si l'e-mail est déjà pris par un AUTRE compte que $saufId. */
function email_deja_pris(string $email, ?int $saufId = null): bool
{
    return (bool) valeur('SELECT COUNT(*) FROM utilisateurs WHERE email = ? AND id <> ?', [$email, $saufId ?? 0]);
}

/** Noms des groupes à partir de leurs id (pour l'annuaire). */
function noms_groupes(array $ids): array
{
    static $tous = null;
    if ($tous === null) {
        $tous = array_column(lignes('SELECT id, nom FROM groupes'), 'nom', 'id');
    }
    return array_values(array_filter(array_map(fn($id) => $tous[$id] ?? null, $ids)));
}

/** Position du poste dans l'ordre du bureau (Président(e) d'abord), 99 si inconnu. */
function ordre_poste(?string $poste): int
{
    $i = array_search($poste, POSTES, true);
    return $i === false ? 99 : $i;
}
