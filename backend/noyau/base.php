<?php
/* =====================================================================
   Le Grin · backend/noyau/base.php
   Rôle : connexion à MySQL avec PDO et petites fonctions pour lancer
   des requêtes SQL sans répéter le même code partout.
   ---------------------------------------------------------------------
   SÉCURITÉ : toutes les valeurs venant de l'utilisateur passent par des
   « requêtes préparées » (les ? dans le SQL). MySQL reçoit la requête
   et les valeurs SÉPARÉMENT : une injection SQL est donc impossible.
   ===================================================================== */
declare(strict_types=1);

/**
 * Connexion unique à la base (ouverte au premier appel, puis réutilisée).
 */
function bd(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $dsn = 'mysql:host=' . config('DB_HOTE') . ';port=' . config('DB_PORT')
             . ';dbname=' . config('DB_NOM') . ';charset=utf8mb4';
        try {
            $pdo = new PDO($dsn, config('DB_UTILISATEUR'), config('DB_MOT_DE_PASSE'), [
                PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION, // une erreur SQL lance une exception
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,       // lignes sous forme de tableaux ['nom' => ...]
                PDO::ATTR_EMULATE_PREPARES   => false,                  // vraies requêtes préparées côté MySQL
            ]);
        } catch (PDOException $e) {
            // Message clair pour l'utilisateur, détail dans le journal d'erreurs
            journal_erreur('Connexion MySQL impossible : ' . $e->getMessage());
            erreur(503, 'La base de données est injoignable. Vérifiez que WampServer est lancé (icône verte).');
        }
        // Même fuseau horaire pour MySQL et PHP (Abidjan = UTC+0)
        $pdo->exec("SET time_zone = '+00:00'");
    }
    return $pdo;
}

/**
 * Prépare et exécute une requête. Exemple : sql('SELECT * FROM groupes WHERE id = ?', [3])
 */
function sql(string $requete, array $parametres = []): PDOStatement
{
    $stmt = bd()->prepare($requete);
    $stmt->execute(array_values($parametres));
    return $stmt;
}

/** Première ligne du résultat (ou null s'il n'y en a pas). */
function ligne(string $requete, array $parametres = []): ?array
{
    $l = sql($requete, $parametres)->fetch();
    return $l === false ? null : normaliser_ligne($l);
}

/** Toutes les lignes du résultat. */
function lignes(string $requete, array $parametres = []): array
{
    return array_map('normaliser_ligne', sql($requete, $parametres)->fetchAll());
}

/** Une seule valeur (ex. un COUNT). */
function valeur(string $requete, array $parametres = [])
{
    $v = sql($requete, $parametres)->fetchColumn();
    return $v === false ? null : $v;
}

/** Une colonne entière sous forme de liste (ex. tous les id). */
function colonne(string $requete, array $parametres = []): array
{
    return sql($requete, $parametres)->fetchAll(PDO::FETCH_COLUMN);
}

/**
 * Ajoute une ligne et renvoie son id.
 * Exemple : inserer('groupes', ['nom' => 'Sport', 'description' => '...'])
 * Les noms de table et de colonnes viennent TOUJOURS du code, jamais de l'utilisateur.
 */
function inserer(string $table, array $donnees): int
{
    $colonnes = array_keys($donnees);
    $requete = 'INSERT INTO `' . $table . '` (`' . implode('`, `', $colonnes) . '`) VALUES ('
             . implode(', ', array_fill(0, count($colonnes), '?')) . ')';
    sql($requete, array_values($donnees));
    return (int) bd()->lastInsertId();
}

/**
 * Modifie la ligne $id d'une table. Exemple : modifier('groupes', 3, ['nom' => 'Sport'])
 */
function modifier(string $table, int $id, array $donnees): void
{
    if (!$donnees) {
        return;
    }
    $affectations = implode(', ', array_map(fn($c) => '`' . $c . '` = ?', array_keys($donnees)));
    $parametres = array_values($donnees);
    $parametres[] = $id;
    sql('UPDATE `' . $table . '` SET ' . $affectations . ' WHERE id = ?', $parametres);
}

/**
 * Exécute plusieurs requêtes « tout ou rien » : si une erreur arrive au
 * milieu, MySQL annule tout ce qui a été fait (pas de données à moitié écrites).
 */
function transaction(callable $travail)
{
    $pdo = bd();
    $pdo->beginTransaction();
    try {
        $resultat = $travail();
        $pdo->commit();
        return $resultat;
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }
}

/**
 * Fabrique « ?, ?, ? » pour une clause IN (...) avec autant de ? que de valeurs.
 */
function marques(array $valeurs): string
{
    return implode(', ', array_fill(0, max(1, count($valeurs)), '?'));
}

/**
 * MySQL renvoie les dates-heures sous la forme « 2026-12-15 14:30:00 ».
 * Le frontend attend « 2026-12-15T14:30:00 » (format ISO, voir docs/API.md).
 * Cette fonction convertit automatiquement chaque valeur de ce type.
 */
function normaliser_ligne(array $ligne): array
{
    foreach ($ligne as $cle => $v) {
        if (is_string($v) && strlen($v) === 19 && preg_match('/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/', $v)) {
            $ligne[$cle] = str_replace(' ', 'T', $v);
        }
    }
    return $ligne;
}
