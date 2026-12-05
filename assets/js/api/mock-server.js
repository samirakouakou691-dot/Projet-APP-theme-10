/* =====================================================================
   Le Grin · mock-server.js
   Rôle : FAUX SERVEUR utilisé en mode 'mock' (config.js). Il reçoit les
   mêmes requêtes que le vrai backend (méthode + chemin + données) et
   renvoie les mêmes réponses. Les données sont gardées dans le
   navigateur (localStorage, clé 'legrin_demo').
   ---------------------------------------------------------------------
   POUR L'ÉQUIPE BACKEND : ce fichier est une RÉFÉRENCE exécutable.
   Chaque route() montre les contrôles à faire (connexion, droits,
   validation) et les calculs attendus (reste à payer, impayés, bilan).
   ATTENTION : ici les mots de passe sont en clair car c'est une démo
   locale. Le vrai backend doit les hacher (bcrypt / password_hash).
   ===================================================================== */
window.LG = window.LG || {};

LG.mockServeur = (function () {
  'use strict';
  var u = LG.u, C = LG.constantes;
  var CLE = 'legrin_demo';
  var db = null;
  var routes = [];

  /* =================================================================
     STOCKAGE
     ================================================================= */
  function charger() {
    if (db) return db;
    try { db = JSON.parse(localStorage.getItem(CLE)); } catch (e) { db = null; }
    if (!db || db.version !== LG.mockDonnees.VERSION) { db = LG.mockDonnees.creer(); sauver(); }
    return db;
  }
  function sauver() {
    try { localStorage.setItem(CLE, JSON.stringify(db)); }
    catch (e) { throw new LG.ErreurApi('Mémoire du navigateur pleine : supprimez des documents ou réinitialisez la démo.', 507); }
  }

  /* =================================================================
     OUTILS
     ================================================================= */
  function erreur(statut, message, erreurs) { throw new LG.ErreurApi(message, statut, erreurs); }
  function nid(liste) { return liste.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; }
  function trouver(liste, id, libelle) {
    var x = liste.filter(function (e) { return String(e.id) === String(id); })[0];
    if (!x) erreur(404, (libelle || 'Élément') + ' introuvable.');
    return x;
  }
  function nom(p) { return u.nomComplet(p); }
  function jeton() { return 'demo-' + Math.random().toString(36).slice(2) + Date.now().toString(36); }
  function texte(v) { return String(v == null ? '' : v).trim(); }
  function journaliser(req, action) {
    db.journal.unshift({ id: nid(db.journal), date: u.maintenant(), auteur: req.utilisateur ? nom(req.utilisateur) : 'Visiteur', action: action });
    if (db.journal.length > 300) db.journal.length = 300;
  }

  // Validation : regroupe les erreurs par champ puis lève une erreur 422
  function valider(regles) {
    var erreurs = {};
    Object.keys(regles).forEach(function (champ) { if (regles[champ]) erreurs[champ] = regles[champ]; });
    if (Object.keys(erreurs).length) erreur(422, 'Certains champs sont à corriger.', erreurs);
  }

  /* ---------- Contrôle d'accès ---------- */
  function connecte(req) { if (!req.utilisateur) erreur(401, 'Session expirée. Veuillez vous reconnecter.'); return req.utilisateur; }
  function exiger(req, permission) {
    var x = connecte(req);
    if ((x.permissions || []).indexOf(permission) === -1) erreur(403, 'Vous n’avez pas le droit d’accéder à cette rubrique.');
    return x;
  }
  function exigerMembre(req) { var x = connecte(req); if (x.role !== 'membre') erreur(403, 'Action réservée aux membres.'); return x; }
  function aPerm(x, permission) { return x && (x.permissions || []).indexOf(permission) !== -1; }

  /* ---------- Représentations renvoyées au frontend (jamais le mot de passe) ---------- */
  function repUtilisateur(x) {
    var o = u.copie(x);
    delete o.mot_de_passe;
    return o;
  }
  function repAnnuaire(x) {
    var o = { id: x.id, nom: x.nom, prenoms: x.prenoms, poste: x.poste, photo: x.photo, groupes: groupesNoms(x.groupes) };
    if (x.poste && x.poste !== 'Membre') { o.email = x.email; o.telephone = x.telephone; }   // contacts publiés seulement pour le bureau
    return o;
  }
  function groupesNoms(ids) { return (ids || []).map(function (id) { var g = db.groupes.filter(function (x) { return x.id === id; })[0]; return g ? g.nom : null; }).filter(Boolean); }
  function repActivite(a, x) {
    var cot = a.cotisation_id ? db.cotisations.filter(function (c) { return c.id === a.cotisation_id; })[0] : null;
    var mienne = x ? a.inscriptions.filter(function (i) { return i.membre_id === x.id; })[0] : null;
    return {
      id: a.id, titre: a.titre, description: a.description, date: a.date, heure: a.heure, lieu: a.lieu, places: a.places,
      publique: a.publique, statut: a.statut, motif_annulation: a.motif_annulation, passee: u.estPassee(a.date),
      nb_inscrits: a.inscriptions.length, places_restantes: Math.max(0, a.places - a.inscriptions.length),
      cotisation: cot ? { id: cot.id, libelle: cot.libelle, montant: cot.montant } : null,
      mon_inscription: mienne ? u.copie(mienne) : null,
      taux_presence: tauxPresence(a)
    };
  }
  function tauxPresence(a) {
    var pointes = a.inscriptions.filter(function (i) { return i.presence; });
    if (!pointes.length) return null;
    return Math.round(pointes.filter(function (i) { return i.presence === 'P'; }).length / pointes.length * 100);
  }
  function repPaiement(pmt) {
    var cot = db.cotisations.filter(function (c) { return c.id === pmt.cotisation_id; })[0];
    var o = u.copie(pmt);
    o.cotisation_libelle = cot ? cot.libelle : 'Cotisation supprimée';
    return o;
  }
  function repSondage(s, x) {
    var total = s.votes.length;
    var monVote = x ? s.votes.filter(function (v) { return v.membre_id === x.id; })[0] : null;
    return {
      id: s.id, question: s.question, date_fin: s.date_fin, cree_le: s.cree_le, total: total,
      ferme: s.ferme || (s.date_fin && u.estPassee(s.date_fin)),
      mon_vote: monVote ? monVote.option_id : null,
      options: s.options.map(function (o) { return { id: o.id, libelle: o.libelle, votes: s.votes.filter(function (v) { return v.option_id === o.id; }).length }; })
    };
  }

  /* ---------- Calculs financiers (à reproduire côté backend) ---------- */
  // Membres concernés par une cotisation : tous les actifs, ou seulement les inscrits si elle est liée à une activité
  function concernes(cot) {
    if (cot.activite_id) {
      var a = db.activites.filter(function (x) { return x.id === cot.activite_id; })[0];
      if (!a || a.statut === 'annulee') return [];
      return a.inscriptions.map(function (i) { return db.utilisateurs.filter(function (x) { return x.id === i.membre_id; })[0]; }).filter(Boolean);
    }
    return db.utilisateurs.filter(function (x) { return x.role === 'membre' && x.statut === 'actif'; });
  }
  function paye(membreId, cotId) {
    return db.paiements.filter(function (p) { return p.membre_id === membreId && p.cotisation_id === cotId; }).reduce(function (t, p) { return t + p.montant; }, 0);
  }
  function etat(cot, montantPaye) {
    if (montantPaye >= cot.montant) return 'paye';
    if (u.estPassee(cot.echeance)) return 'en_retard';
    return montantPaye > 0 ? 'partiel' : 'a_payer';
  }
  function situation(cot, membre) {
    var montantPaye = paye(membre.id, cot.id);
    var act = cot.activite_id ? db.activites.filter(function (a) { return a.id === cot.activite_id; })[0] : null;
    return {
      id: cot.id, libelle: cot.libelle, montant: cot.montant, echeance: cot.echeance, periode: cot.periode,
      activite: act ? { id: act.id, titre: act.titre } : null,
      paye: montantPaye, reste: Math.max(0, cot.montant - montantPaye), etat: etat(cot, montantPaye)
    };
  }
  function cotisationsDe(membre) {
    return db.cotisations.filter(function (c) { return concernes(c).some(function (x) { return x.id === membre.id; }); })
      .map(function (c) { return situation(c, membre); });
  }
  function listeImpayes() {
    var res = [];
    db.cotisations.forEach(function (c) {
      concernes(c).forEach(function (m) {
        var s = situation(c, m);
        if (s.reste > 0) res.push({ membre_id: m.id, membre_nom: nom(m), telephone: m.telephone, email: m.email, cotisation_id: c.id, libelle: c.libelle, montant: c.montant, paye: s.paye, reste: s.reste, echeance: c.echeance, en_retard: s.etat === 'en_retard' });
      });
    });
    return res.sort(function (a, b) { return a.echeance < b.echeance ? -1 : 1; });
  }
  function totalRecettes(filtre) {
    var cot = db.paiements.filter(filtre).reduce(function (t, p) { return t + p.montant; }, 0);
    var autres = db.operations.filter(function (o) { return o.type === 'recette' && filtre(o); }).reduce(function (t, o) { return t + o.montant; }, 0);
    return cot + autres;
  }
  function totalDepenses(filtre) { return db.operations.filter(function (o) { return o.type === 'depense' && filtre(o); }).reduce(function (t, o) { return t + o.montant; }, 0); }
  function parMois(cles) {
    return cles.map(function (cle) {
      var f = function (x) { return x.date.slice(0, 7) === cle; };
      var r = totalRecettes(f), d = totalDepenses(f);
      return { mois: cle, recettes: r, depenses: d, solde: r - d };
    });
  }
  function derniersMois(n) {
    var d = new Date(), cles = [];
    for (var i = n - 1; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); cles.push(x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0')); }
    return cles;
  }

  /* ---------- Notifications ---------- */
  function notifier(cible, titre, texteNotif, lien) {
    db.notifications.unshift({ id: nid(db.notifications), cible: cible, titre: titre, texte: texteNotif || '', date: u.maintenant(), lien: lien || '', lues: [] });
  }
  function pourMoi(n, x) {
    var c = n.cible || {};
    if (c.type === 'tous') return x.role === 'membre';
    if (c.type === 'membre') return c.id === x.id;
    if (c.type === 'groupe') return (x.groupes || []).indexOf(Number(c.id)) !== -1;
    if (c.type === 'bureau') return (x.permissions || []).length > 0;
    return false;
  }
  // Destinataires d'un envoi groupé
  function destinataires(cible) {
    var actifs = db.utilisateurs.filter(function (x) { return x.role === 'membre' && x.statut === 'actif'; });
    if (cible.type === 'groupe') return actifs.filter(function (x) { return x.groupes.indexOf(Number(cible.id)) !== -1; });
    if (cible.type === 'bureau') return db.utilisateurs.filter(function (x) { return x.role === 'membre' && x.permissions.length; });
    if (cible.type === 'impayes') { var ids = {}; listeImpayes().forEach(function (i) { ids[i.membre_id] = true; }); return actifs.filter(function (x) { return ids[x.id]; }); }
    if (cible.type === 'membre') return db.utilisateurs.filter(function (x) { return x.id === Number(cible.id); });
    return actifs;
  }
  function libelleCible(cible) {
    if (cible.type === 'groupe') { var g = db.groupes.filter(function (x) { return x.id === Number(cible.id); })[0]; return 'Groupe ' + (g ? g.nom : ''); }
    if (cible.type === 'bureau') return 'Membres du bureau';
    if (cible.type === 'impayes') return 'Membres avec un impayé';
    if (cible.type === 'membre') { var m = db.utilisateurs.filter(function (x) { return x.id === Number(cible.id); })[0]; return m ? nom(m) : 'Membre'; }
    return 'Tous les membres actifs';
  }

  /* ---------- Fichiers envoyés (FormData) ---------- */
  async function lireFormData(fd) {
    var o = {};
    fd.forEach(function (v, k) { o[k] = v; });
    return o;
  }

  /* =================================================================
     ROUTEUR DU FAUX SERVEUR
     ================================================================= */
  function route(methode, motif, fn) {
    var noms = (motif.match(/:(\w+)/g) || []).map(function (s) { return s.slice(1); });
    routes.push({ methode: methode, regex: new RegExp('^' + motif.replace(/:(\w+)/g, '([^/]+)') + '$'), noms: noms, fn: fn });
  }

  async function traiter(methode, chemin, donnees, jetonSession) {
    await u.attendre(LG.config.delaiSimuleMs || 0);
    charger();
    for (var i = 0; i < routes.length; i++) {
      var r = routes[i];
      if (r.methode !== methode) continue;
      var m = chemin.match(r.regex);
      if (!m) continue;
      var params = {};
      r.noms.forEach(function (n, k) { params[n] = decodeURIComponent(m[k + 1]); });
      var session = jetonSession ? db.sessions[jetonSession] : null;
      var req = {
        params: params, jeton: jetonSession,
        donnees: donnees instanceof FormData ? await lireFormData(donnees) : (u.copie(donnees) || {}),
        utilisateur: session ? db.utilisateurs.filter(function (x) { return x.id === session.id; })[0] || null : null
      };
      if (req.utilisateur && req.utilisateur.statut !== 'actif') req.utilisateur = null;   // compte suspendu : session coupée
      var resultat = await r.fn(req);
      if (methode !== 'GET') sauver();
      return u.copie(resultat);
    }
    erreur(404, 'Route inconnue : ' + methode + ' ' + chemin);
  }

  /* =================================================================
     ROUTES : AUTHENTIFICATION
     ================================================================= */
  route('POST', '/auth/connexion', function (req) {
    var email = texte(req.donnees.email).toLowerCase(), mdp = String(req.donnees.mot_de_passe || '');
    valider({ email: !email ? 'Saisissez votre e-mail.' : '', mot_de_passe: !mdp ? 'Saisissez votre mot de passe.' : '' });
    var t = db.tentatives[email] || { nb: 0, jusqua: 0 };
    if (t.jusqua > Date.now()) erreur(429, 'Trop de tentatives. Réessayez dans ' + Math.ceil((t.jusqua - Date.now()) / 60000) + ' min ou utilisez « Mot de passe oublié ».');
    var x = db.utilisateurs.filter(function (y) { return y.email === email; })[0];
    if (!x || x.mot_de_passe !== mdp) {
      t.nb += 1;
      if (t.nb >= 5) { t.jusqua = Date.now() + (LG.config.dureeVerrouillageMin || 15) * 60000; t.nb = 0; }
      db.tentatives[email] = t;
      sauver();
      erreur(401, 'E-mail ou mot de passe incorrect.');                 // même message que le compte existe ou non
    }
    delete db.tentatives[email];
    if (x.statut === 'attente') erreur(403, 'Votre demande d’adhésion est en cours d’examen. Vous recevrez un message dès sa validation.');
    if (x.statut === 'suspendu') erreur(403, 'Votre compte est suspendu. Contactez le bureau de l’association.');
    if (x.statut === 'radie') erreur(403, 'Ce compte n’est plus actif. Contactez le bureau de l’association.');
    var j = jeton();
    db.sessions[j] = { id: x.id, debut: u.maintenant() };
    req.utilisateur = x;
    journaliser(req, 'Connexion');
    return { jeton: j, utilisateur: repUtilisateur(x) };
  });

  route('POST', '/auth/deconnexion', function (req) { if (req.jeton) delete db.sessions[req.jeton]; return { ok: true }; });
  route('GET', '/auth/moi', function (req) { return repUtilisateur(connecte(req)); });

  route('POST', '/auth/adhesion', function (req) {
    var d = req.donnees, email = texte(d.email).toLowerCase();
    valider({
      nom: !texte(d.nom) ? 'Le nom est obligatoire.' : '',
      prenoms: !texte(d.prenoms) ? 'Les prénoms sont obligatoires.' : '',
      email: !u.emailValide(email) ? 'Adresse e-mail invalide.' : (db.utilisateurs.some(function (x) { return x.email === email; }) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
      telephone: !u.telephoneValide(d.telephone) ? 'Numéro de téléphone invalide.' : '',
      mot_de_passe: String(d.mot_de_passe || '').length < C.MOT_DE_PASSE_MIN ? 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.' : ''
    });
    var x = { id: nid(db.utilisateurs), numero: null, nom: texte(d.nom), prenoms: texte(d.prenoms), email: email, telephone: texte(d.telephone),
      mot_de_passe: d.mot_de_passe, role: 'membre', poste: 'Membre', statut: 'attente', date_adhesion: null, date_demande: u.aujourdhui(),
      groupes: [], permissions: [], photo: null, motivation: texte(d.motivation), preferences: { rappels_email: true, rappels_sms: false } };
    db.utilisateurs.push(x);
    notifier({ type: 'bureau' }, 'Nouvelle demande d’adhésion', nom(x) + ' souhaite rejoindre l’association.', '#/membres?onglet=demandes');
    journaliser({ utilisateur: null }, 'Demande d’adhésion : ' + nom(x));
    return { message: 'Demande envoyée. Le bureau l’examinera sous 48 heures.' };
  });

  route('POST', '/auth/mot-de-passe-oublie', function (req) {
    var email = texte(req.donnees.email).toLowerCase();
    valider({ email: !u.emailValide(email) ? 'Adresse e-mail invalide.' : '' });
    var x = db.utilisateurs.filter(function (y) { return y.email === email; })[0];
    var reponse = { message: 'Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.' };
    if (x) {
      var j = jeton();
      db.reinitialisations[j] = { id: x.id, expire: Date.now() + 3600000 };
      reponse.lien_demo = 'index.html#/reinitialiser?jeton=' + j;     // DÉMO SEULEMENT : le vrai backend envoie ce lien par e-mail
    }
    return reponse;
  });

  route('POST', '/auth/reinitialiser', function (req) {
    var r = db.reinitialisations[req.donnees.jeton];
    if (!r || r.expire < Date.now()) erreur(400, 'Ce lien n’est plus valide. Refaites une demande.');
    valider({ mot_de_passe: String(req.donnees.mot_de_passe || '').length < C.MOT_DE_PASSE_MIN ? 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.' : '' });
    var x = trouver(db.utilisateurs, r.id, 'Compte');
    x.mot_de_passe = req.donnees.mot_de_passe;
    delete db.reinitialisations[req.donnees.jeton];
    delete db.tentatives[x.email];
    journaliser({ utilisateur: x }, 'Mot de passe réinitialisé');
    return { message: 'Mot de passe modifié. Vous pouvez vous connecter.' };
  });

  /* =================================================================
     ROUTES : SITE PUBLIC
     ================================================================= */
  route('GET', '/public/parametres', function () { return db.parametres; });

  route('GET', '/public/accueil', function () {
    var actifs = db.utilisateurs.filter(function (x) { return x.role === 'membre' && x.statut === 'actif'; });
    var aVenir = db.activites.filter(function (a) { return a.publique && a.statut !== 'annulee' && !u.estPassee(a.date); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    var ordre = function (x) { var i = C.POSTES.indexOf(x.poste); return i === -1 ? 99 : i; };
    return {
      parametres: db.parametres,
      chiffres: {
        membres: actifs.length,
        activites: db.activites.filter(function (a) { return a.statut !== 'annulee'; }).length,
        annees: Math.max(1, new Date().getFullYear() - Number(String(db.parametres.date_creation || '').slice(0, 4) || new Date().getFullYear())),
        commissions: db.groupes.length
      },
      activites: aVenir.slice(0, 3).map(function (a) { return repActivite(a, null); }),
      annonces: db.annonces.filter(function (a) { return a.publique; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 3),
      bureau: actifs.filter(function (x) { return x.poste && x.poste !== 'Membre'; }).sort(function (a, b) { return ordre(a) - ordre(b); })
        .map(function (x) { return { id: x.id, nom: x.nom, prenoms: x.prenoms, poste: x.poste, photo: x.photo }; })
    };
  });

  route('GET', '/public/activites', function () {
    var pub = db.activites.filter(function (a) { return a.publique && a.statut !== 'annulee'; });
    return {
      a_venir: pub.filter(function (a) { return !u.estPassee(a.date); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).map(function (a) { return repActivite(a, null); }),
      passees: pub.filter(function (a) { return u.estPassee(a.date); }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 6).map(function (a) { return repActivite(a, null); })
    };
  });

  route('GET', '/public/annonces', function () { return db.annonces.filter(function (a) { return a.publique; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }); });

  route('POST', '/public/contact', function (req) {
    var d = req.donnees;
    valider({
      nom: !texte(d.nom) ? 'Votre nom est obligatoire.' : '',
      email: !u.emailValide(d.email) ? 'Adresse e-mail invalide.' : '',
      sujet: !texte(d.sujet) ? 'Indiquez un sujet.' : '',
      message: texte(d.message).length < 10 ? 'Votre message est trop court (10 caractères minimum).' : ''
    });
    db.messages.unshift({ id: nid(db.messages), auteur_id: null, nom: texte(d.nom), email: texte(d.email).toLowerCase(), telephone: texte(d.telephone), sujet: texte(d.sujet), texte: texte(d.message), date: u.maintenant(), source: 'contact', reponse: '', date_reponse: null, repondu_par: '' });
    return { message: 'Message envoyé. Nous vous répondrons par e-mail.' };
  });

  route('GET', '/public/verifier/:numero', function (req) {
    var x = db.utilisateurs.filter(function (y) { return y.numero && y.numero.toLowerCase() === String(req.params.numero).toLowerCase(); })[0];
    if (!x) erreur(404, 'Aucune carte ne correspond à ce numéro.');
    return { valide: x.statut === 'actif', numero: x.numero, nom: x.nom, prenoms: x.prenoms, statut: x.statut, poste: x.poste, date_adhesion: x.date_adhesion, photo: x.photo, annee: db.parametres.annee };
  });

  /* =================================================================
     ROUTES : COMMUN AUX COMPTES CONNECTÉS
     ================================================================= */
  route('GET', '/compteurs', function (req) {
    var x = connecte(req);
    var c = { notifications: 0, adhesions: 0, messages: 0, impayes: 0, a_traiter: 0 };
    if (x.role === 'membre') c.notifications = db.notifications.filter(function (n) { return pourMoi(n, x) && n.lues.indexOf(x.id) === -1; }).length;
    if (aPerm(x, 'membres')) c.adhesions = db.utilisateurs.filter(function (y) { return y.statut === 'attente'; }).length;
    if (aPerm(x, 'communication')) c.messages = db.messages.filter(function (m) { return !m.reponse; }).length;
    if (aPerm(x, 'finances')) c.impayes = listeImpayes().filter(function (i) { return i.en_retard; }).length;
    c.a_traiter = c.adhesions + c.messages;
    return c;
  });

  route('PUT', '/profil', function (req) {
    var x = connecte(req), d = req.donnees, email = texte(d.email).toLowerCase();
    valider({
      nom: !texte(d.nom) ? 'Le nom est obligatoire.' : '',
      prenoms: x.role === 'membre' && !texte(d.prenoms) ? 'Les prénoms sont obligatoires.' : '',
      email: !u.emailValide(email) ? 'Adresse e-mail invalide.' : (db.utilisateurs.some(function (y) { return y.email === email && y.id !== x.id; }) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
      telephone: d.telephone && !u.telephoneValide(d.telephone) ? 'Numéro de téléphone invalide.' : ''
    });
    x.nom = texte(d.nom); x.prenoms = texte(d.prenoms); x.email = email; x.telephone = texte(d.telephone);
    if (d.preferences) x.preferences = { rappels_email: !!d.preferences.rappels_email, rappels_sms: !!d.preferences.rappels_sms };
    journaliser(req, 'Profil modifié');
    return repUtilisateur(x);
  });

  route('PUT', '/profil/mot-de-passe', function (req) {
    var x = connecte(req), d = req.donnees;
    valider({
      ancien: d.ancien !== x.mot_de_passe ? 'Mot de passe actuel incorrect.' : '',
      nouveau: String(d.nouveau || '').length < C.MOT_DE_PASSE_MIN ? 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.' : (d.nouveau === d.ancien ? 'Choisissez un mot de passe différent de l’actuel.' : '')
    });
    x.mot_de_passe = d.nouveau;
    journaliser(req, 'Mot de passe modifié');
    return { message: 'Mot de passe modifié.' };
  });

  route('POST', '/profil/photo', async function (req) {
    var x = connecte(req), f = req.donnees.photo;
    if (!f || !f.type || f.type.indexOf('image/') !== 0) erreur(422, 'Choisissez une image (JPG ou PNG).', { photo: 'Format non accepté.' });
    if (f.size > 2 * 1048576) erreur(422, 'Image trop lourde (2 Mo maximum).', { photo: '2 Mo maximum.' });
    x.photo = await u.lireDataURL(f);
    return repUtilisateur(x);
  });
  route('DELETE', '/profil/photo', function (req) { var x = connecte(req); x.photo = null; return repUtilisateur(x); });

  /* =================================================================
     ROUTES : ESPACE MEMBRE
     ================================================================= */
  route('GET', '/moi/cotisations', function (req) {
    var x = exigerMembre(req);
    return cotisationsDe(x).sort(function (a, b) { return a.echeance < b.echeance ? -1 : 1; });
  });
  route('GET', '/moi/paiements', function (req) {
    var x = exigerMembre(req);
    return db.paiements.filter(function (p) { return p.membre_id === x.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).map(repPaiement);
  });
  // Paiement Mobile Money par le membre. Le vrai backend passera par un agrégateur (CinetPay, PayDunya...)
  // et pourra répondre { statut: 'en_attente', url_paiement: '...' } : le frontend redirige alors vers cette page.
  route('POST', '/moi/paiements', function (req) {
    var x = exigerMembre(req), d = req.donnees;
    var cot = trouver(db.cotisations, d.cotisation_id, 'Cotisation');
    var s = cotisationsDe(x).filter(function (c) { return c.id === cot.id; })[0];
    if (!s) erreur(403, 'Cette cotisation ne vous concerne pas.');
    var montant = Number(d.montant);
    valider({
      operateur: C.OPERATEURS_MOBILE.indexOf(d.operateur) === -1 ? 'Choisissez un opérateur.' : '',
      telephone: !u.telephoneValide(d.telephone) ? 'Numéro Mobile Money invalide.' : '',
      montant: !(montant > 0) ? 'Montant invalide.' : (montant > s.reste ? 'Le montant dépasse le reste à payer (' + u.formatMontant(s.reste, db.parametres.devise) + ').' : '')
    });
    var pmt = { id: nid(db.paiements), membre_id: x.id, membre_nom: nom(x), cotisation_id: cot.id, montant: montant, mode: d.operateur, date: u.aujourdhui(),
      reference: 'MM' + Date.now().toString().slice(-9), numero_recu: 'REC-' + u.aujourdhui().slice(0, 4) + '-' + String(db.prochain_recu++).padStart(4, '0'), enregistre_par: 'Paiement en ligne' };
    db.paiements.push(pmt);
    notifier({ type: 'membre', id: x.id }, 'Paiement reçu', u.formatMontant(montant, db.parametres.devise) + ' pour « ' + cot.libelle + ' ». Merci !', '#/cotisations');
    journaliser(req, 'Paiement en ligne (' + d.operateur + ') : ' + cot.libelle + ', ' + u.formatMontant(montant, db.parametres.devise));
    return { statut: 'valide', paiement: repPaiement(pmt) };
  });
  route('GET', '/moi/messages', function (req) {
    var x = exigerMembre(req);
    return db.messages.filter(function (m) { return m.auteur_id === x.id; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  });

  /* ---------- Activités ---------- */
  route('GET', '/activites', function (req) {
    var x = connecte(req), periode = (req.donnees && req.donnees.periode) || 'toutes';
    var gestion = aPerm(x, 'activites');
    var liste = db.activites.filter(function (a) {
      if (!gestion && a.statut === 'annulee') return false;
      if (periode === 'a_venir') return !u.estPassee(a.date);
      if (periode === 'passees') return u.estPassee(a.date);
      return true;
    });
    liste.sort(function (a, b) { return periode === 'passees' ? (a.date < b.date ? 1 : -1) : (a.date < b.date ? -1 : 1); });
    return liste.map(function (a) { return repActivite(a, x); });
  });
  route('POST', '/activites/:id/inscription', function (req) {
    var x = exigerMembre(req), a = trouver(db.activites, req.params.id, 'Activité');
    if (a.statut === 'annulee') erreur(409, 'Cette activité a été annulée.');
    if (u.estPassee(a.date)) erreur(409, 'Cette activité est terminée.');
    if (a.inscriptions.some(function (i) { return i.membre_id === x.id; })) erreur(409, 'Vous êtes déjà inscrit(e).');
    if (a.inscriptions.length >= a.places) erreur(409, 'Il n’y a plus de place pour cette activité.');
    a.inscriptions.push({ membre_id: x.id, date: u.maintenant(), reponse: 'oui', justification: '', presence: null });
    journaliser(req, 'Inscription : ' + a.titre);
    return repActivite(a, x);
  });
  route('DELETE', '/activites/:id/inscription', function (req) {
    var x = exigerMembre(req), a = trouver(db.activites, req.params.id, 'Activité');
    if (u.estPassee(a.date)) erreur(409, 'Cette activité est terminée.');
    if (a.cotisation_id && paye(x.id, a.cotisation_id) > 0) erreur(409, 'Vous avez déjà payé la participation : contactez la trésorerie pour vous désinscrire.');
    a.inscriptions = a.inscriptions.filter(function (i) { return i.membre_id !== x.id; });
    journaliser(req, 'Désinscription : ' + a.titre);
    return repActivite(a, x);
  });
  route('PUT', '/activites/:id/reponse', function (req) {
    var x = exigerMembre(req), a = trouver(db.activites, req.params.id, 'Activité');
    var i = a.inscriptions.filter(function (e) { return e.membre_id === x.id; })[0];
    if (!i) erreur(409, 'Inscrivez-vous d’abord à l’activité.');
    if (!C.REPONSES[req.donnees.reponse]) erreur(422, 'Réponse invalide.');
    i.reponse = req.donnees.reponse;
    if (req.donnees.justification !== undefined) i.justification = texte(req.donnees.justification).slice(0, 300);
    if (i.reponse !== 'non') i.justification = '';
    return repActivite(a, x);
  });
  function validerActivite(d, creation) {
    valider({
      titre: !texte(d.titre) ? 'Le titre est obligatoire.' : '',
      date: !d.date ? 'La date est obligatoire.' : (creation && u.estPassee(d.date) ? 'La date doit être aujourd’hui ou plus tard.' : ''),
      lieu: !texte(d.lieu) ? 'Le lieu est obligatoire.' : '',
      places: !(Number(d.places) > 0) ? 'Nombre de places invalide.' : '',
      montant_participation: d.montant_participation !== '' && d.montant_participation != null && Number(d.montant_participation) < 0 ? 'Montant invalide.' : ''
    });
  }
  route('POST', '/activites', function (req) {
    exiger(req, 'activites');
    var d = req.donnees;
    validerActivite(d, true);
    var a = { id: nid(db.activites), titre: texte(d.titre), description: texte(d.description), date: d.date, heure: d.heure || '', lieu: texte(d.lieu), places: Number(d.places),
      publique: d.publique !== false, statut: 'prevue', motif_annulation: '', cotisation_id: null, inscriptions: [] };
    if (Number(d.montant_participation) > 0) {
      var cot = { id: nid(db.cotisations), libelle: 'Participation : ' + a.titre, montant: Number(d.montant_participation), echeance: a.date, periode: a.titre, activite_id: a.id };
      db.cotisations.push(cot);
      a.cotisation_id = cot.id;
    }
    db.activites.push(a);
    if (d.notifier !== false) notifier({ type: 'tous' }, 'Nouvelle activité : ' + a.titre, u.formatDate(a.date, 'long') + ' · ' + a.lieu, '#/activites');
    journaliser(req, 'Activité créée : ' + a.titre);
    return repActivite(a, req.utilisateur);
  });
  route('PUT', '/activites/:id', function (req) {
    exiger(req, 'activites');
    var a = trouver(db.activites, req.params.id, 'Activité'), d = req.donnees;
    validerActivite(d, false);
    if (Number(d.places) < a.inscriptions.length) erreur(422, 'Il y a déjà ' + a.inscriptions.length + ' inscrits.', { places: 'Minimum ' + a.inscriptions.length + ' (inscrits actuels).' });
    var changementDate = a.date !== d.date || a.heure !== (d.heure || '') || a.lieu !== texte(d.lieu);
    a.titre = texte(d.titre); a.description = texte(d.description); a.date = d.date; a.heure = d.heure || ''; a.lieu = texte(d.lieu); a.places = Number(d.places); a.publique = d.publique !== false;
    if (changementDate) a.inscriptions.forEach(function (i) { notifier({ type: 'membre', id: i.membre_id }, 'Changement : ' + a.titre, 'Nouvelle date ou lieu : ' + u.formatDate(a.date, 'long') + ' · ' + a.lieu, '#/activites'); });
    journaliser(req, 'Activité modifiée : ' + a.titre);
    return repActivite(a, req.utilisateur);
  });
  route('PUT', '/activites/:id/annuler', function (req) {
    exiger(req, 'activites');
    var a = trouver(db.activites, req.params.id, 'Activité');
    if (u.estPassee(a.date)) erreur(409, 'Impossible d’annuler une activité terminée.');
    a.statut = 'annulee'; a.motif_annulation = texte(req.donnees.motif);
    a.inscriptions.forEach(function (i) { notifier({ type: 'membre', id: i.membre_id }, 'Activité annulée : ' + a.titre, a.motif_annulation || 'Le bureau a annulé cette activité.', '#/activites'); });
    journaliser(req, 'Activité annulée : ' + a.titre);
    return repActivite(a, req.utilisateur);
  });
  route('DELETE', '/activites/:id', function (req) {
    exiger(req, 'activites');
    var a = trouver(db.activites, req.params.id, 'Activité');
    if (a.cotisation_id && db.paiements.some(function (p) { return p.cotisation_id === a.cotisation_id; })) erreur(409, 'Des paiements sont liés à cette activité : annulez-la plutôt que de la supprimer.');
    db.activites = db.activites.filter(function (x) { return x.id !== a.id; });
    if (a.cotisation_id) db.cotisations = db.cotisations.filter(function (c) { return c.id !== a.cotisation_id; });
    journaliser(req, 'Activité supprimée : ' + a.titre);
    return { ok: true };
  });
  route('GET', '/activites/:id/inscrits', function (req) {
    exiger(req, 'activites');
    var a = trouver(db.activites, req.params.id, 'Activité');
    return a.inscriptions.map(function (i) {
      var x = db.utilisateurs.filter(function (y) { return y.id === i.membre_id; })[0];
      return { membre_id: i.membre_id, nom: x ? x.nom : '(compte supprimé)', prenoms: x ? x.prenoms : '', photo: x ? x.photo : null, telephone: x ? x.telephone : '', reponse: i.reponse, justification: i.justification, presence: i.presence, date: i.date };
    }).sort(function (a, b) { return a.nom.localeCompare(b.nom); });
  });
  route('PUT', '/activites/:id/presences', function (req) {
    exiger(req, 'activites');
    var a = trouver(db.activites, req.params.id, 'Activité');
    if (u.joursAvant(a.date) > 0) erreur(409, 'L’appel se fait le jour de l’activité ou après.');
    (req.donnees.presences || []).forEach(function (p) {
      var i = a.inscriptions.filter(function (e) { return e.membre_id === Number(p.membre_id); })[0];
      if (i) i.presence = ['P', 'A', 'E'].indexOf(p.presence) !== -1 ? p.presence : null;
    });
    journaliser(req, 'Appel enregistré : ' + a.titre);
    return repActivite(a, req.utilisateur);
  });

  /* ---------- Informations ---------- */
  route('GET', '/annonces', function (req) { connecte(req); return db.annonces.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }); });
  route('GET', '/comptes-rendus', function (req) { connecte(req); return db.comptes_rendus.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }); });
  route('GET', '/documents', function (req) { connecte(req); return db.documents.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }); });
  route('GET', '/annuaire', function (req) {
    connecte(req);
    var ordre = function (x) { var i = C.POSTES.indexOf(x.poste); return i === -1 ? 99 : i; };
    return db.utilisateurs.filter(function (x) { return x.role === 'membre' && x.statut === 'actif'; })
      .sort(function (a, b) { return ordre(a) - ordre(b) || a.nom.localeCompare(b.nom); }).map(repAnnuaire);
  });
  route('GET', '/reunions', function (req) {
    var x = connecte(req), gestion = aPerm(x, 'reunions');
    return db.reunions.filter(function (r) { return gestion || r.cible === 'tous' || (r.cible === 'bureau' && x.permissions.length); })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  });

  /* ---------- Notifications ---------- */
  route('GET', '/notifications', function (req) {
    var x = connecte(req);
    return db.notifications.filter(function (n) { return pourMoi(n, x); }).slice(0, 60)
      .map(function (n) { return { id: n.id, titre: n.titre, texte: n.texte, date: n.date, lien: n.lien, lue: n.lues.indexOf(x.id) !== -1 }; });
  });
  route('PUT', '/notifications/:id/lue', function (req) {
    var x = connecte(req), n = trouver(db.notifications, req.params.id, 'Notification');
    if (n.lues.indexOf(x.id) === -1) n.lues.push(x.id);
    return { ok: true };
  });
  route('PUT', '/notifications/tout-lu', function (req) {
    var x = connecte(req);
    db.notifications.forEach(function (n) { if (pourMoi(n, x) && n.lues.indexOf(x.id) === -1) n.lues.push(x.id); });
    return { ok: true };
  });

  /* ---------- Messages ---------- */
  route('POST', '/messages', function (req) {
    var x = exigerMembre(req), d = req.donnees;
    valider({ sujet: !texte(d.sujet) ? 'Indiquez un sujet.' : '', texte: texte(d.texte).length < 5 ? 'Votre message est trop court.' : '' });
    var msg = { id: nid(db.messages), auteur_id: x.id, nom: nom(x), email: x.email, telephone: x.telephone, sujet: texte(d.sujet), texte: texte(d.texte), date: u.maintenant(), source: 'membre', reponse: '', date_reponse: null, repondu_par: '' };
    db.messages.unshift(msg);
    return msg;
  });
  route('GET', '/messages', function (req) {
    exiger(req, 'communication');
    var statut = req.donnees && req.donnees.statut;
    return db.messages.filter(function (m) { return statut === 'non_repondu' ? !m.reponse : statut === 'repondu' ? !!m.reponse : true; })
      .sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  });
  route('PUT', '/messages/:id/reponse', function (req) {
    var x = exiger(req, 'communication'), m = trouver(db.messages, req.params.id, 'Message');
    valider({ reponse: texte(req.donnees.reponse).length < 2 ? 'Écrivez une réponse.' : '' });
    m.reponse = texte(req.donnees.reponse); m.date_reponse = u.maintenant(); m.repondu_par = nom(x);
    if (m.auteur_id) notifier({ type: 'membre', id: m.auteur_id }, 'Réponse à votre message', '« ' + m.sujet + ' » : ' + u.tronquer(m.reponse, 90), '#/communication?onglet=messages');
    journaliser(req, 'Réponse au message de ' + m.nom);
    return m;
  });
  route('DELETE', '/messages/:id', function (req) {
    exiger(req, 'communication');
    var m = trouver(db.messages, req.params.id, 'Message');
    db.messages = db.messages.filter(function (x) { return x.id !== m.id; });
    journaliser(req, 'Message supprimé : ' + m.sujet);
    return { ok: true };
  });

  /* ---------- Sondages ---------- */
  route('GET', '/sondages', function (req) { var x = connecte(req); return db.sondages.slice().sort(function (a, b) { return a.cree_le < b.cree_le ? 1 : -1; }).map(function (s) { return repSondage(s, x); }); });
  route('POST', '/sondages/:id/vote', function (req) {
    var x = exigerMembre(req), s = trouver(db.sondages, req.params.id, 'Sondage');
    if (repSondage(s, x).ferme) erreur(409, 'Ce sondage est terminé.');
    if (s.votes.some(function (v) { return v.membre_id === x.id; })) erreur(409, 'Vous avez déjà voté.');
    var opt = Number(req.donnees.option_id);
    if (!s.options.some(function (o) { return o.id === opt; })) erreur(422, 'Choisissez une réponse.');
    s.votes.push({ membre_id: x.id, option_id: opt });
    return repSondage(s, x);
  });
  route('POST', '/sondages', function (req) {
    exiger(req, 'communication');
    var d = req.donnees;
    var opts = (d.options || []).map(texte).filter(Boolean);
    var doublon = opts.some(function (o, i) { return opts.indexOf(o) !== i; });
    valider({
      question: texte(d.question).length < 5 ? 'Écrivez la question (5 caractères minimum).' : '',
      options: opts.length < 2 ? 'Au moins deux réponses possibles.' : (opts.length > 6 ? 'Six réponses au maximum.' : (doublon ? 'Deux réponses sont identiques.' : '')),
      date_fin: d.date_fin && u.estPassee(d.date_fin) ? 'La date de fin est déjà passée.' : ''
    });
    var s = { id: nid(db.sondages), question: texte(d.question), options: opts.map(function (l, i) { return { id: i + 1, libelle: l }; }), votes: [], date_fin: d.date_fin || null, ferme: false, cree_le: u.maintenant() };
    db.sondages.push(s);
    notifier({ type: 'tous' }, 'Nouveau sondage', s.question, '#/communication?onglet=sondages');
    journaliser(req, 'Sondage lancé : ' + s.question);
    return repSondage(s, req.utilisateur);
  });
  route('PUT', '/sondages/:id/fermer', function (req) { exiger(req, 'communication'); var s = trouver(db.sondages, req.params.id, 'Sondage'); s.ferme = true; journaliser(req, 'Sondage clôturé : ' + s.question); return repSondage(s, req.utilisateur); });
  route('DELETE', '/sondages/:id', function (req) { exiger(req, 'communication'); var s = trouver(db.sondages, req.params.id, 'Sondage'); db.sondages = db.sondages.filter(function (x) { return x.id !== s.id; }); journaliser(req, 'Sondage supprimé : ' + s.question); return { ok: true }; });

  /* =================================================================
     ROUTES : ADMINISTRATION
     ================================================================= */
  route('GET', '/admin/tableau-de-bord', function (req) {
    var x = connecte(req);
    if (!x.permissions.length) erreur(403, 'Accès réservé au bureau.');
    var membres = db.utilisateurs.filter(function (y) { return y.role === 'membre'; });
    var compte = function (s) { return membres.filter(function (y) { return y.statut === s; }).length; };
    var attendu = 0, encaisse = 0;
    db.cotisations.forEach(function (c) { concernes(c).forEach(function (m) { attendu += c.montant; encaisse += Math.min(c.montant, paye(m.id, c.id)); }); });
    var tous = function () { return true; };
    var pres = { P: 0, A: 0, E: 0 };
    db.activites.forEach(function (a) { a.inscriptions.forEach(function (i) { if (i.presence) pres[i.presence] += 1; }); });
    var impayes = listeImpayes();
    return {
      membres: { actifs: compte('actif'), attente: compte('attente'), suspendus: compte('suspendu'), radies: compte('radie'), total: membres.length },
      finances: { recettes: totalRecettes(tous), depenses: totalDepenses(tous), solde: totalRecettes(tous) - totalDepenses(tous), attendu: attendu, encaisse: encaisse, taux: attendu ? Math.round(encaisse / attendu * 100) : 0 },
      par_mois: parMois(derniersMois(6)),
      presences: pres,
      activites_a_venir: db.activites.filter(function (a) { return a.statut !== 'annulee' && !u.estPassee(a.date); }).sort(function (a, b) { return a.date < b.date ? -1 : 1; }).slice(0, 4).map(function (a) { return repActivite(a, null); }),
      impayes: { nombre: impayes.length, en_retard: impayes.filter(function (i) { return i.en_retard; }).length, montant: impayes.reduce(function (t, i) { return t + i.reste; }, 0) },
      messages_non_repondus: db.messages.filter(function (m) { return !m.reponse; }).length,
      derniers_paiements: db.paiements.slice().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : b.id - a.id); }).slice(0, 5).map(repPaiement),
      journal: db.journal.slice(0, 6)
    };
  });

  /* ---------- Membres ---------- */
  route('GET', '/membres', function (req) {
    exiger(req, 'membres');
    var f = req.donnees || {}, q = texte(f.q).toLowerCase();
    return db.utilisateurs.filter(function (x) {
      if (x.role !== 'membre') return false;
      if (f.statut && x.statut !== f.statut) return false;
      if (f.groupe && x.groupes.indexOf(Number(f.groupe)) === -1) return false;
      if (q && (nom(x) + ' ' + x.nom + ' ' + x.email + ' ' + x.telephone + ' ' + (x.numero || '')).toLowerCase().indexOf(q) === -1) return false;
      return true;
    }).sort(function (a, b) { return a.nom.localeCompare(b.nom); }).map(repUtilisateur);
  });
  route('GET', '/membres/:id', function (req) {
    exiger(req, 'membres');
    var x = trouver(db.utilisateurs, req.params.id, 'Membre');
    var o = repUtilisateur(x);
    o.cotisations = x.role === 'membre' ? cotisationsDe(x) : [];
    o.paiements = db.paiements.filter(function (p) { return p.membre_id === x.id; }).map(repPaiement);
    o.activites = db.activites.filter(function (a) { return a.inscriptions.some(function (i) { return i.membre_id === x.id; }); }).length;
    return o;
  });
  function validerMembre(d, id) {
    var email = texte(d.email).toLowerCase();
    valider({
      nom: !texte(d.nom) ? 'Le nom est obligatoire.' : '',
      prenoms: !texte(d.prenoms) ? 'Les prénoms sont obligatoires.' : '',
      email: !u.emailValide(email) ? 'Adresse e-mail invalide.' : (db.utilisateurs.some(function (y) { return y.email === email && y.id !== id; }) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
      telephone: !u.telephoneValide(d.telephone) ? 'Numéro de téléphone invalide.' : '',
      poste: d.poste && C.POSTES.indexOf(d.poste) === -1 ? 'Poste inconnu.' : ''
    });
  }
  function attribuerNumero(x) {
    if (x.numero) return;
    var max = db.utilisateurs.reduce(function (m, y) { return y.numero ? Math.max(m, Number(y.numero.slice(4))) : m; }, 0);
    x.numero = 'ADH-' + String(max + 1).padStart(4, '0');
  }
  route('POST', '/membres', function (req) {
    exiger(req, 'membres');
    var d = req.donnees;
    validerMembre(d, null);
    var temporaire = 'Bienvenue' + Math.floor(1000 + Math.random() * 9000);
    var x = { id: nid(db.utilisateurs), numero: null, nom: texte(d.nom), prenoms: texte(d.prenoms), email: texte(d.email).toLowerCase(), telephone: texte(d.telephone),
      mot_de_passe: temporaire, role: 'membre', poste: d.poste || 'Membre', statut: 'actif', date_adhesion: u.aujourdhui(), date_demande: u.aujourdhui(),
      groupes: (d.groupes || []).map(Number), permissions: [], photo: null, motivation: '', preferences: { rappels_email: true, rappels_sms: false } };
    if (aPerm(req.utilisateur, 'administration')) x.permissions = (d.permissions || []).filter(function (p) { return C.PERMISSIONS.some(function (q) { return q.id === p; }); });
    attribuerNumero(x);
    db.utilisateurs.push(x);
    journaliser(req, 'Membre ajouté : ' + nom(x));
    var o = repUtilisateur(x);
    o.mot_de_passe_temporaire = temporaire;     // DÉMO : le vrai backend envoie une invitation par e-mail
    return o;
  });
  route('PUT', '/membres/:id', function (req) {
    var moi = exiger(req, 'membres');
    var x = trouver(db.utilisateurs, req.params.id, 'Membre'), d = req.donnees;
    if (x.role !== 'membre') erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    validerMembre(d, x.id);
    x.nom = texte(d.nom); x.prenoms = texte(d.prenoms); x.email = texte(d.email).toLowerCase(); x.telephone = texte(d.telephone);
    if (d.poste) x.poste = d.poste;
    if (d.groupes) x.groupes = d.groupes.map(Number);
    if (d.permissions && aPerm(moi, 'administration')) {
      var nouvelles = d.permissions.filter(function (p) { return C.PERMISSIONS.some(function (q) { return q.id === p; }); });
      if (x.id === moi.id && nouvelles.indexOf('administration') === -1) erreur(409, 'Vous ne pouvez pas retirer votre propre droit « Administration ».');
      verifierDernierAdmin(x, nouvelles);
      x.permissions = nouvelles;
    }
    journaliser(req, 'Fiche modifiée : ' + nom(x));
    return repUtilisateur(x);
  });
  function verifierDernierAdmin(x, nouvelles) {
    if (nouvelles.indexOf('administration') !== -1) return;
    var autres = db.utilisateurs.filter(function (y) { return y.id !== x.id && y.statut === 'actif' && y.permissions.indexOf('administration') !== -1; });
    if (!autres.length) erreur(409, 'Il doit rester au moins un compte avec le droit « Administration ».');
  }
  route('PUT', '/membres/:id/statut', function (req) {
    var moi = exiger(req, 'membres');
    var x = trouver(db.utilisateurs, req.params.id, 'Membre'), statut = req.donnees.statut;
    if (!C.STATUTS[statut]) erreur(422, 'Statut inconnu.');
    if (x.id === moi.id) erreur(409, 'Vous ne pouvez pas changer votre propre statut.');
    var ancien = x.statut;
    x.statut = statut;
    if (statut === 'actif' && !x.date_adhesion) x.date_adhesion = u.aujourdhui();
    if (statut === 'actif') attribuerNumero(x);
    if (statut !== 'actif') Object.keys(db.sessions).forEach(function (j) { if (db.sessions[j].id === x.id) delete db.sessions[j]; });
    if (ancien === 'attente' && statut === 'actif') notifier({ type: 'membre', id: x.id }, 'Bienvenue dans l’association !', 'Votre adhésion a été validée. Votre numéro de membre : ' + x.numero + '.', '#/profil');
    journaliser(req, 'Statut de ' + nom(x) + ' : ' + C.STATUTS[ancien].libelle + ' → ' + C.STATUTS[statut].libelle + (req.donnees.motif ? ' (' + texte(req.donnees.motif) + ')' : ''));
    return repUtilisateur(x);
  });
  route('DELETE', '/membres/:id', function (req) {
    var moi = exiger(req, 'membres');
    var x = trouver(db.utilisateurs, req.params.id, 'Membre');
    if (x.id === moi.id) erreur(409, 'Vous ne pouvez pas supprimer votre propre compte.');
    if (x.role !== 'membre') erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    if (x.permissions.indexOf('administration') !== -1) verifierDernierAdmin(x, []);
    // Nettoyage des liens (corrige le plantage de la maquette) : inscriptions, tâches, sessions.
    // Les paiements sont conservés pour la comptabilité (le nom est recopié dans le paiement).
    db.activites.forEach(function (a) { a.inscriptions = a.inscriptions.filter(function (i) { return i.membre_id !== x.id; }); });
    db.taches.forEach(function (t) { if (t.responsable_id === x.id) t.responsable_id = null; });
    Object.keys(db.sessions).forEach(function (j) { if (db.sessions[j].id === x.id) delete db.sessions[j]; });
    db.utilisateurs = db.utilisateurs.filter(function (y) { return y.id !== x.id; });
    journaliser(req, 'Membre supprimé : ' + nom(x));
    return { ok: true };
  });

  /* ---------- Groupes ---------- */
  route('GET', '/groupes', function (req) {
    connecte(req);
    return db.groupes.map(function (g) { return { id: g.id, nom: g.nom, description: g.description, nb_membres: db.utilisateurs.filter(function (x) { return x.statut === 'actif' && x.groupes.indexOf(g.id) !== -1; }).length }; });
  });
  function validerGroupe(d, id) {
    var n = texte(d.nom);
    valider({ nom: !n ? 'Le nom est obligatoire.' : (db.groupes.some(function (g) { return g.nom.toLowerCase() === n.toLowerCase() && g.id !== id; }) ? 'Ce groupe existe déjà.' : '') });
  }
  route('POST', '/groupes', function (req) { exiger(req, 'membres'); validerGroupe(req.donnees, null); var g = { id: nid(db.groupes), nom: texte(req.donnees.nom), description: texte(req.donnees.description) }; db.groupes.push(g); journaliser(req, 'Groupe créé : ' + g.nom); return g; });
  route('PUT', '/groupes/:id', function (req) { exiger(req, 'membres'); var g = trouver(db.groupes, req.params.id, 'Groupe'); validerGroupe(req.donnees, g.id); g.nom = texte(req.donnees.nom); g.description = texte(req.donnees.description); journaliser(req, 'Groupe modifié : ' + g.nom); return g; });
  route('DELETE', '/groupes/:id', function (req) {
    exiger(req, 'membres');
    var g = trouver(db.groupes, req.params.id, 'Groupe');
    db.groupes = db.groupes.filter(function (x) { return x.id !== g.id; });
    db.utilisateurs.forEach(function (x) { x.groupes = x.groupes.filter(function (id) { return id !== g.id; }); });
    journaliser(req, 'Groupe supprimé : ' + g.nom);
    return { ok: true };
  });

  /* ---------- Cotisations ---------- */
  function repCotisation(c) {
    var liste = concernes(c), encaisse = 0, payes = 0;
    liste.forEach(function (m) { var p = paye(m.id, c.id); encaisse += Math.min(p, c.montant); if (p >= c.montant) payes += 1; });
    var act = c.activite_id ? db.activites.filter(function (a) { return a.id === c.activite_id; })[0] : null;
    return { id: c.id, libelle: c.libelle, montant: c.montant, echeance: c.echeance, periode: c.periode, activite_id: c.activite_id, activite_titre: act ? act.titre : null,
      nb_concernes: liste.length, nb_payes: payes, attendu: c.montant * liste.length, encaisse: encaisse, taux: liste.length ? Math.round(encaisse / (c.montant * liste.length) * 100) : 0 };
  }
  route('GET', '/cotisations', function (req) { exiger(req, 'finances'); return db.cotisations.slice().sort(function (a, b) { return a.echeance < b.echeance ? 1 : -1; }).map(repCotisation); });
  function validerCotisation(d) {
    valider({
      libelle: !texte(d.libelle) ? 'Le libellé est obligatoire.' : '',
      montant: !(Number(d.montant) > 0) ? 'Le montant doit être supérieur à 0.' : '',
      echeance: !d.echeance ? 'La date limite est obligatoire.' : ''
    });
  }
  route('POST', '/cotisations', function (req) {
    exiger(req, 'finances');
    var d = req.donnees;
    validerCotisation(d);
    var c = { id: nid(db.cotisations), libelle: texte(d.libelle), montant: Number(d.montant), echeance: d.echeance, periode: texte(d.periode) || texte(d.libelle), activite_id: d.activite_id ? Number(d.activite_id) : null };
    db.cotisations.push(c);
    if (c.activite_id) { var a = db.activites.filter(function (x) { return x.id === c.activite_id; })[0]; if (a) a.cotisation_id = c.id; }
    // Prévenir seulement les membres concernés : tous les actifs, ou les inscrits de l'activité
    var texteCot = u.formatMontant(c.montant, db.parametres.devise) + ' avant le ' + u.formatDate(c.echeance);
    if (c.activite_id) concernes(c).forEach(function (m) { notifier({ type: 'membre', id: m.id }, 'Nouvelle cotisation : ' + c.libelle, texteCot, '#/cotisations'); });
    else notifier({ type: 'tous' }, 'Nouvelle cotisation : ' + c.libelle, texteCot, '#/cotisations');
    journaliser(req, 'Cotisation créée : ' + c.libelle);
    return repCotisation(c);
  });
  route('PUT', '/cotisations/:id', function (req) {
    exiger(req, 'finances');
    var c = trouver(db.cotisations, req.params.id, 'Cotisation'), d = req.donnees;
    validerCotisation(d);
    c.libelle = texte(d.libelle); c.montant = Number(d.montant); c.echeance = d.echeance; c.periode = texte(d.periode) || c.libelle;
    journaliser(req, 'Cotisation modifiée : ' + c.libelle);
    return repCotisation(c);
  });
  route('DELETE', '/cotisations/:id', function (req) {
    exiger(req, 'finances');
    var c = trouver(db.cotisations, req.params.id, 'Cotisation');
    if (db.paiements.some(function (p) { return p.cotisation_id === c.id; })) erreur(409, 'Des paiements existent pour cette cotisation : suppression impossible.');
    db.cotisations = db.cotisations.filter(function (x) { return x.id !== c.id; });
    db.activites.forEach(function (a) { if (a.cotisation_id === c.id) a.cotisation_id = null; });
    journaliser(req, 'Cotisation supprimée : ' + c.libelle);
    return { ok: true };
  });

  /* ---------- Paiements ---------- */
  route('GET', '/paiements', function (req) {
    exiger(req, 'finances');
    var f = req.donnees || {};
    return db.paiements.filter(function (p) {
      return (!f.membre_id || p.membre_id === Number(f.membre_id)) && (!f.cotisation_id || p.cotisation_id === Number(f.cotisation_id));
    }).sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : b.id - a.id); }).map(repPaiement);
  });
  route('POST', '/paiements', function (req) {
    var moi = exiger(req, 'finances'), d = req.donnees;
    var x = trouver(db.utilisateurs, d.membre_id, 'Membre');
    var c = trouver(db.cotisations, d.cotisation_id, 'Cotisation');
    var s = concernes(c).some(function (m) { return m.id === x.id; }) ? situation(c, x) : null;
    var montant = Number(d.montant);
    valider({
      cotisation_id: !s ? 'Ce membre n’est pas concerné par cette cotisation.' : '',
      montant: !(montant > 0) ? 'Montant invalide.' : (s && montant > s.reste ? 'Le montant dépasse le reste à payer (' + u.formatMontant(s.reste, db.parametres.devise) + ').' : ''),
      mode: C.MODES_PAIEMENT.indexOf(d.mode) === -1 ? 'Choisissez un mode de paiement.' : '',
      date: !d.date ? 'La date est obligatoire.' : (d.date > u.aujourdhui() ? 'La date ne peut pas être dans le futur.' : '')
    });
    var pmt = { id: nid(db.paiements), membre_id: x.id, membre_nom: nom(x), cotisation_id: c.id, montant: montant, mode: d.mode, date: d.date, reference: texte(d.reference),
      numero_recu: 'REC-' + d.date.slice(0, 4) + '-' + String(db.prochain_recu++).padStart(4, '0'), enregistre_par: nom(moi) };
    db.paiements.push(pmt);
    notifier({ type: 'membre', id: x.id }, 'Paiement enregistré', u.formatMontant(montant, db.parametres.devise) + ' pour « ' + c.libelle + ' ». Votre reçu est disponible.', '#/cotisations');
    journaliser(req, 'Paiement enregistré : ' + nom(x) + ', ' + c.libelle + ' (' + u.formatMontant(montant, db.parametres.devise) + ')');
    return repPaiement(pmt);
  });
  route('DELETE', '/paiements/:id', function (req) {
    exiger(req, 'finances');
    var pmt = trouver(db.paiements, req.params.id, 'Paiement');
    db.paiements = db.paiements.filter(function (p) { return p.id !== pmt.id; });
    journaliser(req, 'Paiement annulé : ' + pmt.numero_recu + ' (' + pmt.membre_nom + ', ' + u.formatMontant(pmt.montant, db.parametres.devise) + ')');
    return { ok: true };
  });
  route('GET', '/impayes', function (req) { exiger(req, 'finances'); return listeImpayes(); });
  route('POST', '/relances', function (req) {
    var moi = exiger(req, 'finances');
    var elements = req.donnees.elements || [];
    if (!elements.length) erreur(422, 'Aucun impayé sélectionné.');
    var imp = listeImpayes(), n = 0;
    elements.forEach(function (e) {
      var i = imp.filter(function (x) { return x.membre_id === Number(e.membre_id) && x.cotisation_id === Number(e.cotisation_id); })[0];
      if (!i) return;
      notifier({ type: 'membre', id: i.membre_id }, 'Rappel : ' + i.libelle, 'Reste à payer : ' + u.formatMontant(i.reste, db.parametres.devise) + ' (date limite : ' + u.formatDate(i.echeance) + ').', '#/cotisations');
      n += 1;
    });
    db.envois.unshift({ id: nid(db.envois), canal: req.donnees.canal || 'notification', cible: { type: 'impayes' }, cible_libelle: n + ' relance(s) de cotisation', sujet: 'Relance', message: 'Rappel automatique des sommes restant à payer.', date: u.maintenant(), auteur: nom(moi), nb_destinataires: n });
    journaliser(req, 'Relances envoyées : ' + n);
    return { envoyees: n };
  });

  /* ---------- Caisse (recettes et dépenses) ---------- */
  route('GET', '/operations', function (req) {
    exiger(req, 'finances');
    var type = req.donnees && req.donnees.type;
    return db.operations.filter(function (o) { return !type || o.type === type; }).sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  });
  function validerOperation(d) {
    valider({
      type: ['recette', 'depense'].indexOf(d.type) === -1 ? 'Type invalide.' : '',
      libelle: !texte(d.libelle) ? 'Le libellé est obligatoire.' : '',
      montant: !(Number(d.montant) > 0) ? 'Le montant doit être supérieur à 0.' : '',
      date: !d.date ? 'La date est obligatoire.' : (d.date > u.aujourdhui() ? 'La date ne peut pas être dans le futur.' : '')
    });
  }
  route('POST', '/operations', function (req) {
    exiger(req, 'finances');
    var d = req.donnees; validerOperation(d);
    var o = { id: nid(db.operations), type: d.type, libelle: texte(d.libelle), montant: Number(d.montant), date: d.date, categorie: texte(d.categorie) || 'Autre', reference: texte(d.reference) };
    db.operations.push(o);
    journaliser(req, (o.type === 'recette' ? 'Recette' : 'Dépense') + ' ajoutée : ' + o.libelle + ' (' + u.formatMontant(o.montant, db.parametres.devise) + ')');
    return o;
  });
  route('PUT', '/operations/:id', function (req) {
    exiger(req, 'finances');
    var o = trouver(db.operations, req.params.id, 'Opération'), d = req.donnees; validerOperation(d);
    o.type = d.type; o.libelle = texte(d.libelle); o.montant = Number(d.montant); o.date = d.date; o.categorie = texte(d.categorie) || 'Autre'; o.reference = texte(d.reference);
    journaliser(req, 'Opération modifiée : ' + o.libelle);
    return o;
  });
  route('DELETE', '/operations/:id', function (req) {
    exiger(req, 'finances');
    var o = trouver(db.operations, req.params.id, 'Opération');
    db.operations = db.operations.filter(function (x) { return x.id !== o.id; });
    journaliser(req, 'Opération supprimée : ' + o.libelle + ' (' + u.formatMontant(o.montant, db.parametres.devise) + ')');
    return { ok: true };
  });
  route('GET', '/finances/bilan', function (req) {
    exiger(req, 'finances');
    var annee = String((req.donnees && req.donnees.annee) || new Date().getFullYear());
    var cles = []; for (var i = 1; i <= 12; i++) cles.push(annee + '-' + String(i).padStart(2, '0'));
    var mois = parMois(cles);
    var dansAnnee = function (x) { return x.date.slice(0, 4) === annee; };
    var categories = function (type) {
      var t = {};
      db.operations.filter(function (o) { return o.type === type && dansAnnee(o); }).forEach(function (o) { t[o.categorie] = (t[o.categorie] || 0) + o.montant; });
      if (type === 'recette') { var cot = db.paiements.filter(dansAnnee).reduce(function (s, p) { return s + p.montant; }, 0); if (cot) t['Cotisations'] = cot; }
      return Object.keys(t).map(function (k) { return { categorie: k, montant: t[k] }; }).sort(function (a, b) { return b.montant - a.montant; });
    };
    var annees = {};
    db.paiements.concat(db.operations).forEach(function (x) { annees[x.date.slice(0, 4)] = true; });
    annees[String(new Date().getFullYear())] = true;
    return {
      annee: annee, annees_disponibles: Object.keys(annees).sort().reverse(), mois: mois,
      total: { recettes: totalRecettes(dansAnnee), depenses: totalDepenses(dansAnnee), solde: totalRecettes(dansAnnee) - totalDepenses(dansAnnee) },
      recettes_par_categorie: categories('recette'), depenses_par_categorie: categories('depense')
    };
  });

  /* ---------- Réunions, comptes rendus, documents, tâches ---------- */
  function validerReunion(d, creation) {
    valider({
      titre: !texte(d.titre) ? 'Le titre est obligatoire.' : '',
      date: !d.date ? 'La date est obligatoire.' : (creation && u.estPassee(d.date) ? 'La date doit être aujourd’hui ou plus tard.' : ''),
      lieu: !texte(d.lieu) ? 'Le lieu est obligatoire.' : ''
    });
  }
  function convoquer(r) {
    r.convoquee_le = u.maintenant();
    notifier({ type: r.cible === 'bureau' ? 'bureau' : 'tous' }, 'Convocation : ' + r.titre, u.formatDate(r.date, 'long') + (r.heure ? ' à ' + u.formatHeure(r.heure) : '') + ' · ' + r.lieu, '#/informations?onglet=reunions');
  }
  route('POST', '/reunions', function (req) {
    exiger(req, 'reunions');
    var d = req.donnees; validerReunion(d, true);
    var r = { id: nid(db.reunions), titre: texte(d.titre), date: d.date, heure: d.heure || '', lieu: texte(d.lieu), ordre_du_jour: texte(d.ordre_du_jour), cible: d.cible === 'bureau' ? 'bureau' : 'tous', convoquee_le: null };
    db.reunions.push(r);
    if (d.convoquer !== false) convoquer(r);
    journaliser(req, 'Réunion planifiée : ' + r.titre + (r.convoquee_le ? ' (convocations envoyées)' : ''));
    return r;
  });
  route('PUT', '/reunions/:id', function (req) {
    exiger(req, 'reunions');
    var r = trouver(db.reunions, req.params.id, 'Réunion'), d = req.donnees; validerReunion(d, false);
    r.titre = texte(d.titre); r.date = d.date; r.heure = d.heure || ''; r.lieu = texte(d.lieu); r.ordre_du_jour = texte(d.ordre_du_jour); r.cible = d.cible === 'bureau' ? 'bureau' : 'tous';
    journaliser(req, 'Réunion modifiée : ' + r.titre);
    return r;
  });
  route('DELETE', '/reunions/:id', function (req) {
    exiger(req, 'reunions');
    var r = trouver(db.reunions, req.params.id, 'Réunion');
    db.reunions = db.reunions.filter(function (x) { return x.id !== r.id; });
    db.comptes_rendus.forEach(function (c) { if (c.reunion_id === r.id) c.reunion_id = null; });
    journaliser(req, 'Réunion supprimée : ' + r.titre);
    return { ok: true };
  });
  route('POST', '/reunions/:id/convoquer', function (req) {
    exiger(req, 'reunions');
    var r = trouver(db.reunions, req.params.id, 'Réunion');
    convoquer(r);
    journaliser(req, 'Convocations envoyées : ' + r.titre);
    return r;
  });
  function validerCR(d) {
    valider({ titre: !texte(d.titre) ? 'Le titre est obligatoire.' : '', date: !d.date ? 'La date est obligatoire.' : '', contenu: texte(d.contenu).length < 10 ? 'Rédigez le compte rendu (10 caractères minimum).' : '' });
  }
  route('POST', '/comptes-rendus', function (req) {
    exiger(req, 'reunions');
    var d = req.donnees; validerCR(d);
    var c = { id: nid(db.comptes_rendus), reunion_id: d.reunion_id ? Number(d.reunion_id) : null, titre: texte(d.titre), date: d.date, contenu: texte(d.contenu), publie_le: u.maintenant() };
    db.comptes_rendus.push(c);
    notifier({ type: 'tous' }, 'Compte rendu publié', c.titre, '#/informations?onglet=comptes-rendus');
    journaliser(req, 'Compte rendu publié : ' + c.titre);
    return c;
  });
  route('PUT', '/comptes-rendus/:id', function (req) {
    exiger(req, 'reunions');
    var c = trouver(db.comptes_rendus, req.params.id, 'Compte rendu'), d = req.donnees; validerCR(d);
    c.titre = texte(d.titre); c.date = d.date; c.contenu = texte(d.contenu); c.reunion_id = d.reunion_id ? Number(d.reunion_id) : null;
    journaliser(req, 'Compte rendu modifié : ' + c.titre);
    return c;
  });
  route('DELETE', '/comptes-rendus/:id', function (req) {
    exiger(req, 'reunions');
    var c = trouver(db.comptes_rendus, req.params.id, 'Compte rendu');
    db.comptes_rendus = db.comptes_rendus.filter(function (x) { return x.id !== c.id; });
    journaliser(req, 'Compte rendu supprimé : ' + c.titre);
    return { ok: true };
  });
  route('POST', '/documents', async function (req) {
    exiger(req, 'reunions');
    var d = req.donnees, f = d.fichier;
    valider({ fichier: !f || !f.name ? 'Choisissez un fichier.' : (f.size > 5 * 1048576 ? '5 Mo maximum.' : ''), nom: !texte(d.nom) ? 'Donnez un nom au document.' : '' });
    var extension = (f.name.split('.').pop() || '').toUpperCase();
    var doc = { id: nid(db.documents), nom: texte(d.nom), categorie: texte(d.categorie) || 'Autre', type: extension, taille: f.size, date: u.aujourdhui(), url: null };
    if (f.size <= 400 * 1024) doc.url = await u.lireDataURL(f);      // DÉMO : petits fichiers seulement (mémoire du navigateur limitée)
    else doc.note_demo = 'Fichier trop lourd pour la démo : seules les informations sont gardées.';
    db.documents.push(doc);
    journaliser(req, 'Document archivé : ' + doc.nom);
    return doc;
  });
  route('DELETE', '/documents/:id', function (req) {
    exiger(req, 'reunions');
    var doc = trouver(db.documents, req.params.id, 'Document');
    db.documents = db.documents.filter(function (x) { return x.id !== doc.id; });
    journaliser(req, 'Document supprimé : ' + doc.nom);
    return { ok: true };
  });
  function repTache(t) {
    var r = t.responsable_id ? db.utilisateurs.filter(function (x) { return x.id === t.responsable_id; })[0] : null;
    var o = u.copie(t); o.responsable_nom = r ? nom(r) : 'Non attribuée'; return o;
  }
  route('GET', '/taches', function (req) { exiger(req, 'reunions'); return db.taches.slice().sort(function (a, b) { return (a.fait - b.fait) || (a.echeance < b.echeance ? -1 : 1); }).map(repTache); });
  route('POST', '/taches', function (req) {
    exiger(req, 'reunions');
    var d = req.donnees;
    valider({ titre: !texte(d.titre) ? 'Décrivez la tâche.' : '', responsable_id: !d.responsable_id ? 'Choisissez un responsable.' : '' });
    var t = { id: nid(db.taches), titre: texte(d.titre), responsable_id: Number(d.responsable_id), echeance: d.echeance || null, fait: false, reunion_id: d.reunion_id ? Number(d.reunion_id) : null };
    db.taches.push(t);
    notifier({ type: 'membre', id: t.responsable_id }, 'Nouvelle tâche pour vous', t.titre + (t.echeance ? ' (avant le ' + u.formatDate(t.echeance) + ')' : ''), '');
    journaliser(req, 'Tâche assignée : ' + t.titre);
    return repTache(t);
  });
  route('PUT', '/taches/:id', function (req) {
    exiger(req, 'reunions');
    var t = trouver(db.taches, req.params.id, 'Tâche'), d = req.donnees;
    if (d.titre !== undefined) t.titre = texte(d.titre) || t.titre;
    if (d.responsable_id !== undefined) t.responsable_id = d.responsable_id ? Number(d.responsable_id) : null;
    if (d.echeance !== undefined) t.echeance = d.echeance || null;
    if (d.fait !== undefined) t.fait = !!d.fait;
    journaliser(req, 'Tâche ' + (t.fait ? 'terminée' : 'modifiée') + ' : ' + t.titre);
    return repTache(t);
  });
  route('DELETE', '/taches/:id', function (req) { exiger(req, 'reunions'); var t = trouver(db.taches, req.params.id, 'Tâche'); db.taches = db.taches.filter(function (x) { return x.id !== t.id; }); journaliser(req, 'Tâche supprimée : ' + t.titre); return { ok: true }; });

  /* ---------- Communication ---------- */
  function validerAnnonce(d) { valider({ titre: !texte(d.titre) ? 'Le titre est obligatoire.' : '', texte: texte(d.texte).length < 10 ? 'Le texte est trop court (10 caractères minimum).' : '' }); }
  route('POST', '/annonces', function (req) {
    var moi = exiger(req, 'communication'), d = req.donnees; validerAnnonce(d);
    var a = { id: nid(db.annonces), titre: texte(d.titre), texte: texte(d.texte), date: u.maintenant(), publique: !!d.publique, auteur: nom(moi) };
    db.annonces.push(a);
    if (d.notifier !== false) notifier({ type: 'tous' }, 'Annonce : ' + a.titre, u.tronquer(a.texte, 100), '#/informations');
    journaliser(req, 'Annonce publiée : ' + a.titre);
    return a;
  });
  route('PUT', '/annonces/:id', function (req) {
    exiger(req, 'communication');
    var a = trouver(db.annonces, req.params.id, 'Annonce'), d = req.donnees; validerAnnonce(d);
    a.titre = texte(d.titre); a.texte = texte(d.texte); a.publique = !!d.publique;
    journaliser(req, 'Annonce modifiée : ' + a.titre);
    return a;
  });
  route('DELETE', '/annonces/:id', function (req) { exiger(req, 'communication'); var a = trouver(db.annonces, req.params.id, 'Annonce'); db.annonces = db.annonces.filter(function (x) { return x.id !== a.id; }); journaliser(req, 'Annonce supprimée : ' + a.titre); return { ok: true }; });
  route('GET', '/envois', function (req) { exiger(req, 'communication'); return db.envois.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; }); });
  // Envoi groupé. Le vrai backend envoie réellement les e-mails / SMS (Brevo, Orange SMS API...).
  // Ici : copie dans les notifications du site + historique.
  route('POST', '/envois', function (req) {
    var moi = exiger(req, 'communication'), d = req.donnees, cible = d.cible || { type: 'tous' };
    valider({
      canal: !C.CANAUX.some(function (c) { return c.id === d.canal; }) ? 'Choisissez un canal.' : '',
      message: texte(d.message).length < 5 ? 'Le message est trop court.' : (d.canal === 'sms' && texte(d.message).length > 480 ? 'SMS : 480 caractères maximum (3 SMS).' : ''),
      sujet: d.canal === 'email' && !texte(d.sujet) ? 'Le sujet est obligatoire pour un e-mail.' : ''
    });
    var liste = destinataires(cible);
    if (!liste.length) erreur(422, 'Aucun destinataire ne correspond à ce choix.');
    var titre = texte(d.sujet) || 'Message du bureau';
    if (cible.type === 'impayes') liste.forEach(function (x) { notifier({ type: 'membre', id: x.id }, titre, texte(d.message), ''); });
    else notifier({ type: cible.type, id: cible.id ? Number(cible.id) : undefined }, titre, texte(d.message), '');
    var e = { id: nid(db.envois), canal: d.canal, cible: cible, cible_libelle: libelleCible(cible), sujet: texte(d.sujet), message: texte(d.message), date: u.maintenant(), auteur: nom(moi), nb_destinataires: liste.length };
    db.envois.push(e);
    journaliser(req, 'Envoi (' + d.canal + ') à ' + e.cible_libelle + ' : ' + liste.length + ' destinataire(s)');
    return e;
  });

  /* ---------- Comptes et droits ---------- */
  route('GET', '/comptes', function (req) {
    exiger(req, 'administration');
    return db.utilisateurs.filter(function (x) { return x.role === 'admin' || x.permissions.length; })
      .map(function (x) { return { id: x.id, nom: x.nom, prenoms: x.prenoms, email: x.email, role: x.role, poste: x.poste, statut: x.statut, photo: x.photo, permissions: x.permissions }; });
  });
  route('POST', '/comptes', function (req) {
    exiger(req, 'administration');
    var d = req.donnees, email = texte(d.email).toLowerCase();
    valider({
      nom: !texte(d.nom) ? 'Le nom est obligatoire.' : '',
      email: !u.emailValide(email) ? 'Adresse e-mail invalide.' : (db.utilisateurs.some(function (y) { return y.email === email; }) ? 'Cette adresse e-mail est déjà utilisée.' : ''),
      mot_de_passe: String(d.mot_de_passe || '').length < C.MOT_DE_PASSE_MIN ? 'Au moins ' + C.MOT_DE_PASSE_MIN + ' caractères.' : '',
      permissions: !(d.permissions || []).length ? 'Cochez au moins un droit.' : ''
    });
    var x = { id: nid(db.utilisateurs), numero: null, nom: texte(d.nom), prenoms: texte(d.prenoms), email: email, telephone: texte(d.telephone), mot_de_passe: d.mot_de_passe, role: 'admin', poste: null, statut: 'actif',
      date_adhesion: u.aujourdhui(), date_demande: null, groupes: [], permissions: d.permissions, photo: null, motivation: '', preferences: { rappels_email: true, rappels_sms: false } };
    db.utilisateurs.push(x);
    journaliser(req, 'Compte administrateur créé : ' + nom(x));
    return repUtilisateur(x);
  });
  // Nouveau mot de passe provisoire (mêmes garde-fous que le vrai backend)
  function nouveauProvisoire(req, moi, x) {
    if (x.id === moi.id) erreur(409, 'Pour votre propre compte, utilisez Mon profil › Sécurité.');
    if ((x.role === 'admin' || x.permissions.length) && !aPerm(moi, 'administration')) erreur(403, 'Seul un administrateur peut réinitialiser le mot de passe d’un membre du bureau.');
    var temporaire = 'Bienvenue' + Math.floor(10000000 + Math.random() * 90000000);
    x.mot_de_passe = temporaire;
    journaliser(req, 'Nouveau mot de passe provisoire : ' + nom(x));
    return { message: 'Nouveau mot de passe provisoire créé.', mot_de_passe_temporaire: temporaire };
  }
  route('POST', '/membres/:id/mot-de-passe', function (req) {
    var moi = exiger(req, 'membres');
    var x = trouver(db.utilisateurs, req.params.id, 'Membre');
    if (x.role !== 'membre') erreur(403, 'Les comptes administrateurs se gèrent dans Administration.');
    return nouveauProvisoire(req, moi, x);
  });
  route('POST', '/comptes/:id/mot-de-passe', function (req) {
    var moi = exiger(req, 'administration');
    return nouveauProvisoire(req, moi, trouver(db.utilisateurs, req.params.id, 'Compte'));
  });
  route('PUT', '/comptes/:id/permissions', function (req) {
    var moi = exiger(req, 'administration');
    var x = trouver(db.utilisateurs, req.params.id, 'Compte');
    var perms = (req.donnees.permissions || []).filter(function (p) { return C.PERMISSIONS.some(function (q) { return q.id === p; }); });
    if (x.id === moi.id && perms.indexOf('administration') === -1) erreur(409, 'Vous ne pouvez pas retirer votre propre droit « Administration ».');
    if (x.role === 'admin' && !perms.length) erreur(409, 'Un compte administrateur doit garder au moins un droit.');
    verifierDernierAdmin(x, perms);
    x.permissions = perms;
    journaliser(req, 'Droits de ' + nom(x) + ' : ' + (perms.join(', ') || 'aucun'));
    return repUtilisateur(x);
  });
  route('DELETE', '/comptes/:id', function (req) {
    var moi = exiger(req, 'administration');
    var x = trouver(db.utilisateurs, req.params.id, 'Compte');
    if (x.id === moi.id) erreur(409, 'Vous ne pouvez pas supprimer votre propre compte.');
    if (x.role !== 'admin') erreur(409, 'Pour un membre du bureau, retirez ses droits au lieu de supprimer son compte.');
    verifierDernierAdmin(x, []);
    db.utilisateurs = db.utilisateurs.filter(function (y) { return y.id !== x.id; });
    journaliser(req, 'Compte administrateur supprimé : ' + nom(x));
    return { ok: true };
  });

  /* ---------- Paramètres ---------- */
  route('PUT', '/parametres', function (req) {
    exiger(req, 'administration');
    var d = req.donnees;
    valider({
      nom: !texte(d.nom) ? 'Le nom est obligatoire.' : (texte(d.nom).length > 40 ? '40 caractères maximum.' : ''),
      devise: !texte(d.devise) ? 'La devise est obligatoire.' : (texte(d.devise).length > 6 ? '6 caractères maximum.' : ''),
      email: d.email && !u.emailValide(d.email) ? 'Adresse e-mail invalide.' : ''
    });
    ['nom', 'sigle', 'slogan', 'mission', 'devise', 'annee', 'email', 'telephone', 'adresse'].forEach(function (k) { if (d[k] !== undefined) db.parametres[k] = texte(d[k]); });
    journaliser(req, 'Paramètres modifiés');
    return db.parametres;
  });
  route('POST', '/parametres/logo', async function (req) {
    exiger(req, 'administration');
    var f = req.donnees.logo;
    if (!f || !f.type || f.type.indexOf('image/') !== 0) erreur(422, 'Choisissez une image (PNG ou JPG).', { logo: 'Format non accepté.' });
    db.parametres.logo = await u.lireDataURL(f);
    journaliser(req, 'Logo modifié');
    return db.parametres;
  });
  route('DELETE', '/parametres/logo', function (req) { exiger(req, 'administration'); db.parametres.logo = null; journaliser(req, 'Logo supprimé'); return db.parametres; });

  /* ---------- Sauvegardes et journal ---------- */
  function instantane() {
    var copieDb = u.copie(db);
    delete copieDb.sauvegardes; delete copieDb.sessions; delete copieDb.tentatives; delete copieDb.reinitialisations;
    return copieDb;
  }
  route('GET', '/sauvegardes', function (req) { exiger(req, 'administration'); return db.sauvegardes.map(function (s) { return { id: s.id, date: s.date, auteur: s.auteur, taille: s.taille }; }); });
  route('POST', '/sauvegardes', function (req) {
    var moi = exiger(req, 'administration');
    var contenu = instantane(), texteJson = JSON.stringify(contenu);
    var s = { id: nid(db.sauvegardes), date: u.maintenant(), auteur: nom(moi), taille: texteJson.length, contenu: contenu };
    db.sauvegardes.unshift(s);
    if (db.sauvegardes.length > 3) db.sauvegardes.length = 3;                  // DÉMO : on garde les 3 dernières
    journaliser(req, 'Sauvegarde effectuée');
    return { id: s.id, date: s.date, auteur: s.auteur, taille: s.taille };
  });
  route('POST', '/sauvegardes/:id/restaurer', function (req) {
    exiger(req, 'administration');
    var s = trouver(db.sauvegardes, req.params.id, 'Sauvegarde');
    var garder = { sauvegardes: db.sauvegardes, sessions: db.sessions, tentatives: {}, reinitialisations: {} };
    db = Object.assign(u.copie(s.contenu), garder);
    journaliser(req, 'Restauration de la sauvegarde du ' + u.formatDateHeure(s.date));
    return { ok: true };
  });
  route('GET', '/sauvegardes/:id/telecharger', function (req) { exiger(req, 'administration'); return trouver(db.sauvegardes, req.params.id, 'Sauvegarde').contenu; });
  route('GET', '/journal', function (req) {
    exiger(req, 'administration');
    var q = texte(req.donnees && req.donnees.q).toLowerCase();
    return db.journal.filter(function (j) { return !q || (j.auteur + ' ' + j.action).toLowerCase().indexOf(q) !== -1; }).slice(0, 200);
  });

  /* ---------- Démo ---------- */
  route('POST', '/demo/reinitialiser', function () { db = LG.mockDonnees.creer(); return { ok: true }; });

  return { traiter: traiter, reinitialiser: function () { db = LG.mockDonnees.creer(); sauver(); } };
})();
