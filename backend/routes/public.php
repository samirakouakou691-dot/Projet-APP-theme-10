<?php
/* =====================================================================
   Le Grin · routes/public.php
   Routes du site public (aucune connexion nécessaire) : paramètres,
   page d'accueil, activités et annonces publiques, formulaire de
   contact, vérification d'une carte de membre (QR code).
   ===================================================================== */
declare(strict_types=1);

/** Annonce au format du frontend. */
function rep_annonce(array $a): array
{
    return [
        'id'       => (int) $a['id'],
        'titre'    => $a['titre'],
        'texte'    => $a['texte'],
        'date'     => $a['date'],
        'publique' => (bool) $a['publique'],
        'auteur'   => $a['auteur'],
    ];
}

/* GET /public/parametres -> nom, logo, coordonnées de l'association */
route('GET', '/public/parametres', function () {
    return parametres();
});

/* GET /public/accueil -> tout ce qu'affiche la page d'accueil */
route('GET', '/public/accueil', function () {
    $p = parametres();
    $anneeCreation = $p['date_creation'] ? (int) substr($p['date_creation'], 0, 4) : (int) date('Y');

    // Membres du bureau : actifs avec un poste autre que « Membre », dans l'ordre des postes
    $bureau = lignes("SELECT id, nom, prenoms, poste, photo FROM utilisateurs
                       WHERE role = 'membre' AND statut = 'actif' AND poste IS NOT NULL AND poste <> 'Membre' ORDER BY id");
    usort($bureau, fn($a, $b) => ordre_poste($a['poste']) <=> ordre_poste($b['poste']));

    return [
        'parametres' => $p,
        'chiffres'   => [
            'membres'     => (int) valeur("SELECT COUNT(*) FROM utilisateurs WHERE role = 'membre' AND statut = 'actif'"),
            'activites'   => (int) valeur("SELECT COUNT(*) FROM activites WHERE statut <> 'annulee'"),
            'annees'      => max(1, (int) date('Y') - $anneeCreation),
            'commissions' => (int) valeur('SELECT COUNT(*) FROM groupes'),
        ],
        // 3 prochaines activités publiques non annulées
        'activites'  => rep_activites(lignes("SELECT * FROM activites WHERE publique = 1 AND statut <> 'annulee' AND date >= ? ORDER BY date, heure, id LIMIT 3", [aujourdhui()]), null),
        // 3 dernières annonces publiques
        'annonces'   => array_map('rep_annonce', lignes('SELECT * FROM annonces WHERE publique = 1 ORDER BY date DESC, id DESC LIMIT 3')),
        'bureau'     => array_map(fn($x) => ['id' => (int) $x['id'], 'nom' => $x['nom'], 'prenoms' => $x['prenoms'], 'poste' => $x['poste'], 'photo' => $x['photo']], $bureau),
    ];
});

/* GET /public/activites -> { a_venir, passees } (publiques et non annulées) */
route('GET', '/public/activites', function () {
    return [
        'a_venir' => rep_activites(lignes("SELECT * FROM activites WHERE publique = 1 AND statut <> 'annulee' AND date >= ? ORDER BY date, heure, id", [aujourdhui()]), null),
        'passees' => rep_activites(lignes("SELECT * FROM activites WHERE publique = 1 AND statut <> 'annulee' AND date < ? ORDER BY date DESC, id DESC LIMIT 6", [aujourdhui()]), null),
    ];
});

/* GET /public/annonces -> annonces publiques, les plus récentes d'abord */
route('GET', '/public/annonces', function () {
    return array_map('rep_annonce', lignes('SELECT * FROM annonces WHERE publique = 1 ORDER BY date DESC, id DESC'));
});

/* POST /public/contact { nom, email, telephone, sujet, message } */
route('POST', '/public/contact', function (array $req) {
    $d = $req['donnees'];
    valider([
        'nom'     => texte($d['nom'] ?? '') === '' ? 'Votre nom est obligatoire.' : '',
        'email'   => !email_valide($d['email'] ?? '') ? 'Adresse e-mail invalide.' : '',
        'sujet'   => texte($d['sujet'] ?? '') === '' ? 'Indiquez un sujet.' : '',
        'message' => mb_strlen(texte($d['message'] ?? '', 5000)) < 10 ? 'Votre message est trop court (10 caractères minimum).' : '',
    ]);
    // Anti-abus simple : 20 messages de contact par heure au maximum pour tout le site
    if ((int) valeur("SELECT COUNT(*) FROM messages WHERE source = 'contact' AND date > ?", [date('Y-m-d H:i:s', time() - 3600)]) >= 20) {
        erreur(429, 'Trop de messages envoyés. Réessayez dans une heure.');
    }
    inserer('messages', [
        'auteur_id' => null,
        'nom'       => texte($d['nom'], 255),
        'email'     => mb_strtolower(texte($d['email'], 190)),
        'telephone' => texte($d['telephone'] ?? '', 30),
        'sujet'     => texte($d['sujet'], 150),
        'texte'     => texte($d['message'], 5000),
        'date'      => maintenant(),
        'source'    => 'contact',
    ]);
    return ['message' => 'Message envoyé. Nous vous répondrons par e-mail.'];
});

/* GET /public/verifier/:numero -> validité d'une carte de membre (page ouverte par le QR code) */
route('GET', '/public/verifier/:numero', function (array $req) {
    $x = ligne('SELECT numero, nom, prenoms, statut, poste, date_adhesion, photo FROM utilisateurs WHERE numero = ?', [texte($req['params']['numero'], 12)]);
    if (!$x) {
        erreur(404, 'Aucune carte ne correspond à ce numéro.');
    }
    return [
        'valide'        => $x['statut'] === 'actif',
        'numero'        => $x['numero'],
        'nom'           => $x['nom'],
        'prenoms'       => $x['prenoms'],
        'statut'        => $x['statut'],
        'poste'         => $x['poste'],
        'date_adhesion' => $x['date_adhesion'],
        'photo'         => $x['photo'],
        'annee'         => parametres()['annee'],
    ];
});
