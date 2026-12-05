<?php
/* =====================================================================
   Le Grin · backend/noyau/http.php
   Rôle : tout ce qui touche au protocole HTTP.
   - lire la requête du frontend (méthode, chemin, données, fichiers, jeton) ;
   - trouver la route qui correspond (le « routeur ») ;
   - renvoyer la réponse en JSON, ou une erreur avec le bon code.
   ---------------------------------------------------------------------
   Même fonctionnement que le faux serveur du frontend
   (assets/js/api/mock-server.js) : route(méthode, chemin, fonction).
   ===================================================================== */
declare(strict_types=1);

/**
 * Erreur « prévue » renvoyée au frontend : code HTTP + message en français
 * + éventuellement un message par champ du formulaire (code 422).
 */
final class ErreurApi extends Exception
{
    public function __construct(public int $statut, string $message, public array $erreurs = [])
    {
        parent::__construct($message);
    }
}

/**
 * Arrête la route et renvoie une erreur. Exemple : erreur(404, 'Membre introuvable.')
 * Codes utilisés : 400, 401 (non connecté), 403 (pas le droit), 404, 409 (impossible), 422 (champs), 429.
 */
function erreur(int $statut, string $message, array $erreurs = []): never
{
    throw new ErreurApi($statut, $message, $erreurs);
}

/* ---------------------------------------------------------------------
   ROUTEUR
   --------------------------------------------------------------------- */

/** Liste de toutes les routes déclarées dans backend/routes/*.php */
function &routes(): array
{
    static $routes = [];
    return $routes;
}

/**
 * Déclare une route. Exemple :
 *   route('GET', '/membres/:id', function (array $req) { ... });
 * « :id » devient $req['params']['id'].
 */
function route(string $methode, string $motif, callable $action): void
{
    preg_match_all('/:(\w+)/', $motif, $noms);                         // noms des paramètres (:id, :numero...)
    $regex = '#^' . preg_replace('/:(\w+)/', '([^/]+)', $motif) . '$#'; // /membres/:id -> #^/membres/([^/]+)$#
    $routes = &routes();
    $routes[] = ['methode' => $methode, 'regex' => $regex, 'noms' => $noms[1], 'action' => $action];
}

/**
 * Point d'entrée : lit la requête, appelle la bonne route, envoie la réponse.
 * Appelé par api/index.php.
 */
function traiter_requete(): void
{
    try {
        appliquer_cors();
        $methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        if ($methode === 'OPTIONS') {                                     // question préalable du navigateur (CORS)
            http_response_code(204);
            return;
        }
        $chemin = chemin_api();
        foreach (routes() as $r) {
            if ($r['methode'] !== $methode || !preg_match($r['regex'], $chemin, $m)) {
                continue;
            }
            // Paramètres de l'adresse : /membres/12 -> ['id' => '12']
            $params = [];
            foreach ($r['noms'] as $i => $nom) {
                $params[$nom] = rawurldecode($m[$i + 1]);
            }
            // La « requête » passée à la route, comme dans le faux serveur
            $req = [
                'methode'     => $methode,
                'params'      => $params,
                'donnees'     => lire_donnees($methode),
                'fichiers'    => $_FILES,
                'jeton'       => jeton_envoye(),
                'utilisateur' => null,
            ];
            $req['utilisateur'] = utilisateur_de_la_session($req['jeton']); // null si pas connecté
            $resultat = ($r['action'])($req);                          // la route fait son travail...
            repondre(200, $resultat);                                    // ...et on renvoie son résultat
            return;
        }
        erreur(404, 'Route inconnue : ' . $methode . ' ' . $chemin);
    } catch (ErreurApi $e) {
        $corps = ['message' => $e->getMessage()];
        if ($e->erreurs) {
            $corps['erreurs'] = $e->erreurs;
        }
        repondre($e->statut, $corps);
    } catch (PDOException $e) {
        // Erreur MySQL : doublon ou lien entre tables (code 23000) -> 409, sinon 500
        journal_erreur($e);
        if ($e->getCode() === '23000') {
            repondre(409, ['message' => 'Action impossible : une donnée liée ou en double l’empêche.']);
        } else {
            repondre(500, ['message' => 'Erreur de la base de données.' . (config_vrai('MODE_DEBUG') ? ' ' . $e->getMessage() : '')]);
        }
    } catch (Throwable $e) {
        // Bug imprévu : on le note dans backend/stockage/erreurs.log sans montrer le détail au visiteur
        journal_erreur($e);
        repondre(500, ['message' => 'Erreur interne du serveur.' . (config_vrai('MODE_DEBUG') ? ' ' . $e->getMessage() : '')]);
    }
}

/**
 * Partie utile de l'adresse : « /legrin/api/membres/3?x=1 » -> « /membres/3 ».
 * Marche que le site soit à la racine ou dans un sous-dossier.
 */
function chemin_api(): string
{
    $chemin = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $pos = strpos($chemin, '/api/');
    if ($pos !== false) {
        $chemin = substr($chemin, $pos + 4);
    } elseif (str_ends_with($chemin, '/api')) {
        $chemin = '/';
    }
    return '/' . trim($chemin, '/');
}

/**
 * Données envoyées par le frontend :
 * - GET : paramètres de l'adresse (?statut=actif) ;
 * - JSON : corps de la requête décodé ;
 * - envoi de fichier (multipart) : champs du formulaire ($_POST).
 */
function lire_donnees(string $methode): array
{
    if ($methode === 'GET') {
        return $_GET;
    }
    $type = $_SERVER['CONTENT_TYPE'] ?? '';
    if (str_contains($type, 'multipart/form-data')) {
        // Fichier plus gros que la limite de PHP : $_POST et $_FILES arrivent vides
        $taille = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
        if ($taille > 0 && !$_POST && !$_FILES) {
            erreur(413, 'Fichier trop lourd pour le serveur.');
        }
        return $_POST;
    }
    $brut = file_get_contents('php://input');
    if ($brut === '' || $brut === false) {
        return [];
    }
    $donnees = json_decode($brut, true);
    if (!is_array($donnees)) {
        erreur(400, 'Données mal formées (JSON attendu).');
    }
    return $donnees;
}

/**
 * Jeton envoyé dans l'en-tête « Authorization: Bearer <jeton> ».
 * Selon le serveur (Apache, PHP intégré), l'en-tête n'arrive pas au même endroit.
 */
function jeton_envoye(): ?string
{
    $entete = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if ($entete === '' && function_exists('getallheaders')) {
        foreach (getallheaders() as $nom => $v) {
            if (strtolower($nom) === 'authorization') {
                $entete = $v;
            }
        }
    }
    if (preg_match('/^Bearer\s+([A-Za-z0-9]{20,128})$/', trim($entete), $m)) {
        return $m[1];
    }
    return null;
}

/**
 * Envoie la réponse JSON au frontend.
 */
function repondre(int $statut, $donnees): void
{
    http_response_code($statut);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');                               // jamais de données privées en cache
    header('X-Content-Type-Options: nosniff');
    echo json_encode($donnees, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
}

/**
 * CORS : autorise un frontend placé sur une AUTRE adresse à appeler l'API.
 * Inutile quand le site et l'API sont servis ensemble (cas normal).
 */
function appliquer_cors(): void
{
    $origine = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origine === '') {
        return;
    }
    $autorisees = array_filter(array_map('trim', explode(',', config('ORIGINES_AUTORISEES'))));
    if (in_array($origine, $autorisees, true)) {
        header('Access-Control-Allow-Origin: ' . $origine);
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Authorization, Content-Type, Accept');
        header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
        header('Access-Control-Max-Age: 600');
    }
}

/**
 * Note une erreur imprévue dans backend/stockage/erreurs.log (date + détail).
 */
function journal_erreur($erreur): void
{
    $texte = $erreur instanceof Throwable
        ? get_class($erreur) . ' : ' . $erreur->getMessage() . ' (' . $erreur->getFile() . ':' . $erreur->getLine() . ')'
        : (string) $erreur;
    $dossier = __DIR__ . '/../stockage';
    if (!is_dir($dossier)) {
        @mkdir($dossier, 0775, true);
    }
    @file_put_contents($dossier . '/erreurs.log', '[' . date('Y-m-d H:i:s') . '] ' . $texte . PHP_EOL, FILE_APPEND);
}
