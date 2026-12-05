<?php
/* =====================================================================
   Le Grin · backend/outils/installer.php
   Rôle : créer la base MySQL « legrin » puis importer
   database/01_structure.sql et database/02_donnees_demo.sql.
   ---------------------------------------------------------------------
   Lancement : double-clic sur installer-base.bat (à la racine du projet),
   ou dans un terminal :
       php backend/outils/installer.php            (avec les données de démo)
       php backend/outils/installer.php --vide     (base vide + un compte admin)
       php backend/outils/installer.php --verifier (vérifie seulement la connexion)
   ATTENTION : l'installation EFFACE toutes les données existantes.
   ===================================================================== */
declare(strict_types=1);

// Ce script ne s'exécute QUE dans un terminal, jamais depuis un navigateur
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../config.php';
date_default_timezone_set(config('FUSEAU_HORAIRE') ?: 'Africa/Abidjan');

$options = array_slice($argv, 1);
$verifierSeulement = in_array('--verifier', $options, true);
$baseVide = in_array('--vide', $options, true);

/** Affiche une ligne dans le terminal. */
function dire(string $texte): void
{
    echo $texte . PHP_EOL;
}

// 1. Connexion au serveur MySQL (sans choisir de base, elle n'existe peut-être pas encore)
$nomBase = config('DB_NOM');
if (!preg_match('/^[A-Za-z0-9_]+$/', $nomBase)) {
    dire('ERREUR : le nom de base « ' . $nomBase . ' » contient des caractères interdits.');
    exit(1);
}
try {
    $pdo = new PDO(
        'mysql:host=' . config('DB_HOTE') . ';port=' . config('DB_PORT') . ';charset=utf8mb4',
        config('DB_UTILISATEUR'),
        config('DB_MOT_DE_PASSE'),
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );
} catch (PDOException $e) {
    dire('ERREUR : impossible de joindre MySQL sur ' . config('DB_HOTE') . ':' . config('DB_PORT') . '.');
    dire('  -> Lancez WampServer et attendez que son icône soit VERTE, puis recommencez.');
    dire('  (détail : ' . $e->getMessage() . ')');
    exit(2);
}
$pdo->exec("SET time_zone = '+00:00'");

// Mode vérification : la base existe-t-elle et contient-elle les tables ?
if ($verifierSeulement) {
    $existe = (bool) $pdo->query("SELECT COUNT(*) FROM information_schema.SCHEMATA WHERE SCHEMA_NAME = " . $pdo->quote($nomBase))->fetchColumn();
    $tables = $existe ? (int) $pdo->query("SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = " . $pdo->quote($nomBase))->fetchColumn() : 0;
    if (!$existe || $tables < 20) {
        dire('La base « ' . $nomBase . ' » n’est pas installée. Double-cliquez sur installer-base.bat.');
        exit(3);
    }
    dire('MySQL est lancé et la base « ' . $nomBase . ' » est prête (' . $tables . ' tables).');
    exit(0);
}

// 2. Création de la base (si elle n'existe pas) avec le bon jeu de caractères
$pdo->exec('CREATE DATABASE IF NOT EXISTS `' . $nomBase . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
$pdo->exec('USE `' . $nomBase . '`');
dire('Base « ' . $nomBase . ' » prête.');

/**
 * Exécute un fichier .sql instruction par instruction.
 * Une instruction se termine par un « ; » en fin de ligne.
 */
function executer_fichier_sql(PDO $pdo, string $fichier): int
{
    $sql = (string) file_get_contents($fichier);
    $sql = preg_replace('/^\s*--.*$/m', '', $sql);                 // lignes de commentaire
    $instructions = preg_split('/;\s*$/m', $sql);
    $n = 0;
    foreach ($instructions as $instruction) {
        if (trim($instruction) === '') {
            continue;
        }
        $pdo->exec($instruction);
        $n++;
    }
    return $n;
}

$dossierSql = __DIR__ . '/../database';
try {
    $n = executer_fichier_sql($pdo, $dossierSql . '/01_structure.sql');
    dire('Tables créées (' . $n . ' instructions).');

    if ($baseVide) {
        // Base vide : seulement les paramètres et un administrateur à personnaliser ensuite
        $pdo->exec("INSERT INTO parametres (id, nom, devise, mission) VALUES (1, 'Mon association', 'FCFA', '')");
        $mdp = 'Admin' . random_int(100000, 999999);
        $stmt = $pdo->prepare("INSERT INTO utilisateurs (nom, prenoms, email, telephone, mot_de_passe, role, statut, date_adhesion, preferences)
                               VALUES ('Administrateur', '', 'admin@association.ci', '', ?, 'admin', 'actif', CURDATE(), '{\"rappels_email\": true, \"rappels_sms\": false}')");
        $stmt->execute([password_hash($mdp, PASSWORD_DEFAULT)]);
        $id = (int) $pdo->lastInsertId();
        foreach (['membres', 'finances', 'activites', 'reunions', 'communication', 'administration'] as $p) {
            $pdo->prepare('INSERT INTO utilisateur_permissions (utilisateur_id, permission) VALUES (?, ?)')->execute([$id, $p]);
        }
        dire('Base vide créée. Compte administrateur : admin@association.ci / ' . $mdp);
        dire('  -> Notez ce mot de passe et changez-le dès la première connexion (Mon profil).');
    } else {
        $n = executer_fichier_sql($pdo, $dossierSql . '/02_donnees_demo.sql');
        dire('Données de démonstration importées (' . $n . ' instructions).');
        dire('Comptes : esther@club.ci / passe1234 (présidente), mariam@club.ci / mariam123 (trésorière),');
        dire('          membre@club.ci / membre123 (membre), admin@club.ci / admin123 (administrateur).');
    }
} catch (PDOException $e) {
    dire('ERREUR pendant l’import : ' . $e->getMessage());
    exit(4);
}

// 3. Ménage : les sauvegardes de l'ancienne base ne correspondent plus à rien
foreach (glob(__DIR__ . '/../stockage/sauvegardes/*.json') ?: [] as $vieux) {
    @unlink($vieux);
}
dire('Installation terminée.');
