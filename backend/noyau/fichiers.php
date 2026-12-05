<?php
/* =====================================================================
   Le Grin · backend/noyau/fichiers.php
   Rôle : enregistrer les fichiers envoyés (photos de profil, logo,
   documents archivés) dans le dossier public uploads/.
   ---------------------------------------------------------------------
   SÉCURITÉ :
   - les images sont REDESSINÉES par PHP (bibliothèque GD) : un fichier
     piégé déguisé en image ne survit pas à cette copie ;
   - les documents n'acceptent qu'une liste fermée d'extensions
     (jamais de .php) ;
   - chaque fichier reçoit un nom aléatoire impossible à deviner.
   ===================================================================== */
declare(strict_types=1);

/** Dossier racine des fichiers envoyés, et début de leur adresse web. */
const DOSSIER_UPLOADS = __DIR__ . '/../../uploads';
const URL_UPLOADS = 'uploads';

/** Extensions de documents acceptées (liste fermée). */
const EXTENSIONS_DOCUMENTS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'txt', 'csv', 'jpg', 'jpeg', 'png'];

/**
 * Fichier envoyé dans le champ $champ, ou null si aucun fichier.
 * Traduit les codes d'erreur de PHP en messages compréhensibles.
 */
function fichier_recu(array $req, string $champ): ?array
{
    $f = $req['fichiers'][$champ] ?? null;
    if (!$f || !isset($f['error']) || is_array($f['error']) || $f['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }
    if (in_array($f['error'], [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true)) {
        erreur(422, 'Fichier trop lourd pour le serveur.', [$champ => 'Fichier trop lourd.']);
    }
    if ($f['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($f['tmp_name'])) {
        erreur(422, 'Le fichier n’a pas pu être reçu. Réessayez.', [$champ => 'Envoi incomplet.']);
    }
    return $f;
}

/**
 * Vérifie, redessine et enregistre une image. Renvoie son adresse,
 * par exemple « uploads/photos/3f9a...c2.jpg ».
 * $champ : nom du champ du formulaire (photo, logo) pour afficher l'erreur au bon endroit.
 * $coteMax : largeur ou hauteur maximale (l'image est réduite si besoin).
 */
function enregistrer_image(array $f, string $champ, string $sousDossier, int $octetsMax, int $coteMax): string
{
    if ($f['size'] > $octetsMax) {
        erreur(422, 'Image trop lourde (' . round($octetsMax / 1048576) . ' Mo maximum).', [$champ => round($octetsMax / 1048576) . ' Mo maximum.']);
    }
    // Vrai type du fichier, lu dans son contenu (pas dans son nom, qui peut mentir)
    $type = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    if (!in_array($type, ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], true)) {
        erreur(422, 'Choisissez une image (JPG ou PNG).', [$champ => 'Format non accepté.']);
    }
    $infos = @getimagesize($f['tmp_name']);
    if (!$infos || $infos[0] < 1 || $infos[0] > 5000 || $infos[1] > 5000) {
        erreur(422, 'Image illisible ou trop grande (5000 pixels maximum).', [$champ => 'Image illisible.']);
    }
    $image = @imagecreatefromstring((string) file_get_contents($f['tmp_name']));
    if (!$image) {
        erreur(422, 'Image illisible.', [$champ => 'Image illisible.']);
    }
    // Réduction si l'image dépasse la taille maximale (on garde les proportions)
    [$largeur, $hauteur] = [imagesx($image), imagesy($image)];
    if (max($largeur, $hauteur) > $coteMax) {
        $ratio = $coteMax / max($largeur, $hauteur);
        // Pas d'imagedestroy() : depuis PHP 8 l'image est libérée toute seule, et PHP 8.5 signale cette fonction comme dépassée
        $image = imagescale($image, max(1, (int) round($largeur * $ratio)), max(1, (int) round($hauteur * $ratio)));
    }
    // PNG, WebP et GIF peuvent avoir de la transparence (logos) : on les garde en PNG
    $transparent = $type !== 'image/jpeg';
    $nom = aleatoire(16) . ($transparent ? '.png' : '.jpg');
    $dossier = DOSSIER_UPLOADS . '/' . $sousDossier;
    if (!is_dir($dossier)) {
        mkdir($dossier, 0775, true);
    }
    if ($transparent) {
        imagealphablending($image, false);
        imagesavealpha($image, true);
        $ok = imagepng($image, $dossier . '/' . $nom, 6);
    } else {
        $ok = imagejpeg($image, $dossier . '/' . $nom, 85);
    }
    unset($image);                                                   // libère la mémoire de l'image
    if (!$ok) {
        erreur(500, 'Impossible d’enregistrer l’image sur le serveur.');
    }
    return URL_UPLOADS . '/' . $sousDossier . '/' . $nom;
}

/**
 * Vérifie et enregistre un document archivé (5 Mo maximum).
 * Renvoie ['fichier' => nom enregistré, 'type' => 'PDF', 'taille' => octets].
 */
function enregistrer_document(array $f): array
{
    if ($f['size'] > 5 * 1048576) {
        erreur(422, 'Certains champs sont à corriger.', ['fichier' => '5 Mo maximum.']);
    }
    $extension = strtolower(pathinfo((string) $f['name'], PATHINFO_EXTENSION));
    if (!in_array($extension, EXTENSIONS_DOCUMENTS, true)) {
        erreur(422, 'Certains champs sont à corriger.', ['fichier' => 'Type de fichier non accepté (PDF, Word, Excel, PowerPoint, texte ou image).']);
    }
    $nom = aleatoire(16) . '.' . $extension;
    $dossier = DOSSIER_UPLOADS . '/documents';
    if (!is_dir($dossier)) {
        mkdir($dossier, 0775, true);
    }
    if (!move_uploaded_file($f['tmp_name'], $dossier . '/' . $nom)) {
        erreur(500, 'Impossible d’enregistrer le fichier sur le serveur.');
    }
    return ['fichier' => $nom, 'type' => strtoupper($extension), 'taille' => (int) $f['size']];
}

/** Adresse web d'un document archivé (ou null s'il n'a pas de fichier). */
function url_document(?string $fichier): ?string
{
    return $fichier ? URL_UPLOADS . '/documents/' . $fichier : null;
}

/**
 * Supprime un fichier du dossier uploads/ à partir de son adresse.
 * Refuse tout chemin qui sortirait du dossier uploads/ (sécurité).
 */
function supprimer_fichier(?string $url): void
{
    if (!$url || !preg_match('#^' . URL_UPLOADS . '/(photos|logos|documents)/([a-f0-9]{32}\.[a-z0-9]{2,5})$#', $url, $m)) {
        return;                                                      // les fichiers de démonstration ne sont jamais supprimés
    }
    $chemin = DOSSIER_UPLOADS . '/' . $m[1] . '/' . $m[2];
    if (is_file($chemin)) {
        @unlink($chemin);
    }
}
