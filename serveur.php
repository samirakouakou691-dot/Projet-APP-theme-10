<?php

$chemin = rawurldecode(parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/');

// 1. L'API
if (preg_match('#^/api(/|$)#', $chemin)) {
    require __DIR__ . '/api/index.php';
    return true;
}

// 2. Ce qui ne doit jamais être servi : code, base, sauvegardes, tests, fichiers sensibles
$interdit = preg_match('#(^|/)(backend|tests|docs|node_modules|\.git)(/|$)#i', $chemin)
         || preg_match('#\.(php\d?|phtml|phar|sql|env|log|bat|md|example|htaccess|lock)$#i', $chemin)
         || str_contains($chemin, '..');
if ($interdit) {
    http_response_code(404);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Page introuvable.';
    return true;
}

// 3. Fichier existant : servi tel quel par PHP (avec le bon type : HTML, CSS, JS, police, image)
return false;
