<?php
/* =====================================================================
   Le Grin · routes/profil.php
   Routes communes à tous les comptes connectés : compteurs des pastilles
   du menu, modification du profil, du mot de passe et de la photo.
   ===================================================================== */
declare(strict_types=1);

/* GET /compteurs -> nombres affichés dans les pastilles (0 si pas le droit) */
route('GET', '/compteurs', function (array $req) {
    $x = connecte($req);
    $c = ['notifications' => 0, 'adhesions' => 0, 'messages' => 0, 'impayes' => 0, 'a_traiter' => 0];
    if ($x['role'] === 'membre') {
        [$condition, $params] = condition_notifications($x);
        $params[] = (int) $x['id'];
        $c['notifications'] = (int) valeur("SELECT COUNT(*) FROM notifications n WHERE $condition
                                              AND NOT EXISTS (SELECT 1 FROM notifications_lues l WHERE l.notification_id = n.id AND l.utilisateur_id = ?)", $params);
    }
    if (a_perm($x, 'membres')) {
        $c['adhesions'] = (int) valeur("SELECT COUNT(*) FROM utilisateurs WHERE statut = 'attente'");
    }
    if (a_perm($x, 'communication')) {
        $c['messages'] = (int) valeur("SELECT COUNT(*) FROM messages WHERE reponse IS NULL OR reponse = ''");
    }
    if (a_perm($x, 'finances')) {
        $c['impayes'] = count(array_filter(fin_impayes(fin_charger()), fn($i) => $i['en_retard']));
    }
    $c['a_traiter'] = $c['adhesions'] + $c['messages'];
    return $c;
});

/* PUT /profil { nom, prenoms, email, telephone, preferences } */
route('PUT', '/profil', function (array $req) {
    $x = connecte($req);
    $d = $req['donnees'];
    $email = mb_strtolower(texte($d['email'] ?? '', 190));
    $tel = texte($d['telephone'] ?? '', 30);
    valider([
        'nom'       => texte($d['nom'] ?? '') === '' ? 'Le nom est obligatoire.' : '',
        'prenoms'   => $x['role'] === 'membre' && texte($d['prenoms'] ?? '') === '' ? 'Les prénoms sont obligatoires.' : '',
        'email'     => !email_valide($email) ? 'Adresse e-mail invalide.' : (email_deja_pris($email, (int) $x['id']) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
        'telephone' => $tel !== '' && !telephone_valide($tel) ? 'Numéro de téléphone invalide.' : '',
    ]);
    $champs = ['nom' => texte($d['nom'], 100), 'prenoms' => texte($d['prenoms'] ?? '', 150), 'email' => $email, 'telephone' => $tel];
    if (isset($d['preferences']) && is_array($d['preferences'])) {
        $champs['preferences'] = json_encode([
            'rappels_email' => booleen($d['preferences']['rappels_email'] ?? false),
            'rappels_sms'   => booleen($d['preferences']['rappels_sms'] ?? false),
        ]);
    }
    modifier('utilisateurs', (int) $x['id'], $champs);
    journaliser($req, 'Profil modifié');
    return rep_utilisateur(charger_utilisateur((int) $x['id']));
});

/* PUT /profil/mot-de-passe { ancien, nouveau } */
route('PUT', '/profil/mot-de-passe', function (array $req) {
    $x = connecte($req);
    $d = $req['donnees'];
    $ancien = is_string($d['ancien'] ?? null) ? $d['ancien'] : '';
    $nouveau = is_string($d['nouveau'] ?? null) ? $d['nouveau'] : '';
    $erreurNouveau = erreur_mot_de_passe($nouveau);
    valider([
        'ancien'  => !password_verify($ancien, $x['mot_de_passe']) ? 'Mot de passe actuel incorrect.' : '',
        'nouveau' => $erreurNouveau !== '' ? $erreurNouveau : ($nouveau === $ancien ? 'Choisissez un mot de passe différent de l’actuel.' : ''),
    ]);
    sql('UPDATE utilisateurs SET mot_de_passe = ?, mot_de_passe_provisoire = 0 WHERE id = ?', [hacher_mot_de_passe($nouveau), $x['id']]);
    fermer_sessions((int) $x['id'], $req['jeton']);                  // les AUTRES appareils sont déconnectés
    journaliser($req, 'Mot de passe modifié');
    return ['message' => 'Mot de passe modifié.'];
});

/* POST /profil/photo (multipart, champ « photo », déjà réduite à 400 px par le frontend) */
route('POST', '/profil/photo', function (array $req) {
    $x = connecte($req);
    $f = fichier_recu($req, 'photo');
    if (!$f) {
        erreur(422, 'Choisissez une image (JPG ou PNG).', ['photo' => 'Format non accepté.']);
    }
    $url = enregistrer_image($f, 'photo', 'photos', 2 * 1048576, 800);
    supprimer_fichier($x['photo']);                                  // l'ancienne photo ne sert plus
    sql('UPDATE utilisateurs SET photo = ? WHERE id = ?', [$url, $x['id']]);
    return rep_utilisateur(charger_utilisateur((int) $x['id']));
});

/* DELETE /profil/photo */
route('DELETE', '/profil/photo', function (array $req) {
    $x = connecte($req);
    supprimer_fichier($x['photo']);
    sql('UPDATE utilisateurs SET photo = NULL WHERE id = ?', [$x['id']]);
    return rep_utilisateur(charger_utilisateur((int) $x['id']));
});
