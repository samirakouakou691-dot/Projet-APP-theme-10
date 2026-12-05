<?php
/* =====================================================================
   Le Grin · backend/noyau/outils.php
   Rôle : petites fonctions utilisées par toutes les routes :
   nettoyage et validation des données reçues, dates, mise en forme
   des montants pour les textes des notifications.
   ---------------------------------------------------------------------
   Les règles de validation sont les MÊMES que celles du frontend
   (assets/js/core/utils.js) : un e-mail accepté d'un côté l'est de l'autre.
   ===================================================================== */
declare(strict_types=1);

/* ---------------------------------------------------------------------
   Nettoyage des données reçues
   --------------------------------------------------------------------- */

/**
 * Texte propre : converti en chaîne, espaces enlevés au début et à la fin,
 * coupé à $max caractères pour ne jamais dépasser la taille de la colonne MySQL.
 */
function texte($valeur, int $max = 255): string
{
    if (is_array($valeur) || is_object($valeur)) {
        return '';                                                   // un tableau n'est jamais un texte valable
    }
    $t = trim((string) ($valeur ?? ''));
    $t = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $t) ?? '';   // caractères de contrôle invisibles
    return mb_substr($t, 0, $max);
}

/**
 * Nombre entier, ou null si la valeur n'en est pas un.
 * Accepte 5000, "5000" et 5000.0 ; refuse "5 000", "abc", 12.5.
 */
function entier($valeur): ?int
{
    if (is_int($valeur)) {
        return $valeur;
    }
    if (is_float($valeur) && floor($valeur) === $valeur && abs($valeur) < PHP_INT_MAX) {
        return (int) $valeur;
    }
    if (is_string($valeur) && preg_match('/^-?\d{1,12}$/', trim($valeur))) {
        return (int) trim($valeur);
    }
    return null;
}

/** Vrai / faux à partir de true, 1, "1", "true", "on"... */
function booleen($valeur): bool
{
    if (is_bool($valeur)) {
        return $valeur;
    }
    return in_array(strtolower((string) $valeur), ['1', 'true', 'on', 'oui'], true);
}

/* ---------------------------------------------------------------------
   Validation
   --------------------------------------------------------------------- */

/**
 * Regroupe les erreurs par champ et renvoie une erreur 422 s'il y en a.
 * Exemple : valider(['nom' => $nom === '' ? 'Le nom est obligatoire.' : '']);
 * Un message vide veut dire « ce champ est correct ».
 */
function valider(array $regles): void
{
    $erreurs = array_filter($regles, fn($message) => $message !== '' && $message !== null);
    if ($erreurs) {
        erreur(422, 'Certains champs sont à corriger.', $erreurs);
    }
}

/** Même règle que le frontend : quelquechose@domaine.extension */
function email_valide($email): bool
{
    return is_string($email) && (bool) preg_match('/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/u', trim($email)) && mb_strlen($email) <= 190;
}

/** Téléphone : 8 à 15 chiffres (espaces, points, tirets, parenthèses et + acceptés) */
function telephone_valide($tel): bool
{
    if (!is_string($tel) && !is_int($tel)) {
        return false;
    }
    $chiffres = preg_replace('/^\+/', '', preg_replace('/[\s.\-()]/', '', (string) $tel));
    return (bool) preg_match('/^\d{8,15}$/', $chiffres);
}

/** Date réelle au format AAAA-MM-JJ (refuse 2026-02-30). */
function date_valide($date): bool
{
    if (!is_string($date) || !preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m)) {
        return false;
    }
    return checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
}

/** Heure HH:MM (ou vide, l'heure étant facultative). */
function heure_valide($heure): bool
{
    return $heure === '' || $heure === null || (is_string($heure) && (bool) preg_match('/^([01]\d|2[0-3]):[0-5]\d$/', $heure));
}

/** Longueur minimale des mots de passe (même valeur que constantes.js) */
const MOT_DE_PASSE_MIN = 8;

/** Message d'erreur pour un mot de passe trop court, sinon chaîne vide. */
function erreur_mot_de_passe($mdp): string
{
    if (!is_string($mdp) || mb_strlen($mdp) < MOT_DE_PASSE_MIN) {
        return 'Au moins ' . MOT_DE_PASSE_MIN . ' caractères.';
    }
    if (strlen($mdp) > 72) {
        return '72 caractères maximum.';                             // limite de l'algorithme bcrypt
    }
    return '';
}

/* ---------------------------------------------------------------------
   Dates (heure d'Abidjan, UTC+0)
   --------------------------------------------------------------------- */

/** Date du jour : '2026-12-05' */
function aujourdhui(): string
{
    return date('Y-m-d');
}

/** Date et heure actuelles pour MySQL : '2026-12-05 14:30:00' */
function maintenant(): string
{
    return date('Y-m-d H:i:s');
}

/** Ajoute (ou retire) des jours à une date. */
function ajouter_jours(string $date, int $jours): string
{
    return date('Y-m-d', strtotime(substr($date, 0, 10) . ' ' . ($jours >= 0 ? '+' : '') . $jours . ' days'));
}

/** Vrai si la date est STRICTEMENT avant aujourd'hui (même règle que le frontend). */
function est_passee(?string $date): bool
{
    return $date !== null && $date !== '' && substr($date, 0, 10) < aujourdhui();
}

/** Nombre de jours entre aujourd'hui et la date (négatif si elle est passée). */
function jours_avant(string $date): int
{
    return (int) round((strtotime(substr($date, 0, 10)) - strtotime(aujourdhui())) / 86400);
}

/* ---------------------------------------------------------------------
   Mise en forme (textes des notifications, comme le faux serveur)
   --------------------------------------------------------------------- */

const JOURS_FR = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MOIS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

/** 5000 -> « 5 000 FCFA » (espace fine insécable comme le navigateur) */
function format_montant(int $montant, ?string $devise = null): string
{
    return number_format($montant, 0, ',', "\u{202F}") . ' ' . ($devise ?? devise());
}

/** '2026-12-15' -> « 15/12/2026 », ou en style 'long' -> « mardi 15 décembre 2026 » */
function format_date(?string $date, string $style = 'court'): string
{
    if (!$date) {
        return '';
    }
    $t = strtotime(substr($date, 0, 10));
    if ($style === 'long') {
        return JOURS_FR[(int) date('w', $t)] . ' ' . date('j', $t) . ' ' . MOIS_FR[(int) date('n', $t) - 1] . ' ' . date('Y', $t);
    }
    return date('d/m/Y', $t);
}

/** '2026-12-15T14:30:00' -> « 15/12/2026 à 14:30 » */
function format_date_heure(string $dateHeure): string
{
    $t = strtotime(str_replace('T', ' ', $dateHeure));
    return date('d/m/Y', $t) . ' à ' . date('H:i', $t);
}

/** '14:30' -> « 14 h 30 » */
function format_heure(?string $heure): string
{
    if (!$heure) {
        return '';
    }
    $p = explode(':', $heure);
    return $p[0] . ' h ' . ($p[1] ?? '00');
}

/** Coupe un texte trop long et ajoute « … » */
function tronquer(string $texte, int $max): string
{
    return mb_strlen($texte) > $max ? mb_substr($texte, 0, $max - 1) . '…' : $texte;
}

/** « Aya Traoré » à partir d'une ligne utilisateur (prénoms + nom). */
function nom_complet(?array $personne): string
{
    return $personne ? trim(($personne['prenoms'] ?? '') . ' ' . ($personne['nom'] ?? '')) : '';
}

/** Ligne unique des paramètres de l'association (lue une fois par requête). */
function parametres(bool $relire = false): array
{
    static $p = null;
    if ($p === null || $relire) {
        $p = ligne('SELECT nom, sigle, slogan, mission, devise, annee, email, telephone, adresse, date_creation, logo, mode_demo FROM parametres WHERE id = 1')
            ?? ['nom' => 'Le Grin', 'sigle' => '', 'slogan' => '', 'mission' => '', 'devise' => 'FCFA', 'annee' => '',
                'email' => '', 'telephone' => '', 'adresse' => '', 'date_creation' => null, 'logo' => null, 'mode_demo' => 0];
        $p['mission'] = $p['mission'] ?? '';
        // Base de démonstration (installée avec les données fictives) ou vraie base (installée vide)
        $p['mode_demo'] = (bool) $p['mode_demo'];
    }
    return $p;
}

/**
 * Vrai si la base est une base de DÉMONSTRATION (installée avec 02_donnees_demo.sql).
 * Dans ce cas seulement : comptes de démo sur la page de connexion, lien « mot de passe
 * oublié » affiché à l'écran, paiement Mobile Money simulé.
 */
function mode_demo(): bool
{
    return parametres()['mode_demo'];
}

/** Mot de passe provisoire donné par le bureau (à transmettre au membre, qui le changera). */
function mot_de_passe_provisoire(): string
{
    return 'Bienvenue' . random_int(10000000, 99999999);
}

/** Monnaie de l'association (FCFA par défaut). */
function devise(): string
{
    return parametres()['devise'] ?: 'FCFA';
}

/** Chaîne aléatoire impossible à deviner (jetons de session, noms de fichiers). */
function aleatoire(int $octets = 32): string
{
    return bin2hex(random_bytes($octets));
}
