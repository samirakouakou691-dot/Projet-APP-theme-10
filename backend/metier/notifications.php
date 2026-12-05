<?php
/* =====================================================================
   Le Grin · backend/metier/notifications.php
   Rôle : prévenir les membres (notifications dans la cloche), garder une
   trace des actions (journal) et « envoyer » e-mails et SMS.
   ---------------------------------------------------------------------
   E-MAILS ET SMS : aucun service d'envoi n'est branché pour l'instant.
   Chaque message est écrit dans la table envois_simules (lisible dans
   phpMyAdmin). Pour de vrais envois, il suffira de changer le corps de
   envoyer_courriel() et envoyer_sms() (Brevo, API SMS d'Orange...).
   ===================================================================== */
declare(strict_types=1);

/**
 * Crée une notification.
 * $cible : ['type' => 'tous'] | ['type' => 'membre', 'id' => 5] | ['type' => 'groupe', 'id' => 2] | ['type' => 'bureau']
 * $lien : page du site à ouvrir au clic (ex. '#/cotisations').
 */
function notifier(array $cible, string $titre, string $texte = '', string $lien = ''): void
{
    $type = in_array($cible['type'] ?? '', ['tous', 'membre', 'groupe', 'bureau'], true) ? $cible['type'] : 'tous';
    inserer('notifications', [
        'cible_type' => $type,
        'cible_id'   => in_array($type, ['membre', 'groupe'], true) ? entier($cible['id'] ?? null) : null,
        'titre'      => tronquer($titre, 200),
        'texte'      => $texte,
        'date'       => maintenant(),
        'lien'       => tronquer($lien, 255),
    ]);
}

/**
 * Condition SQL « cette notification est pour moi » (même règle que le faux serveur) :
 * - 'tous'   : tous les comptes membres (pas les administrateurs techniques) ;
 * - 'membre' : uniquement ce membre ;
 * - 'groupe' : les membres de ce groupe ;
 * - 'bureau' : les comptes qui ont au moins un droit.
 * Renvoie [texte SQL, paramètres]. La table doit s'appeler « n » dans la requête.
 */
function condition_notifications(array $x): array
{
    $conditions = ["(n.cible_type = 'membre' AND n.cible_id = ?)"];
    $parametres = [(int) $x['id']];
    if ($x['role'] === 'membre') {
        $conditions[] = "n.cible_type = 'tous'";
    }
    if ($x['groupes']) {
        $conditions[] = "(n.cible_type = 'groupe' AND n.cible_id IN (" . marques($x['groupes']) . '))';
        $parametres = array_merge($parametres, $x['groupes']);
    }
    if (est_bureau($x)) {
        $conditions[] = "n.cible_type = 'bureau'";
    }
    return ['(' . implode(' OR ', $conditions) . ')', $parametres];
}

/**
 * Ajoute une ligne au journal : qui (l'utilisateur connecté ou « Visiteur »), quand, quoi.
 */
function journaliser(array $req, string $action): void
{
    inserer('journal', [
        'date'   => maintenant(),
        'auteur' => $req['utilisateur'] ? tronquer(nom_complet($req['utilisateur']), 255) : 'Visiteur',
        'action' => tronquer($action, 500),
    ]);
}

/**
 * « Envoie » un e-mail. Aujourd'hui : simulé (table envois_simules).
 * Pour un vrai envoi : appeler ici l'API de Brevo avec la clé lue dans backend/.env.
 */
function envoyer_courriel(string $destinataire, string $sujet, string $texte): void
{
    if (!email_valide($destinataire)) {
        return;
    }
    inserer('envois_simules', [
        'date'         => maintenant(),
        'canal'        => 'email',
        'destinataire' => $destinataire,
        'sujet'        => tronquer('[' . parametres()['nom'] . '] ' . $sujet, 200),
        'texte'        => $texte,
    ]);
}

/**
 * « Envoie » un SMS. Aujourd'hui : simulé (table envois_simules).
 */
function envoyer_sms(string $telephone, string $texte): void
{
    if (!telephone_valide($telephone)) {
        return;
    }
    inserer('envois_simules', [
        'date'         => maintenant(),
        'canal'        => 'sms',
        'destinataire' => $telephone,
        'sujet'        => '',
        'texte'        => tronquer($texte, 480),
    ]);
}

/**
 * Adresse du site, pour les liens écrits dans les e-mails.
 * En ligne, la régler dans backend/.env (URL_SITE) : l'adresse devinée à partir
 * de la requête peut être falsifiée par un visiteur malveillant.
 */
function url_site(): string
{
    $configuree = config('URL_SITE');
    if ($configuree !== '') {
        return rtrim($configuree, '/') . '/';
    }
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    $hote = preg_replace('/[^A-Za-z0-9.\-:\[\]]/', '', $_SERVER['HTTP_HOST'] ?? 'localhost');
    $chemin = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $pos = strpos($chemin, '/api/');
    return ($https ? 'https' : 'http') . '://' . $hote . ($pos !== false ? substr($chemin, 0, $pos) : '') . '/';
}
