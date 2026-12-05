<?php
/* =====================================================================
   Le Grin · routes/auth.php
   Routes : connexion, déconnexion, profil connecté, demande d'adhésion,
   mot de passe oublié et réinitialisation.
   ===================================================================== */
declare(strict_types=1);

/**
 * Empreinte bcrypt d'un mot de passe aléatoire que personne ne connaît.
 * Quand l'e-mail n'existe pas, on vérifie quand même le mot de passe
 * contre cette empreinte : la réponse prend le même temps, donc un
 * pirate ne peut pas deviner quels e-mails ont un compte.
 */
const EMPREINTE_FACTICE = '$2y$10$YFSpPj0oid9o6du/wEb4K.RxvqkboyNRG823lZPDPoqBrr5oTyL2q';

/* POST /auth/connexion  { email, mot_de_passe } -> { jeton, utilisateur } */
route('POST', '/auth/connexion', function (array $req) {
    $d = $req['donnees'];
    $email = mb_strtolower(texte($d['email'] ?? '', 190));
    $mdp = is_string($d['mot_de_passe'] ?? null) ? $d['mot_de_passe'] : '';
    valider([
        'email'        => $email === '' ? 'Saisissez votre e-mail.' : '',
        'mot_de_passe' => $mdp === '' ? 'Saisissez votre mot de passe.' : '',
    ]);

    // 1. Compte verrouillé après 5 échecs ? (règle 7 du contrat)
    $t = ligne('SELECT nb, bloque_jusqua FROM tentatives_connexion WHERE email = ?', [$email]);
    if ($t && $t['bloque_jusqua'] && strtotime($t['bloque_jusqua']) > time()) {
        $minutes = (int) ceil((strtotime($t['bloque_jusqua']) - time()) / 60);
        erreur(429, 'Trop de tentatives. Réessayez dans ' . $minutes . ' min ou utilisez « Mot de passe oublié ».');
    }

    // 2. Vérification du mot de passe (même durée que le compte existe ou non)
    $x = ligne('SELECT id, mot_de_passe, statut FROM utilisateurs WHERE email = ?', [$email]);
    $bon = password_verify($mdp, $x['mot_de_passe'] ?? EMPREINTE_FACTICE) && $x !== null;
    if (!$bon) {
        $nb = (int) ($t['nb'] ?? 0) + 1;
        $bloque = null;
        if ($nb >= 5) {                                              // 5e échec : verrou de 15 minutes
            $bloque = date('Y-m-d H:i:s', time() + 15 * 60);
            $nb = 0;
        }
        sql('INSERT INTO tentatives_connexion (email, nb, bloque_jusqua) VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE nb = ?, bloque_jusqua = ?', [$email, $nb, $bloque, $nb, $bloque]);
        erreur(401, 'E-mail ou mot de passe incorrect.');             // même message que le compte existe ou non
    }
    sql('DELETE FROM tentatives_connexion WHERE email = ?', [$email]);

    // 3. Le compte doit être actif
    if ($x['statut'] === 'attente') {
        erreur(403, 'Votre demande d’adhésion est en cours d’examen. Vous recevrez un message dès sa validation.');
    }
    if ($x['statut'] === 'suspendu') {
        erreur(403, 'Votre compte est suspendu. Contactez le bureau de l’association.');
    }
    if ($x['statut'] === 'radie') {
        erreur(403, 'Ce compte n’est plus actif. Contactez le bureau de l’association.');
    }

    // 4. Si PHP propose un hachage plus solide qu'à l'époque, on met à jour l'empreinte
    if (password_needs_rehash($x['mot_de_passe'], PASSWORD_DEFAULT)) {
        sql('UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?', [hacher_mot_de_passe($mdp), $x['id']]);
    }

    // 5. Session ouverte : le jeton est renvoyé une seule fois au frontend
    $jeton = ouvrir_session((int) $x['id']);
    $req['utilisateur'] = charger_utilisateur((int) $x['id']);
    journaliser($req, 'Connexion');
    return ['jeton' => $jeton, 'utilisateur' => rep_utilisateur($req['utilisateur'])];
});

/* POST /auth/deconnexion -> { ok: true } (la session est supprimée de la base) */
route('POST', '/auth/deconnexion', function (array $req) {
    if ($req['jeton']) {
        sql('DELETE FROM sessions WHERE jeton_hash = ?', [hash('sha256', $req['jeton'])]);
    }
    return ['ok' => true];
});

/* GET /auth/moi -> utilisateur connecté (sert à vérifier la session à chaque page) */
route('GET', '/auth/moi', function (array $req) {
    return rep_utilisateur(connecte($req));
});

/* POST /auth/adhesion -> le compte est créé « en attente », le bureau le valide */
route('POST', '/auth/adhesion', function (array $req) {
    $d = $req['donnees'];
    $email = mb_strtolower(texte($d['email'] ?? '', 190));
    valider([
        'nom'          => texte($d['nom'] ?? '') === '' ? 'Le nom est obligatoire.' : '',
        'prenoms'      => texte($d['prenoms'] ?? '') === '' ? 'Les prénoms sont obligatoires.' : '',
        'email'        => !email_valide($email) ? 'Adresse e-mail invalide.' : (email_deja_pris($email) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
        'telephone'    => !telephone_valide($d['telephone'] ?? '') ? 'Numéro de téléphone invalide.' : '',
        'mot_de_passe' => erreur_mot_de_passe($d['mot_de_passe'] ?? ''),
    ]);
    $x = [
        'nom'          => texte($d['nom'], 100),
        'prenoms'      => texte($d['prenoms'], 150),
        'email'        => $email,
        'telephone'    => texte($d['telephone'], 30),
        'mot_de_passe' => hacher_mot_de_passe($d['mot_de_passe']),  // jamais en clair dans la base
        'role'         => 'membre',
        'poste'        => 'Membre',
        'statut'       => 'attente',
        'date_demande' => aujourdhui(),
        'motivation'   => texte($d['motivation'] ?? '', 2000),
        'preferences'  => json_encode(PREFERENCES_DEFAUT),
    ];
    inserer('utilisateurs', $x);
    notifier(['type' => 'bureau'], 'Nouvelle demande d’adhésion', nom_complet($x) . ' souhaite rejoindre l’association.', '#/membres?onglet=demandes');
    journaliser(['utilisateur' => null], 'Demande d’adhésion : ' . nom_complet($x));
    return ['message' => 'Demande envoyée. Le bureau l’examinera sous 48 heures.'];
});

/* POST /auth/mot-de-passe-oublie { email } -> toujours la même réponse (règle 8) */
route('POST', '/auth/mot-de-passe-oublie', function (array $req) {
    $email = mb_strtolower(texte($req['donnees']['email'] ?? '', 190));
    valider(['email' => !email_valide($email) ? 'Adresse e-mail invalide.' : '']);
    $reponse = ['message' => 'Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé. Sans nouvelles, demandez au bureau un nouveau mot de passe provisoire.'];
    $x = ligne('SELECT id, nom, prenoms, email FROM utilisateurs WHERE email = ?', [$email]);
    if ($x) {
        $jeton = aleatoire(32);
        sql('DELETE FROM reinitialisations WHERE utilisateur_id = ? OR expire_le < ?', [$x['id'], maintenant()]);
        inserer('reinitialisations', [
            'jeton_hash'     => hash('sha256', $jeton),
            'utilisateur_id' => $x['id'],
            'expire_le'      => date('Y-m-d H:i:s', time() + 3600),  // valable 1 heure
        ]);
        $lien = 'index.html#/reinitialiser?jeton=' . $jeton;
        envoyer_courriel($x['email'], 'Réinitialisation de votre mot de passe',
            'Bonjour ' . nom_complet($x) . ",\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n"
            . url_site() . $lien . "\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message.");
        if (mode_demo()) {
            $reponse['lien_demo'] = $lien;                            // BASE DE DÉMO SEULEMENT : le lien s'affiche à l'écran
        }
    }
    return $reponse;
});

/* POST /auth/reinitialiser { jeton, mot_de_passe } */
route('POST', '/auth/reinitialiser', function (array $req) {
    $d = $req['donnees'];
    $jeton = is_string($d['jeton'] ?? null) ? $d['jeton'] : '';
    $r = $jeton !== '' ? ligne('SELECT utilisateur_id FROM reinitialisations WHERE jeton_hash = ? AND expire_le > ?', [hash('sha256', $jeton), maintenant()]) : null;
    if (!$r) {
        erreur(400, 'Ce lien n’est plus valide. Refaites une demande.');
    }
    valider(['mot_de_passe' => erreur_mot_de_passe($d['mot_de_passe'] ?? '')]);
    $x = trouver_utilisateur($r['utilisateur_id'], 'Compte');
    sql('UPDATE utilisateurs SET mot_de_passe = ?, mot_de_passe_provisoire = 0 WHERE id = ?', [hacher_mot_de_passe($d['mot_de_passe']), $x['id']]);
    sql('DELETE FROM reinitialisations WHERE utilisateur_id = ?', [$x['id']]);   // le lien ne sert qu'une fois
    sql('DELETE FROM tentatives_connexion WHERE email = ?', [$x['email']]);      // le verrou est levé
    fermer_sessions((int) $x['id']);                                             // déconnecte les autres appareils
    journaliser(['utilisateur' => $x], 'Mot de passe réinitialisé');
    return ['message' => 'Mot de passe modifié. Vous pouvez vous connecter.'];
});
