<?php
/* =====================================================================
   Le Grin · backend/demarrage.php
   Rôle : charger tout le backend dans le bon ordre.
   1. les réglages ;
   2. le noyau (base de données, HTTP, outils, sécurité, fichiers) ;
   3. les règles métier (utilisateurs, activités, finances, notifications) ;
   4. les routes (chaque fichier de routes/ déclare ses routes avec route()).
   ===================================================================== */
declare(strict_types=1);

require __DIR__ . '/config.php';

// Fuseau horaire : toutes les dates du site sont à l'heure d'Abidjan (UTC+0)
date_default_timezone_set(config('FUSEAU_HORAIRE') ?: 'Africa/Abidjan');
mb_internal_encoding('UTF-8');

// Les erreurs PHP ne s'affichent jamais au visiteur : elles deviennent des exceptions,
// attrapées par traiter_requete() et notées dans backend/stockage/erreurs.log.
ini_set('display_errors', '0');
error_reporting(E_ALL);
set_error_handler(function (int $niveau, string $message, string $fichier, int $ligne): bool {
    if (!(error_reporting() & $niveau)) {
        return false;                                                // erreur volontairement ignorée (opérateur @)
    }
    throw new ErrorException($message, 0, $niveau, $fichier, $ligne);
});

// Noyau
require __DIR__ . '/noyau/http.php';
require __DIR__ . '/noyau/base.php';
require __DIR__ . '/noyau/outils.php';
require __DIR__ . '/noyau/securite.php';
require __DIR__ . '/noyau/fichiers.php';

// Règles métier
require __DIR__ . '/metier/utilisateurs.php';
require __DIR__ . '/metier/notifications.php';
require __DIR__ . '/metier/activites.php';
require __DIR__ . '/metier/finances.php';

// Routes (l'ordre n'a pas d'importance : chaque adresse est unique)
foreach (['auth', 'public', 'profil', 'activites', 'finances', 'membres', 'communication', 'reunions', 'tableau-de-bord', 'administration'] as $fichier) {
    require __DIR__ . '/routes/' . $fichier . '.php';
}
