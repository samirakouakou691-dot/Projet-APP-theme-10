<?php
/* =====================================================================
   Le Grin · backend/noyau/securite.php
   Rôle : sessions (jetons) et contrôle des droits.
   ---------------------------------------------------------------------
   Comment marche la connexion :
   1. le membre envoie e-mail + mot de passe à /auth/connexion ;
   2. le serveur vérifie le mot de passe haché (password_verify) ;
   3. il crée un jeton aléatoire de 64 caractères et le renvoie ;
   4. le frontend renvoie ce jeton à chaque requête
      (en-tête « Authorization: Bearer <jeton> ») ;
   5. le serveur retrouve la session grâce à l'EMPREINTE du jeton
      (SHA-256). Le jeton lui-même n'est jamais écrit dans la base.
   Le frontend cache les menus, mais c'est ICI que les droits sont
   vraiment vérifiés : chaque route d'administration appelle exiger().
   ===================================================================== */
declare(strict_types=1);

/** Les six droits possibles (mêmes identifiants que constantes.js). */
const PERMISSIONS = ['membres', 'finances', 'activites', 'reunions', 'communication', 'administration'];

/**
 * Crée une session pour un utilisateur et renvoie le jeton à donner au frontend.
 */
function ouvrir_session(int $utilisateurId): string
{
    $jeton = aleatoire(32);                                          // 64 caractères hexadécimaux
    $heures = max(1, (int) config('DUREE_SESSION_HEURES'));
    inserer('sessions', [
        'jeton_hash'     => hash('sha256', $jeton),                  // on ne stocke que l'empreinte
        'utilisateur_id' => $utilisateurId,
        'cree_le'        => maintenant(),
        'expire_le'      => date('Y-m-d H:i:s', time() + $heures * 3600),
    ]);
    sql('DELETE FROM sessions WHERE expire_le < ?', [maintenant()]); // ménage des sessions expirées
    return $jeton;
}

/**
 * Utilisateur correspondant au jeton reçu, ou null (pas de jeton, jeton
 * expiré, ou compte qui n'est plus actif : sa session est alors coupée).
 */
function utilisateur_de_la_session(?string $jeton): ?array
{
    if ($jeton === null) {
        return null;
    }
    $id = valeur('SELECT utilisateur_id FROM sessions WHERE jeton_hash = ? AND expire_le > ?', [hash('sha256', $jeton), maintenant()]);
    if (!$id) {
        return null;
    }
    $x = charger_utilisateur((int) $id);
    if (!$x || $x['statut'] !== 'actif') {
        return null;                                                 // compte suspendu ou radié : session coupée
    }
    return $x;
}

/** Ferme toutes les sessions d'un utilisateur (sauf, éventuellement, celle en cours). */
function fermer_sessions(int $utilisateurId, ?string $saufJeton = null): void
{
    if ($saufJeton) {
        sql('DELETE FROM sessions WHERE utilisateur_id = ? AND jeton_hash <> ?', [$utilisateurId, hash('sha256', $saufJeton)]);
    } else {
        sql('DELETE FROM sessions WHERE utilisateur_id = ?', [$utilisateurId]);
    }
}

/* ---------------------------------------------------------------------
   Contrôles d'accès (mêmes noms que dans le faux serveur)
   --------------------------------------------------------------------- */

/** Exige un compte connecté, sinon 401 (le frontend renvoie à la connexion). */
function connecte(array $req): array
{
    if (!$req['utilisateur']) {
        erreur(401, 'Session expirée. Veuillez vous reconnecter.');
    }
    return $req['utilisateur'];
}

/** Exige un droit précis (finances, membres...), sinon 403. */
function exiger(array $req, string $permission): array
{
    $x = connecte($req);
    if (!a_perm($x, $permission)) {
        erreur(403, 'Vous n’avez pas le droit d’accéder à cette rubrique.');
    }
    return $x;
}

/** Exige un compte « membre » (pas un administrateur technique), sinon 403. */
function exiger_membre(array $req): array
{
    $x = connecte($req);
    if ($x['role'] !== 'membre') {
        erreur(403, 'Action réservée aux membres.');
    }
    return $x;
}

/** Vrai si l'utilisateur possède ce droit. */
function a_perm(?array $x, string $permission): bool
{
    return $x !== null && in_array($permission, $x['permissions'] ?? [], true);
}

/** Vrai si l'utilisateur fait partie du bureau (au moins un droit). */
function est_bureau(?array $x): bool
{
    return $x !== null && !empty($x['permissions']);
}

/** Hache un mot de passe (bcrypt). Le résultat est différent à chaque fois, c'est normal. */
function hacher_mot_de_passe(string $mdp): string
{
    return password_hash($mdp, PASSWORD_DEFAULT);
}
