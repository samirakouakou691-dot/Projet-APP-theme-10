<?php
/* =====================================================================
   Le Grin · backend/config.php
   Rôle : LES réglages du backend (connexion MySQL, durée des sessions...).
   Le mode démonstration ne se règle pas ici : il dépend de la base
   installée (installer-base.bat, choix 1 = démo, choix 2 = vraie base).
   ---------------------------------------------------------------------
   Les valeurs par défaut ci-dessous marchent avec WampServer tel qu'il
   est installé (utilisateur « root » sans mot de passe).
   Pour changer un réglage SANS toucher au code (par exemple chez un
   hébergeur), copier backend/.env.example en backend/.env et y écrire
   les nouvelles valeurs. Le fichier .env n'est jamais envoyé sur GitHub.
   ===================================================================== */
declare(strict_types=1);

// Valeurs par défaut (WampServer sur ce PC)
const CONFIG_DEFAUT = [
    'DB_HOTE'              => '127.0.0.1',   // adresse du serveur MySQL (127.0.0.1 = ce PC)
    'DB_PORT'              => '3306',        // port de MySQL dans WAMP (MariaDB est sur 3307)
    'DB_NOM'               => 'legrin',      // nom de la base de données
    'DB_UTILISATEUR'       => 'root',        // utilisateur MySQL de WAMP
    'DB_MOT_DE_PASSE'      => '',            // vide par défaut dans WAMP
    'MODE_DEBUG'           => '0',           // 1 = affiche le détail des erreurs PHP (jamais en ligne !)
    'DUREE_SESSION_HEURES' => '168',         // durée d'une connexion : 168 h = 7 jours
    'ORIGINES_AUTORISEES'  => '',            // autres sites autorisés à appeler l'API (CORS), séparés par des virgules
    'URL_SITE'             => '',            // adresse publique du site pour les liens des e-mails (vide = devinée)
    'FUSEAU_HORAIRE'       => 'Africa/Abidjan',
];

/**
 * Renvoie la valeur d'un réglage : d'abord backend/.env, sinon la valeur par défaut.
 * Exemple : config('DB_NOM') donne 'legrin'.
 */
function config(string $cle): string
{
    static $valeurs = null;                                   // lu une seule fois par requête
    if ($valeurs === null) {
        $valeurs = CONFIG_DEFAUT;
        $fichier = __DIR__ . '/.env';
        if (is_file($fichier)) {
            // Chaque ligne « CLE=valeur » remplace la valeur par défaut ; les lignes # sont des commentaires
            foreach (file($fichier, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $ligne) {
                $ligne = trim($ligne);
                if ($ligne === '' || $ligne[0] === '#' || !str_contains($ligne, '=')) {
                    continue;
                }
                [$k, $v] = explode('=', $ligne, 2);
                $valeurs[trim($k)] = trim(trim($v), "\"'");    // enlève les guillemets éventuels
            }
        }
    }
    return $valeurs[$cle] ?? '';
}

/** Vrai si un réglage vaut 1, true, oui ou on. */
function config_vrai(string $cle): bool
{
    return in_array(strtolower(config($cle)), ['1', 'true', 'oui', 'on'], true);
}
