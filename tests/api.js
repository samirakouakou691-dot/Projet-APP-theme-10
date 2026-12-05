// =====================================================================
// Le Grin · tests/api.js
// Test automatique du BACKEND (PHP + MySQL) : appelle les routes de
// docs/API.md avec différents comptes et vérifie les réponses.
// ---------------------------------------------------------------------
// Avant : WampServer démarré + lancer-site.bat ouvert (port 8080).
// Lancement :  cd tests  puis  node api.js
// ATTENTION : la base est RÉINSTALLÉE au début (données de démo).
// =====================================================================
const { execFileSync } = require('child_process');
const path = require('path');

const SITE = process.env.SITE || 'http://localhost:8080/';
const API = SITE + 'api';
const RACINE = path.join(__dirname, '..');
const resultats = [];
let echecs = 0;

// Note une vérification : OK ou ECHEC
function ok(condition, message, detail) {
  resultats.push((condition ? 'OK    ' : 'ECHEC ') + message + (!condition && detail !== undefined ? '  -> ' + JSON.stringify(detail).slice(0, 300) : ''));
  if (!condition) echecs++;
}

// Appel d'une route : renvoie { statut, corps }
async function appel(methode, chemin, { jeton, corps, formulaire } = {}) {
  const options = { method: methode, headers: { Accept: 'application/json' } };
  if (jeton) options.headers.Authorization = 'Bearer ' + jeton;
  if (formulaire) options.body = formulaire;
  else if (corps !== undefined) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(corps); }
  const r = await fetch(API + chemin, options);
  const texte = await r.text();
  let json = null;
  try { json = JSON.parse(texte); } catch (e) { json = texte; }
  return { statut: r.status, corps: json };
}
const get = (c, j) => appel('GET', c, { jeton: j });
const post = (c, corps, j) => appel('POST', c, { jeton: j, corps });
const put = (c, corps, j) => appel('PUT', c, { jeton: j, corps });
const del = (c, j) => appel('DELETE', c, { jeton: j });

async function connexion(email, mdp) {
  const r = await post('/auth/connexion', { email, mot_de_passe: mdp });
  if (r.statut !== 200) throw new Error('Connexion impossible pour ' + email + ' : ' + JSON.stringify(r.corps));
  return r.corps.jeton;
}

// Petite image PNG fabriquée par PHP, pour tester l'envoi de photo et de logo
const PNG = execFileSync('php', ['-r', '$i = imagecreatetruecolor(40, 40); imagefill($i, 0, 0, imagecolorallocate($i, 43, 76, 155)); imagepng($i);']);
const date = (n) => { const d = new Date(Date.now() + n * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

(async () => {
  // 0. Base remise à zéro avec les données de démonstration
  execFileSync('php', [path.join(RACINE, 'backend/outils/installer.php')], { stdio: 'ignore' });

  /* ---------------- 1. Site public ---------------- */
  let r = await get('/public/parametres');
  ok(r.statut === 200 && r.corps.nom === 'Le Grin' && r.corps.devise === 'FCFA', 'Public : paramètres de l’association', r.corps);
  r = await get('/public/accueil');
  ok(r.statut === 200 && r.corps.chiffres.membres === 11 && r.corps.activites.length === 3 && r.corps.annonces.length === 3, 'Public : accueil (11 membres actifs, 3 activités, 3 annonces)', r.corps.chiffres);
  ok(r.corps.bureau && r.corps.bureau[0].poste === 'Président(e)' && r.corps.bureau.length === 5, 'Public : bureau dans l’ordre des postes', r.corps.bureau);
  ok(r.corps.activites[0].date >= date(0) && r.corps.activites.every(a => a.mon_inscription === null && typeof a.publique === 'boolean'), 'Public : activités à venir au bon format');
  r = await get('/public/activites');
  ok(r.corps.a_venir.length === 4 && r.corps.passees.length === 3 && r.corps.passees[0].passee === true, 'Public : 4 activités à venir et 3 passées', r.corps);
  r = await get('/public/verifier/ADH-0002');
  ok(r.statut === 200 && r.corps.valide === true && r.corps.prenoms === 'Koffi', 'Public : carte ADH-0002 valide');
  r = await get('/public/verifier/adh-0004');
  ok(r.statut === 200 && r.corps.valide === false, 'Public : carte d’un membre suspendu = non valide (minuscules acceptées)');
  r = await get('/public/verifier/ADH-9999');
  ok(r.statut === 404, 'Public : carte inconnue = 404');
  r = await post('/public/contact', { nom: 'Jean', email: 'pas-un-email', sujet: '', message: 'court' });
  ok(r.statut === 422 && r.corps.erreurs.email && r.corps.erreurs.sujet && r.corps.erreurs.message, 'Public : contact, erreurs affichées par champ (422)', r.corps);
  r = await post('/public/contact', { nom: 'Jean Visiteur', email: 'jean@exemple.ci', telephone: '0102030405', sujet: 'Question', message: 'Bonjour, comment adhérer à votre association ?' });
  ok(r.statut === 200, 'Public : message de contact envoyé');

  /* ---------------- 2. Connexion et sécurité ---------------- */
  const m1 = (await post('/auth/connexion', { email: 'membre@club.ci', mot_de_passe: 'mauvais' })).corps.message;
  const m2 = (await post('/auth/connexion', { email: 'inconnu@club.ci', mot_de_passe: 'mauvais' })).corps.message;
  ok(m1 === m2 && m1 === 'E-mail ou mot de passe incorrect.', 'Connexion : même message que le compte existe ou non');
  r = await post('/auth/connexion', { email: 'yann@club.ci', mot_de_passe: 'passe1234' });
  ok(r.statut === 403 && /suspendu/.test(r.corps.message), 'Connexion : compte suspendu refusé (403)');
  r = await post('/auth/connexion', { email: 'awa@club.ci', mot_de_passe: 'passe1234' });
  ok(r.statut === 403 && /cours d’examen/.test(r.corps.message), 'Connexion : demande en attente refusée (403)');
  for (let i = 0; i < 5; i++) await post('/auth/connexion', { email: 'jeanmarc@club.ci', mot_de_passe: 'faux' + i });
  r = await post('/auth/connexion', { email: 'jeanmarc@club.ci', mot_de_passe: 'passe1234' });
  ok(r.statut === 429 && /Trop de tentatives/.test(r.corps.message), 'Connexion : verrou de 15 min après 5 échecs (429)', r);
  r = await post('/auth/connexion', { email: 'MEMBRE@club.ci', mot_de_passe: 'membre123' });
  ok(r.statut === 200 && /^[a-f0-9]{64}$/.test(r.corps.jeton) && r.corps.utilisateur.mot_de_passe === undefined, 'Connexion : jeton de 64 caractères, jamais de mot de passe renvoyé');
  const aya = r.corps.jeton;
  ok(r.corps.utilisateur.groupes[0] === 1 && r.corps.utilisateur.preferences.rappels_email === true, 'Connexion : utilisateur complet (groupes, préférences)', r.corps.utilisateur);
  r = await get('/auth/moi');
  ok(r.statut === 401, 'Sécurité : sans jeton = 401');
  r = await get('/auth/moi', 'a'.repeat(64));
  ok(r.statut === 401, 'Sécurité : faux jeton = 401');
  const admin = await connexion('admin@club.ci', 'admin123');
  const mariam = await connexion('mariam@club.ci', 'mariam123');
  const esther = await connexion('esther@club.ci', 'passe1234');
  const koffi = await connexion('koffi@club.ci', 'koffi1234');
  const grace = await connexion('grace@club.ci', 'passe1234');

  /* ---------------- 3. Droits ---------------- */
  ok((await get('/membres', aya)).statut === 403, 'Droits : un membre ne voit pas la liste des membres (403)');
  ok((await get('/admin/tableau-de-bord', aya)).statut === 403, 'Droits : un membre n’a pas le tableau de bord (403)');
  ok((await get('/membres', mariam)).statut === 403, 'Droits : la trésorière n’a pas la rubrique Membres (403)');
  ok((await get('/cotisations', mariam)).statut === 200, 'Droits : la trésorière a les Finances');
  ok((await get('/journal', koffi)).statut === 403, 'Droits : le secrétaire n’a pas l’Administration (403)');
  ok((await get('/moi/cotisations', admin)).statut === 403, 'Droits : l’administrateur technique n’a pas de cotisations (403)');
  ok((await post('/activites', { titre: 'x' }, mariam)).statut === 403, 'Droits : la trésorière ne crée pas d’activité (403)');

  /* ---------------- 4. Espace membre : cotisations et paiement ---------------- */
  r = await get('/moi/cotisations', aya);
  const annuelle = r.corps.find(c => c.id === 1), sortie = r.corps.find(c => c.id === 3);
  ok(annuelle && annuelle.etat === 'paye' && sortie && sortie.reste === 3000 && sortie.etat === 'a_payer' && !r.corps.find(c => c.id === 2), 'Membre : cotisations dues (annuelle payée, sortie 3 000, pas l’atelier CV)', r.corps);
  r = await post('/moi/paiements', { cotisation_id: 3, montant: 5000, operateur: 'Orange Money', telephone: '0700000001' }, aya);
  ok(r.statut === 422 && /dépasse le reste/.test(r.corps.erreurs.montant), 'Membre : paiement supérieur au reste refusé (422)', r.corps);
  r = await post('/moi/paiements', { cotisation_id: 3, montant: 1000, operateur: 'Banque X', telephone: '12' }, aya);
  ok(r.statut === 422 && r.corps.erreurs.operateur && r.corps.erreurs.telephone, 'Membre : opérateur et téléphone contrôlés (422)');
  r = await post('/moi/paiements', { cotisation_id: 2, montant: 1000, operateur: 'Wave', telephone: '0700000001' }, aya);
  ok(r.statut === 403, 'Membre : payer une cotisation qui ne me concerne pas = 403');
  r = await post('/moi/paiements', { cotisation_id: 3, montant: 1000, operateur: 'Wave', telephone: '07 00 00 00 01' }, aya);
  ok(r.statut === 200 && r.corps.statut === 'valide' && /^REC-\d{4}-0012$/.test(r.corps.paiement.numero_recu) && r.corps.paiement.cotisation_libelle.includes('Grand-Bassam'), 'Membre : paiement Mobile Money validé, reçu REC-AAAA-0012', r.corps);
  r = await get('/moi/cotisations', aya);
  ok(r.corps.find(c => c.id === 3).reste === 2000 && r.corps.find(c => c.id === 3).etat === 'partiel', 'Membre : reste à payer 2 000, état « partiel »');
  r = await get('/moi/paiements', aya);
  ok(r.corps.length === 2 && r.corps[0].montant === 1000, 'Membre : mes reçus, le plus récent d’abord');

  /* ---------------- 5. Activités côté membre ---------------- */
  r = await get('/activites?periode=a_venir', aya);
  ok(r.corps.length === 4 && r.corps.every(a => !a.passee), 'Activités : 4 à venir pour le membre');
  r = await post('/activites/7/inscription', undefined, aya);
  ok(r.statut === 200 && r.corps.nb_inscrits === 1 && r.corps.mon_inscription && r.corps.mon_inscription.reponse === 'oui', 'Activités : inscription', r.corps);
  ok((await post('/activites/7/inscription', undefined, aya)).statut === 409, 'Activités : double inscription refusée (409)');
  ok((await post('/activites/1/inscription', undefined, aya)).statut === 409, 'Activités : inscription à une activité passée refusée (409)');
  r = await put('/activites/7/reponse', { reponse: 'non', justification: 'Voyage familial' }, aya);
  ok(r.corps.mon_inscription.reponse === 'non' && r.corps.mon_inscription.justification === 'Voyage familial', 'Activités : absence avec motif');
  r = await put('/activites/7/reponse', { reponse: 'oui', justification: 'xx' }, aya);
  ok(r.corps.mon_inscription.justification === '', 'Activités : le motif est effacé quand le membre revient sur « oui »');
  ok((await put('/activites/7/reponse', { reponse: 'peut-être' }, aya)).statut === 422, 'Activités : réponse inconnue refusée (422)');
  ok((await del('/activites/6/inscription', aya)).statut === 409, 'Activités : désinscription refusée après paiement de la participation (409)');
  r = await del('/activites/7/inscription', aya);
  ok(r.statut === 200 && r.corps.nb_inscrits === 0 && r.corps.mon_inscription === null, 'Activités : désinscription');

  /* ---------------- 6. Activités côté bureau ---------------- */
  r = await post('/activites', { titre: 'Tournoi de basket', description: 'Test', date: date(10), heure: '09:00', lieu: 'Gymnase', places: 2, publique: true, montant_participation: 1500 }, grace);
  const basket = r.corps;
  ok(r.statut === 200 && basket.cotisation && basket.cotisation.montant === 1500, 'Activités : création avec participation (cotisation liée créée)', r.corps);
  ok((await post('/activites', { titre: '', date: date(-3), lieu: '', places: 0 }, grace)).statut === 422, 'Activités : champs contrôlés (422)');
  await post('/activites/' + basket.id + '/inscription', undefined, koffi);
  await post('/activites/' + basket.id + '/inscription', undefined, aya);
  r = await post('/activites/' + basket.id + '/inscription', undefined, mariam);
  ok(r.statut === 409 && /plus de place/.test(r.corps.message), 'Activités : plus de place = 409');
  r = await get('/moi/cotisations', koffi);
  ok(r.corps.some(c => c.libelle === 'Participation : Tournoi de basket'), 'Activités : l’inscrit doit la participation');
  r = await get('/moi/cotisations', grace);
  ok(!r.corps.some(c => c.libelle === 'Participation : Tournoi de basket'), 'Activités : un non-inscrit ne la doit pas');
  r = await get('/activites/' + basket.id + '/inscrits', grace);
  ok(r.corps.length === 2 && r.corps[0].nom === 'Traoré', 'Activités : liste des inscrits triée par nom', r.corps);
  ok((await put('/activites/' + basket.id + '/presences', { presences: [] }, grace)).statut === 409, 'Activités : appel impossible avant le jour J (409)');
  r = await put('/activites/' + basket.id, { titre: 'Tournoi de basket', date: date(11), heure: '09:00', lieu: 'Gymnase B', places: 1 }, grace);
  ok(r.statut === 422 && r.corps.erreurs.places, 'Activités : moins de places que d’inscrits refusé (422)');
  r = await put('/activites/' + basket.id, { titre: 'Tournoi de basket', date: date(11), heure: '09:00', lieu: 'Gymnase B', places: 30 }, grace);
  ok(r.statut === 200 && r.corps.lieu === 'Gymnase B' && r.corps.places_restantes === 28, 'Activités : modification');
  r = await get('/notifications', koffi);
  ok(r.corps.some(n => n.titre === 'Changement : Tournoi de basket'), 'Activités : les inscrits sont prévenus du changement');
  r = await put('/activites/3/presences', { presences: [{ membre_id: 7, presence: 'P' }, { membre_id: 9, presence: 'A' }] }, grace);
  ok(r.statut === 200 && r.corps.taux_presence === 80, 'Activités : appel enregistré, taux de présence recalculé (4/5 = 80 %)', r.corps);
  r = await put('/activites/' + basket.id + '/annuler', { motif: 'Gymnase indisponible' }, grace);
  ok(r.corps.statut === 'annulee', 'Activités : annulation');
  r = await get('/moi/cotisations', koffi);
  ok(!r.corps.some(c => c.libelle === 'Participation : Tournoi de basket'), 'Activités : plus de participation due après annulation');
  r = await get('/activites?periode=toutes', aya);
  ok(!r.corps.some(a => a.id === basket.id), 'Activités : les membres ne voient pas les activités annulées');
  ok((await del('/activites/6', grace)).statut === 409, 'Activités : suppression refusée si des paiements y sont liés (409)');
  ok((await del('/activites/' + basket.id, grace)).statut === 200, 'Activités : suppression d’une activité sans paiement');

  /* ---------------- 7. Finances ---------------- */
  r = await get('/cotisations', mariam);
  const annuelleT = r.corps.find(c => c.id === 1);
  ok(annuelleT.nb_concernes === 11 && annuelleT.nb_payes === 8 && annuelleT.attendu === 55000 && annuelleT.encaisse === 42500, 'Finances : cotisation annuelle (11 concernés, 8 payés, 42 500 / 55 000)', annuelleT);
  r = await get('/impayes', mariam);
  ok(r.corps.some(i => i.membre_id === 6 && i.cotisation_id === 1 && i.en_retard) && r.corps.some(i => i.membre_id === 9 && i.reste === 2500), 'Finances : impayés (Ismaël en retard, Fatou reste 2 500)', r.corps);
  r = await post('/paiements', { membre_id: 6, cotisation_id: 1, montant: 5000, mode: 'Espèces', date: date(1), reference: '' }, mariam);
  ok(r.statut === 422 && r.corps.erreurs.date, 'Finances : paiement daté dans le futur refusé (422)');
  r = await post('/paiements', { membre_id: 6, cotisation_id: 3, montant: 1000, mode: 'Espèces', date: date(0) }, mariam);
  ok(r.statut === 422 && r.corps.erreurs.cotisation_id, 'Finances : membre non concerné refusé (422)');
  r = await post('/paiements', { membre_id: 6, cotisation_id: 1, montant: 5000, mode: 'Espèces', date: date(0), reference: 'Reçu papier 12' }, mariam);
  ok(r.statut === 200 && r.corps.enregistre_par === 'Mariam Coulibaly' && r.corps.membre_nom === 'Ismaël Bamba', 'Finances : encaissement par la trésorière', r.corps);
  const pmtIsmael = r.corps;
  r = await get('/impayes', mariam);
  ok(!r.corps.some(i => i.membre_id === 6 && i.cotisation_id === 1), 'Finances : Ismaël sort des impayés');
  r = await get('/paiements?membre_id=6', mariam);
  ok(r.corps.length === 1 && r.corps[0].id === pmtIsmael.id, 'Finances : filtre des paiements par membre');
  ok((await del('/paiements/' + pmtIsmael.id, mariam)).statut === 200, 'Finances : annulation d’un paiement');
  r = await post('/relances', { elements: [{ membre_id: 6, cotisation_id: 1 }, { membre_id: 999, cotisation_id: 1 }], canal: 'sms' }, mariam);
  ok(r.statut === 200 && r.corps.envoyees === 1, 'Finances : relance (un élément inventé est ignoré)', r.corps);
  r = await post('/cotisations', { libelle: 'Tee-shirt du club', montant: 2500, echeance: date(30), periode: '', activite_id: null }, mariam);
  ok(r.statut === 200 && r.corps.nb_concernes === 11 && r.corps.periode === 'Tee-shirt du club', 'Finances : nouvelle cotisation pour tous les actifs', r.corps);
  const teeShirt = r.corps;
  r = await put('/cotisations/' + teeShirt.id, { libelle: 'Tee-shirt du club', montant: 3000, echeance: date(30) }, mariam);
  ok(r.corps.attendu === 33000, 'Finances : modification du montant (attendu recalculé)');
  ok((await del('/cotisations/1', mariam)).statut === 409, 'Finances : cotisation déjà payée non supprimable (409)');
  ok((await del('/cotisations/' + teeShirt.id, mariam)).statut === 200, 'Finances : suppression d’une cotisation sans paiement');
  r = await post('/operations', { type: 'depense', libelle: 'Achat de ballons', montant: 7000, date: date(0), categorie: 'Matériel', reference: 'F-1' }, mariam);
  ok(r.statut === 200 && r.corps.montant === 7000, 'Caisse : dépense ajoutée');
  const op = r.corps;
  ok((await post('/operations', { type: 'cadeau', libelle: '', montant: -5, date: 'hier' }, mariam)).statut === 422, 'Caisse : champs contrôlés (422)');
  r = await put('/operations/' + op.id, { type: 'depense', libelle: 'Achat de ballons', montant: 8000, date: date(0), categorie: 'Matériel' }, mariam);
  ok(r.corps.montant === 8000, 'Caisse : modification');
  ok((await del('/operations/' + op.id, mariam)).statut === 200, 'Caisse : suppression');
  r = await get('/finances/bilan?annee=' + date(0).slice(0, 4), mariam);
  ok(r.statut === 200 && r.corps.mois.length === 12 && r.corps.recettes_par_categorie.some(c => c.categorie === 'Cotisations'), 'Finances : bilan annuel sur 12 mois avec catégories', r.corps.total);
  r = await get('/admin/tableau-de-bord', mariam);
  ok(r.statut === 200 && r.corps.membres.actifs === 11 && r.corps.finances.recettes === 48500 + 82500 && r.corps.finances.depenses === 51000 && r.corps.par_mois.length === 6, 'Tableau de bord : membres et finances justes (recettes 131 000, dépenses 51 000)', r.corps.finances);

  /* ---------------- 8. Membres ---------------- */
  r = await get('/membres?q=traore', esther);
  ok(r.corps.length === 1 && r.corps[0].nom === 'Traoré', 'Membres : recherche sans accent ni majuscule');
  r = await get('/membres?statut=attente', esther);
  ok(r.corps.length === 2, 'Membres : filtre « en attente »');
  r = await get('/membres?q=' + encodeURIComponent("' OR 1=1 -- "), esther);
  ok(r.statut === 200 && r.corps.length === 0, 'Sécurité : tentative d’injection SQL sans effet');
  r = await put('/membres/5/statut', { statut: 'actif' }, koffi);
  ok(r.statut === 200 && r.corps.numero === 'ADH-0015' && r.corps.date_adhesion === date(0), 'Membres : adhésion validée, numéro ADH-0015 attribué', r.corps);
  ok((await post('/auth/connexion', { email: 'awa@club.ci', mot_de_passe: 'passe1234' })).statut === 200, 'Membres : le membre validé peut se connecter');
  r = await post('/membres', { nom: 'Brou', prenoms: 'Paul', email: 'paul.brou@club.ci', telephone: '0505050505', poste: 'Membre', groupes: [2, 99], permissions: ['finances'] }, koffi);
  ok(r.statut === 200 && r.corps.numero === 'ADH-0016' && /^Bienvenue\d{8}$/.test(r.corps.mot_de_passe_temporaire) && r.corps.permissions.length === 0 && r.corps.groupes.join() === '2', 'Membres : ajout direct (numéro, mot de passe provisoire, droits ignorés sans « administration »)', r.corps);
  const paul = r.corps;
  const jetonPaul = await connexion('paul.brou@club.ci', paul.mot_de_passe_temporaire);
  ok(!!jetonPaul, 'Membres : connexion avec le mot de passe provisoire');
  ok((await post('/membres', { nom: 'X', prenoms: 'Y', email: 'membre@club.ci', telephone: '0505050505' }, koffi)).corps.erreurs.email === 'Cette adresse e-mail est déjà utilisée.', 'Membres : e-mail en double refusé');
  r = await put('/membres/' + paul.id, { nom: 'Brou', prenoms: 'Paul', email: 'paul.brou@club.ci', telephone: '0505050505', poste: 'Trésorier(ère)', groupes: [3], permissions: ['finances'] }, esther);
  ok(r.corps.poste === 'Trésorier(ère)' && r.corps.permissions.join() === 'finances' && r.corps.groupes.join() === '3', 'Membres : modification avec droits par la présidente');
  r = await put('/membres/' + paul.id + '/statut', { statut: 'suspendu', motif: 'Test' }, esther);
  ok(r.corps.statut === 'suspendu' && (await get('/auth/moi', jetonPaul)).statut === 401, 'Membres : un compte suspendu est déconnecté tout de suite');
  ok((await put('/membres/14/statut', { statut: 'suspendu' }, esther)).statut === 409, 'Membres : impossible de changer son propre statut (409)');
  ok((await put('/membres/14', { nom: 'Kacou', prenoms: 'Esther', email: 'esther@club.ci', telephone: '0700000014', permissions: ['membres'] }, esther)).statut === 409, 'Membres : impossible de retirer son propre droit Administration (409)');
  r = await get('/membres/1', esther);
  ok(r.corps.cotisations.length === 2 && r.corps.paiements.length === 2 && r.corps.activites === 5, 'Membres : fiche complète (cotisations, paiements, activités)', { c: r.corps.cotisations.length, p: r.corps.paiements.length, a: r.corps.activites });
  r = await post('/groupes', { nom: 'sport', description: '' }, koffi);
  ok(r.statut === 422, 'Groupes : nom en double refusé, même en minuscules (422)');
  r = await post('/groupes', { nom: 'Culture', description: 'Théâtre et danse' }, koffi);
  ok(r.statut === 200 && r.corps.nom === 'Culture', 'Groupes : création');
  const culture = r.corps;
  ok((await put('/groupes/' + culture.id, { nom: 'Culture et arts', description: '' }, koffi)).corps.nom === 'Culture et arts', 'Groupes : modification');
  r = await get('/groupes', aya);
  ok(r.corps.find(g => g.id === 2).nb_membres === 4, 'Groupes : nombre de membres actifs par groupe', r.corps);
  ok((await del('/groupes/' + culture.id, koffi)).statut === 200, 'Groupes : suppression');
  r = await get('/annuaire', aya);
  ok(r.corps[0].poste === 'Président(e)' && r.corps[0].email && !r.corps.find(x => x.id === 1).email, 'Annuaire : bureau en tête, contacts seulement pour le bureau');

  /* ---------------- 9. Communication ---------------- */
  r = await post('/messages', { sujet: 'Question', texte: 'Bonjour, quand aura lieu la prochaine réunion ?' }, aya);
  ok(r.statut === 200 && r.corps.reponse === '' && r.corps.auteur_id === 1, 'Messages : un membre écrit au bureau');
  const msgAya = r.corps;
  r = await get('/messages?statut=non_repondu', grace);
  ok(r.corps.some(m => m.id === msgAya.id) && r.corps.some(m => m.source === 'contact'), 'Messages : le bureau voit les messages sans réponse');
  r = await put('/messages/' + msgAya.id + '/reponse', { reponse: 'Le 15, à 18 h.' }, grace);
  ok(r.corps.reponse === 'Le 15, à 18 h.' && r.corps.repondu_par === 'Grâce N’Guessan', 'Messages : réponse du bureau');
  r = await get('/moi/messages', aya);
  ok(r.corps[0].reponse === 'Le 15, à 18 h.', 'Messages : le membre voit la réponse');
  r = await post('/annonces', { titre: 'Assemblée générale', texte: 'Rendez-vous samedi à 10 h en amphithéâtre A.', publique: true, notifier: true }, grace);
  ok(r.statut === 200 && r.corps.publique === true && r.corps.auteur === 'Grâce N’Guessan', 'Annonces : publication');
  const annonce = r.corps;
  ok((await get('/public/annonces')).corps[0].id === annonce.id, 'Annonces : visible sur le site public');
  ok((await put('/annonces/' + annonce.id, { titre: 'Assemblée générale', texte: 'Rendez-vous samedi à 10 h en amphithéâtre B.', publique: false }, grace)).corps.publique === false, 'Annonces : modification (devenue interne)');
  ok((await del('/annonces/' + annonce.id, grace)).statut === 200, 'Annonces : suppression');
  r = await post('/sondages', { question: 'Quel sport ?', options: ['Basket', 'basket'], date_fin: date(5) }, grace);
  ok(r.statut === 422 && r.corps.erreurs.options, 'Sondages : réponses en double refusées');
  r = await post('/sondages', { question: 'Quel sport pour le prochain tournoi ?', options: ['Basket', 'Volley', ''], date_fin: date(5) }, grace);
  ok(r.statut === 200 && r.corps.options.length === 2 && r.corps.total === 0, 'Sondages : création');
  const sondage = r.corps;
  r = await post('/sondages/' + sondage.id + '/vote', { option_id: sondage.options[1].id }, aya);
  ok(r.corps.total === 1 && r.corps.mon_vote === sondage.options[1].id && r.corps.options[1].votes === 1, 'Sondages : vote');
  ok((await post('/sondages/' + sondage.id + '/vote', { option_id: sondage.options[0].id }, aya)).statut === 409, 'Sondages : un seul vote par membre (409)');
  ok((await post('/sondages/1/vote', { option_id: 4 }, aya)).statut === 422, 'Sondages : réponse d’un autre sondage refusée (422)');
  ok((await post('/sondages/2/vote', { option_id: 4 }, koffi)).statut === 409, 'Sondages : sondage terminé (409)');
  ok((await put('/sondages/' + sondage.id + '/fermer', undefined, grace)).corps.ferme === true, 'Sondages : fermeture');
  ok((await del('/sondages/' + sondage.id, grace)).statut === 200, 'Sondages : suppression');
  r = await post('/envois', { canal: 'email', cible: { type: 'groupe', id: 2 }, sujet: '', message: 'Réunion demain.' }, grace);
  ok(r.statut === 422 && r.corps.erreurs.sujet, 'Envois : sujet obligatoire pour un e-mail (422)');
  r = await post('/envois', { canal: 'sms', cible: { type: 'tous' }, sujet: '', message: 'x'.repeat(481) }, grace);
  ok(r.statut === 422 && r.corps.erreurs.message, 'Envois : SMS limité à 480 caractères (422)');
  r = await post('/envois', { canal: 'email', cible: { type: 'groupe', id: 2 }, sujet: 'Réunion Événements', message: 'Réunion du groupe demain à 17 h.' }, grace);
  ok(r.statut === 200 && r.corps.nb_destinataires === 4 && r.corps.cible_libelle === 'Groupe Événements', 'Envois : e-mail à un groupe (4 destinataires)', r.corps);
  r = await get('/notifications', koffi);
  ok(r.corps.some(n => n.titre === 'Réunion Événements'), 'Envois : copie dans les notifications des membres du groupe');
  r = await get('/notifications', aya);
  ok(!r.corps.some(n => n.titre === 'Réunion Événements'), 'Envois : un membre hors du groupe ne la reçoit pas');
  r = await post('/envois', { canal: 'whatsapp', cible: { type: 'impayes' }, sujet: '', message: 'Pensez à vos cotisations.' }, grace);
  ok(r.statut === 200 && r.corps.nb_destinataires >= 3, 'Envois : WhatsApp aux membres qui ont un impayé', r.corps);
  r = await get('/envois', grace);
  ok(r.corps.length >= 4 && typeof r.corps[0].cible === 'object', 'Envois : historique');

  /* ---------------- 10. Notifications et compteurs ---------------- */
  r = await get('/compteurs', aya);
  const nonLues = r.corps.notifications;
  ok(nonLues > 0 && r.corps.adhesions === 0, 'Compteurs : notifications non lues du membre', r.corps);
  const notifs = (await get('/notifications', aya)).corps;
  await put('/notifications/' + notifs.find(n => !n.lue).id + '/lue', undefined, aya);
  ok((await get('/compteurs', aya)).corps.notifications === nonLues - 1, 'Notifications : marquer une notification comme lue');
  await put('/notifications/tout-lu', undefined, aya);
  ok((await get('/compteurs', aya)).corps.notifications === 0, 'Notifications : tout marquer comme lu');
  r = await get('/compteurs', esther);
  ok(r.corps.adhesions === 1 && r.corps.messages >= 2 && r.corps.impayes >= 1, 'Compteurs : pastilles du bureau (adhésions, messages, impayés)', r.corps);

  /* ---------------- 11. Réunions, comptes rendus, documents, tâches ---------------- */
  r = await get('/reunions', aya);
  ok(r.corps.length === 1 && r.corps[0].cible === 'tous', 'Réunions : un membre ne voit pas les réunions du bureau');
  ok((await get('/reunions', mariam)).corps.length === 2, 'Réunions : un membre du bureau les voit');
  r = await post('/reunions', { titre: 'AG extraordinaire', date: date(7), heure: '16:00', lieu: 'Amphi A', cible: 'tous', ordre_du_jour: 'Budget', convoquer: true }, koffi);
  ok(r.statut === 200 && r.corps.convoquee_le, 'Réunions : planification et convocation');
  const reunion = r.corps;
  ok((await put('/reunions/' + reunion.id, { titre: 'AG extraordinaire', date: date(8), heure: '25:00', lieu: 'Amphi A' }, koffi)).statut === 422, 'Réunions : heure invalide refusée (422)');
  ok((await post('/reunions/' + reunion.id + '/convoquer', undefined, koffi)).statut === 200, 'Réunions : nouvelle convocation');
  r = await post('/comptes-rendus', { reunion_id: reunion.id, titre: 'CR AG extraordinaire', date: date(0), contenu: 'Budget adopté à l’unanimité.' }, koffi);
  ok(r.statut === 200 && r.corps.reunion_id === reunion.id, 'Comptes rendus : publication');
  const cr = r.corps;
  ok((await del('/reunions/' + reunion.id, koffi)).statut === 200, 'Réunions : suppression');
  r = await get('/comptes-rendus', aya);
  ok(r.corps.find(c => c.id === cr.id).reunion_id === null, 'Comptes rendus : gardés sans réunion après sa suppression');
  ok((await del('/comptes-rendus/' + cr.id, koffi)).statut === 200, 'Comptes rendus : suppression');
  let fd = new FormData();
  fd.append('fichier', new Blob([Buffer.from('%PDF-1.4 test')], { type: 'application/pdf' }), 'budget.pdf');
  fd.append('nom', 'Budget 2026'); fd.append('categorie', 'Rapport');
  r = await appel('POST', '/documents', { jeton: koffi, formulaire: fd });
  ok(r.statut === 200 && r.corps.type === 'PDF' && /^uploads\/documents\/[a-f0-9]{32}\.pdf$/.test(r.corps.url), 'Documents : archivage d’un PDF', r.corps);
  const doc = r.corps;
  let fichier = await fetch(SITE + doc.url);
  ok(fichier.status === 200 && (await fichier.text()).startsWith('%PDF'), 'Documents : le fichier se télécharge');
  fd = new FormData();
  fd.append('fichier', new Blob(['<?php echo 1;']), 'pirate.php'); fd.append('nom', 'Pirate');
  r = await appel('POST', '/documents', { jeton: koffi, formulaire: fd });
  ok(r.statut === 422 && r.corps.erreurs.fichier, 'Sécurité : un fichier .php est refusé (422)');
  ok((await del('/documents/' + doc.id, koffi)).statut === 200 && (await fetch(SITE + doc.url)).status === 404, 'Documents : suppression (fichier effacé du disque)');
  ok((await fetch(SITE + 'uploads/documents/demo-statuts.pdf')).status === 200, 'Documents : les PDF de démonstration se téléchargent');
  r = await post('/taches', { titre: 'Réserver la salle', responsable_id: 1, echeance: date(3), reunion_id: null }, koffi);
  ok(r.statut === 200 && r.corps.responsable_nom === 'Aya Traoré' && r.corps.fait === false, 'Tâches : création avec responsable');
  const tache = r.corps;
  ok((await put('/taches/' + tache.id, { fait: true }, koffi)).corps.fait === true, 'Tâches : marquée comme faite');
  r = await get('/taches', koffi);
  ok(r.corps[r.corps.length - 1].fait === true && r.corps[0].fait === false, 'Tâches : à faire d’abord, terminées à la fin');
  ok((await del('/taches/' + tache.id, koffi)).statut === 200, 'Tâches : suppression');

  /* ---------------- 12. Profil ---------------- */
  r = await put('/profil', { nom: 'Traoré', prenoms: 'Aya', email: 'koffi@club.ci', telephone: '0700000001' }, aya);
  ok(r.statut === 422 && r.corps.erreurs.email, 'Profil : e-mail d’un autre compte refusé (422)');
  r = await put('/profil', { nom: 'Traoré', prenoms: 'Aya Marie', email: 'membre@club.ci', telephone: '0700000001', preferences: { rappels_email: false, rappels_sms: true } }, aya);
  ok(r.corps.prenoms === 'Aya Marie' && r.corps.preferences.rappels_sms === true && r.corps.preferences.rappels_email === false, 'Profil : modification et préférences');
  fd = new FormData(); fd.append('photo', new Blob([PNG], { type: 'image/png' }), 'photo.png');
  r = await appel('POST', '/profil/photo', { jeton: aya, formulaire: fd });
  ok(r.statut === 200 && /^uploads\/photos\/[a-f0-9]{32}\.png$/.test(r.corps.photo), 'Profil : photo envoyée (image redessinée)', r.corps);
  const photo = r.corps.photo;
  ok((await fetch(SITE + photo)).status === 200, 'Profil : la photo s’affiche');
  fd = new FormData(); fd.append('photo', new Blob(['pas une image'], { type: 'image/png' }), 'faux.png');
  ok((await appel('POST', '/profil/photo', { jeton: aya, formulaire: fd })).statut === 422, 'Sécurité : un faux fichier image est refusé (422)');
  ok((await del('/profil/photo', aya)).corps.photo === null && (await fetch(SITE + photo)).status === 404, 'Profil : photo supprimée');
  const aya2 = await connexion('membre@club.ci', 'membre123');
  ok((await put('/profil/mot-de-passe', { ancien: 'faux', nouveau: 'nouveau1234' }, aya)).corps.erreurs.ancien, 'Profil : ancien mot de passe vérifié');
  ok((await put('/profil/mot-de-passe', { ancien: 'membre123', nouveau: 'court' }, aya)).corps.erreurs.nouveau, 'Profil : 8 caractères minimum');
  ok((await put('/profil/mot-de-passe', { ancien: 'membre123', nouveau: 'nouveau1234' }, aya)).statut === 200, 'Profil : mot de passe changé');
  ok((await get('/auth/moi', aya2)).statut === 401 && (await get('/auth/moi', aya)).statut === 200, 'Profil : les autres appareils sont déconnectés, pas celui-ci');

  /* ---------------- 13. Mot de passe oublié ---------------- */
  r = await post('/auth/mot-de-passe-oublie', { email: 'inconnu@club.ci' });
  const reponseInconnu = r.corps.message;
  r = await post('/auth/mot-de-passe-oublie', { email: 'koffi@club.ci' });
  ok(r.corps.message === reponseInconnu && /jeton=[a-f0-9]{64}$/.test(r.corps.lien_demo), 'Mot de passe oublié : même réponse, lien de démo');
  const jetonReinit = r.corps.lien_demo.split('jeton=')[1];
  ok((await post('/auth/reinitialiser', { jeton: jetonReinit, mot_de_passe: 'court' })).statut === 422, 'Mot de passe oublié : 8 caractères minimum');
  ok((await post('/auth/reinitialiser', { jeton: jetonReinit, mot_de_passe: 'nouveau5678' })).statut === 200, 'Mot de passe oublié : nouveau mot de passe enregistré');
  ok((await post('/auth/reinitialiser', { jeton: jetonReinit, mot_de_passe: 'encore5678' })).statut === 400, 'Mot de passe oublié : le lien ne sert qu’une fois (400)');
  ok((await get('/auth/moi', koffi)).statut === 401, 'Mot de passe oublié : les anciennes sessions sont fermées');
  const koffi2 = await connexion('koffi@club.ci', 'nouveau5678');
  ok(!!koffi2, 'Mot de passe oublié : connexion avec le nouveau mot de passe');

  /* ---------------- 14. Administration ---------------- */
  r = await get('/comptes', esther);
  ok(r.corps.some(c => c.role === 'admin') && r.corps.some(c => c.id === 3), 'Comptes : admins et membres du bureau');
  r = await post('/comptes', { nom: 'Support', prenoms: 'Technique', email: 'support@club.ci', mot_de_passe: 'support123', permissions: [] }, esther);
  ok(r.statut === 422 && r.corps.erreurs.permissions, 'Comptes : au moins un droit (422)');
  r = await post('/comptes', { nom: 'Support', prenoms: 'Technique', email: 'support@club.ci', mot_de_passe: 'support123', permissions: ['communication', 'inventé'] }, esther);
  ok(r.statut === 200 && r.corps.role === 'admin' && r.corps.permissions.join() === 'communication', 'Comptes : création d’un administrateur (droit inventé ignoré)', r.corps);
  const support = r.corps;
  ok((await put('/comptes/' + support.id + '/permissions', { permissions: [] }, esther)).statut === 409, 'Comptes : un admin garde au moins un droit (409)');
  ok((await put('/comptes/' + support.id + '/permissions', { permissions: ['communication', 'activites'] }, esther)).corps.permissions.length === 2, 'Comptes : droits modifiés');
  ok((await put('/comptes/14/permissions', { permissions: ['membres'] }, esther)).statut === 409, 'Comptes : pas de retrait de son propre droit Administration (409)');
  ok((await del('/comptes/3', esther)).statut === 409, 'Comptes : un membre du bureau ne se supprime pas ici (409)');
  ok((await del('/comptes/' + support.id, esther)).statut === 200, 'Comptes : suppression d’un admin');
  ok((await put('/membres/99/statut', { statut: 'suspendu' }, koffi2)).statut === 403, 'Comptes : le statut d’un admin ne se change pas depuis Membres (403)');
  ok((await del('/comptes/99', esther)).statut === 200, 'Comptes : suppression de l’administrateur technique');
  r = await put('/membres/14/statut', { statut: 'suspendu' }, koffi2);
  ok(r.statut === 409 && /au moins un compte/.test(r.corps.message), 'Garde-fou : le dernier administrateur ne peut pas être suspendu (409)', r.corps);
  r = await put('/parametres', { nom: 'x'.repeat(41), devise: 'FCFA' }, esther);
  ok(r.statut === 422 && r.corps.erreurs.nom, 'Paramètres : nom limité à 40 caractères');
  r = await put('/parametres', { nom: 'Le Grin INP-HB', sigle: 'LG', slogan: 'Ensemble', mission: 'Mission', devise: 'FCFA', annee: '2026-2027', email: 'contact@legrin.ci', telephone: '0700000000', adresse: 'Yamoussoukro' }, esther);
  ok(r.corps.nom === 'Le Grin INP-HB' && (await get('/public/parametres')).corps.nom === 'Le Grin INP-HB', 'Paramètres : modification visible sur le site public');
  fd = new FormData(); fd.append('logo', new Blob([PNG], { type: 'image/png' }), 'logo.png');
  r = await appel('POST', '/parametres/logo', { jeton: esther, formulaire: fd });
  ok(r.statut === 200 && /^uploads\/logos\//.test(r.corps.logo), 'Paramètres : logo envoyé');
  ok((await del('/parametres/logo', esther)).corps.logo === null, 'Paramètres : logo supprimé');
  r = await post('/sauvegardes', undefined, esther);
  ok(r.statut === 200 && r.corps.taille > 1000, 'Sauvegardes : création', r.corps);
  const sauvegarde = r.corps;
  await post('/activites', { titre: 'Activité après la sauvegarde', date: date(20), lieu: 'Ici', places: 10, notifier: false }, esther);
  r = await get('/sauvegardes/' + sauvegarde.id + '/telecharger', esther);
  ok(r.corps.application === 'Le Grin' && Array.isArray(r.corps.tables.utilisateurs), 'Sauvegardes : téléchargement du contenu');
  ok((await post('/sauvegardes/' + sauvegarde.id + '/restaurer', undefined, esther)).statut === 200, 'Sauvegardes : restauration');
  r = await get('/activites?periode=toutes', esther);
  ok(!r.corps.some(a => a.titre === 'Activité après la sauvegarde') && (await get('/auth/moi', esther)).statut === 200, 'Sauvegardes : retour à l’état sauvegardé, session gardée');
  r = await get('/journal?q=Restauration', esther);
  ok(r.corps.length >= 1 && r.corps[0].action.startsWith('Restauration'), 'Journal : recherche');

  /* ---------------- 15. Suppression d'un membre (règle 9) ---------------- */
  r = await del('/membres/1', esther);
  ok(r.statut === 200, 'Membres : suppression d’Aya');
  r = await get('/paiements', mariam);
  const paiementsAya = r.corps.filter(p => p.membre_nom.startsWith('Aya'));
  ok(paiementsAya.length === 2 && paiementsAya.every(p => p.membre_id === null), 'Membres : ses paiements sont GARDÉS pour la comptabilité', paiementsAya);
  r = await get('/activites/1/inscrits', esther);
  ok(r.statut === 200 && !r.corps.some(i => i.membre_id === 1), 'Membres : ses inscriptions sont retirées, l’appel s’ouvre sans erreur');
  ok((await del('/membres/14', esther)).statut === 409, 'Membres : impossible de se supprimer soi-même (409)');

  /* ---------------- 16. Fichiers privés jamais servis ---------------- */
  for (const chemin of ['backend/config.php', 'backend/database/01_structure.sql', 'backend/.env.example', 'serveur.php', 'installer-base.bat', 'tests/api.js', 'docs/API.md']) {
    ok((await fetch(SITE + chemin)).status === 404, 'Sécurité : ' + chemin + ' n’est pas accessible');
  }
  ok((await fetch(SITE + 'api/route-inconnue')).status === 404, 'API : route inconnue = 404');

  /* ---------------- 17. VRAIE base (installée vide, sans comptes de démo) ---------------- */
  const sortieInstall = execFileSync('php', [path.join(RACINE, 'backend/outils/installer.php'), '--vide', '--email=president@exemple.ci'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
  const mdpChef = (sortieInstall.match(/Mot de passe provisoire : (\S+)/) || [])[1];
  ok(!!mdpChef, 'Vraie base : installée, mot de passe provisoire du premier administrateur affiché');
  r = await get('/public/parametres');
  ok(r.corps.mode_demo === false && r.corps.nom === 'Le Grin', 'Vraie base : pas en mode démonstration', r.corps);
  ok((await post('/auth/connexion', { email: 'admin@club.ci', mot_de_passe: 'admin123' })).statut === 401, 'Vraie base : les comptes de démo n’existent pas');
  r = await post('/auth/connexion', { email: 'president@exemple.ci', mot_de_passe: mdpChef });
  ok(r.statut === 200 && r.corps.utilisateur.mot_de_passe_provisoire === true, 'Vraie base : le premier administrateur se connecte, mot de passe marqué provisoire', r.corps);
  const chef = r.corps.jeton, idChef = r.corps.utilisateur.id;
  r = await put('/profil/mot-de-passe', { ancien: mdpChef, nouveau: 'MonVraiMotDePasse1' }, chef);
  ok(r.statut === 200 && (await get('/auth/moi', chef)).corps.mot_de_passe_provisoire === false, 'Vraie base : après changement, le mot de passe n’est plus provisoire');
  // Chaque membre du bureau reçoit SON compte
  r = await post('/membres', { nom: 'Koné', prenoms: 'Awa', email: 'secretaire@exemple.ci', telephone: '0701020304', poste: 'Secrétaire général(e)', groupes: [], permissions: ['membres'] }, chef);
  ok(r.statut === 200 && /^Bienvenue\d{8}$/.test(r.corps.mot_de_passe_temporaire) && r.corps.permissions.join() === 'membres' && r.corps.mot_de_passe_provisoire === true,
    'Vraie base : compte de la secrétaire créé, mot de passe provisoire montré au bureau', r.corps);
  const secretaire = await connexion('secretaire@exemple.ci', r.corps.mot_de_passe_temporaire);
  r = await post('/membres', { nom: 'Yao', prenoms: 'Paul', email: 'tresorier@exemple.ci', telephone: '0701020305', poste: 'Trésorier(ère)', groupes: [], permissions: ['finances'] }, chef);
  const idTresorier = r.corps.id;
  r = await post('/membres', { nom: 'Kouassi', prenoms: 'Jean', email: 'jean@exemple.ci', telephone: '0701020306', groupes: [], permissions: [] }, secretaire);
  const idJean = r.corps.id;
  const jean = await connexion('jean@exemple.ci', r.corps.mot_de_passe_temporaire);
  // Mot de passe oublié sans e-mail : le bureau donne un nouveau mot de passe provisoire, avec garde-fous
  ok((await post('/membres/' + idTresorier + '/mot-de-passe', undefined, secretaire)).statut === 403, 'Garde-fou : la secrétaire ne peut pas prendre le compte du trésorier (403)');
  ok((await post('/comptes/' + idChef + '/mot-de-passe', undefined, chef)).statut === 409, 'Garde-fou : pas de mot de passe provisoire pour soi-même (409)');
  r = await post('/membres/' + idJean + '/mot-de-passe', undefined, secretaire);
  const mdpJean = r.corps.mot_de_passe_temporaire;
  ok(r.statut === 200 && /^Bienvenue\d{8}$/.test(mdpJean || ''), 'Vraie base : la secrétaire donne un nouveau mot de passe provisoire à un membre', r.corps);
  ok((await get('/auth/moi', jean)).statut === 401, 'Vraie base : les appareils du membre sont déconnectés');
  const jean2 = await connexion('jean@exemple.ci', mdpJean);
  ok(true, 'Vraie base : connexion avec le nouveau mot de passe provisoire');
  ok((await post('/comptes/' + idTresorier + '/mot-de-passe', undefined, chef)).statut === 200, 'Vraie base : l’administrateur réinitialise le compte du trésorier');
  r = await post('/auth/mot-de-passe-oublie', { email: 'jean@exemple.ci' });
  ok(r.statut === 200 && !('lien_demo' in r.corps) && /bureau/.test(r.corps.message), 'Vraie base : « mot de passe oublié » n’affiche jamais le lien à l’écran', r.corps);
  // Paiement en ligne coupé : un membre ne peut pas se déclarer payé
  r = await post('/cotisations', { libelle: 'Cotisation annuelle', montant: 5000, echeance: date(30), periode: '2026-2027', activite_id: null }, chef);
  r = await post('/moi/paiements', { cotisation_id: r.corps.id, montant: 5000, operateur: 'Orange Money', telephone: '0701020306' }, jean2);
  ok(r.statut === 409 && /trésorier/.test(r.corps.message), 'Vraie base : paiement en ligne refusé, le trésorier enregistre (409)', r.corps);

  console.log(resultats.join('\n'));
  console.log('\n' + (resultats.length - echecs) + ' vérifications réussies sur ' + resultats.length + '.');
  // Base remise à l'état de démonstration pour la suite
  execFileSync('php', [path.join(RACINE, 'backend/outils/installer.php')], { stdio: 'ignore' });
  process.exit(echecs ? 1 : 0);
})().catch(e => { console.error('ARRÊT DU TEST :', e); process.exit(1); });
