// Scénarios fonctionnels de bout en bout, sur téléphone (390 x 844)
const puppeteer = require('puppeteer-core');
// Remise à zéro de la base MySQL quand le site utilise le vrai backend
const { reinitBase } = require('./base-de-donnees');
// Navigateur utilisé : Edge par défaut (variable NAVIGATEUR pour Chrome)
const EDGE = process.env.NAVIGATEUR || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
// Adresse du site : lancer d'abord lancer-site.bat (variable SITE pour une autre adresse)
const BASE = process.env.SITE || 'http://localhost:8080/';
const OUT = require('path').join(__dirname, 'captures');
require('fs').mkdirSync(OUT, { recursive: true });
const pause = ms => new Promise(r => setTimeout(r, ms));
const res = []; const erreursJS = [];
const ok = (c, m) => res.push((c ? 'OK    ' : 'ECHEC ') + m);
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-first-run', '--disable-gpu'] });
  const page = await browser.newPage();
  page.on('pageerror', e => erreursJS.push('PAGEERROR: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') erreursJS.push('console: ' + m.text()); });
  page.on('dialog', d => d.dismiss());
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const aller = async (u) => { await page.goto(BASE + u, { waitUntil: 'load' }); await pause(700); };
  const texte = () => page.evaluate(() => document.body.innerText);
  const cliquer = async (sel) => { await page.waitForSelector(sel, { visible: true, timeout: 6000 }); await page.click(sel); await pause(600); };
  const remplir = async (sel, v) => { await page.waitForSelector(sel, { visible: true, timeout: 6000 }); await page.$eval(sel, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
  const reinit = async () => { reinitBase(); await aller('index.html'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); await page.goto('about:blank'); await aller('index.html'); };
  const attendreTexte = async (t) => page.waitForFunction(x => document.body.innerText.includes(x), { timeout: 5000 }, t).then(() => true).catch(() => false);
  const deconnecter = async () => { await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('legrin_session'); }); };
  const connecter = async (email, mdp) => {
    await deconnecter(); await aller('index.html#/connexion');
    await remplir('input[name=email]', email); await remplir('input[name=mot_de_passe]', mdp);
    await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 8000 }).catch(() => {}), page.click('form[data-form=connexion] [type=submit]')]);
    await pause(900);
  };
  const etape = async (nom, fn) => { try { await fn(); } catch (e) { ok(false, nom + ' : ' + e.message.split('\n')[0]); } };

  await reinit();

  await etape('S1 sécurité connexion', async () => {
    await aller('index.html#/connexion');
    const essai = async (email, mdp) => { await remplir('input[name=email]', email); await remplir('input[name=mot_de_passe]', mdp); await page.click('form[data-form=connexion] [type=submit]'); await pause(700); return page.$eval('[data-zone=erreur] .alert-text', e => e.textContent); };
    const m1 = await essai('membre@club.ci', 'mauvais');
    const m2 = await essai('inconnu@club.ci', 'mauvais');
    ok(m1 === m2 && m1 === 'E-mail ou mot de passe incorrect.', 'S1a même message que le compte existe ou non : « ' + m1 + ' »');
    for (let i = 0; i < 4; i++) await essai('membre@club.ci', 'mauvais');
    const m3 = await essai('membre@club.ci', 'membre123');
    ok(m3.indexOf('Trop de tentatives') === 0, 'S1b verrouillage temporaire après 5 échecs : « ' + m3 + ' »');
    await reinit();
  });

  await etape('S2 paiement Mobile Money', async () => {
    await connecter('membre@club.ci', 'membre123');
    ok(page.url().endsWith('membre.html'), 'S2a membre redirigé vers membre.html');
    await aller('membre.html#/cotisations');
    await cliquer('[data-action=payer]');
    await cliquer('.modal [data-submit]');
    await page.waitForSelector('.modal .receipt', { visible: true, timeout: 6000 });
    await page.screenshot({ path: OUT + '/s_recu.png' });
    const recu = await page.$eval('.modal .receipt', e => e.innerText);
    ok(/REC-\d{4}-\d{4}/.test(recu) && recu.includes('Orange Money'), 'S2b reçu affiché après paiement (n° et opérateur)');
    await cliquer('.modal [data-modal-close]');
    ok(await attendreTexte('Vous êtes à jour'), 'S2c reste à payer à 0 après paiement');
  });

  await etape('S3 absence justifiée', async () => {
    await aller('membre.html#/activites');
    await cliquer('[data-action=repondre][data-id="6"][data-reponse=non]');
    await remplir('form[data-form=justifier][data-id="6"] input', 'Voyage familial');
    await cliquer('form[data-form=justifier][data-id="6"] [type=submit]');
    ok(await attendreTexte('Motif transmis au bureau'), 'S3 le membre transmet un motif d’absence');
  });

  await etape('S4 le bureau voit le motif', async () => {
    await connecter('admin@club.ci', 'admin123');
    ok(page.url().endsWith('admin.html'), 'S4a administrateur redirigé vers admin.html');
    await aller('admin.html#/activites');
    await cliquer('[data-action=appel][data-id="6"]');
    const t = await page.$eval('.modal', e => e.innerText);
    ok(t.includes('Voyage familial'), 'S4b le motif d’absence apparaît dans la liste des inscrits');
    await cliquer('.modal [data-modal-close]');
  });

  await etape('S5 bug maquette', async () => {
    await aller('admin.html#/membres');
    await cliquer('[data-action=fiche][data-id="1"]');
    await cliquer('.modal [data-modal-action=supprimer]');
    await cliquer('[data-modal-action=ok]');
    const avant = erreursJS.length;
    await aller('admin.html#/activites?onglet=passees');
    await cliquer('[data-action=appel][data-id="1"]');
    const visible = await page.$('.modal .list') !== null;
    ok(visible && erreursJS.length === avant, 'S5 suppression d’un membre puis appel : plus de plantage');
    await cliquer('.modal [data-modal-close]');
  });

  await etape('S6 validation adhésion', async () => {
    await aller('admin.html#/membres?onglet=demandes');
    await cliquer('[data-action=valider][data-id="5"]');
    ok((await texte()).includes('Adhésion validée'), 'S6a adhésion validée avec numéro');
    await connecter('awa@club.ci', 'passe1234');
    ok(page.url().endsWith('membre.html'), 'S6b le nouveau membre peut se connecter');
  });

  await etape('S7 trésorière', async () => {
    await connecter('mariam@club.ci', 'mariam123');
    ok(page.url().endsWith('membre.html'), 'S7a trésorière arrive dans son espace membre');
    ok(await page.$('a.sidebar-switch[href="admin.html"]') !== null, 'S7b lien « Espace bureau » présent');
    await aller('admin.html');
    const menu = await page.$$eval('.sidebar-nav [data-nav]', l => l.map(a => a.dataset.nav).join(','));
    ok(menu === 'tableau-de-bord,finances,mon-compte', 'S7c menu limité à ses droits : ' + menu);
    await aller('admin.html#/membres');
    ok(page.url().endsWith('#/tableau-de-bord'), 'S7d rubrique interdite : renvoi au tableau de bord');
  });

  await etape('S8 encaissement trésorerie', async () => {
    await aller('admin.html#/finances?onglet=impayes');
    await cliquer('[data-action=encaisser][data-m="6"]');
    await cliquer('.modal [data-submit]');
    await page.waitForSelector('.modal .receipt', { visible: true, timeout: 6000 });
    ok(true, 'S8a paiement enregistré par la trésorière, reçu affiché');
    await cliquer('.modal [data-modal-close]');
    await aller('admin.html#/finances?onglet=impayes');
    const reste = await page.$$('[data-action=encaisser][data-m="6"][data-c="1"]');
    ok(reste.length === 0, 'S8b Ismaël n’apparaît plus dans les impayés de la cotisation annuelle');
  });

  await etape('S9 activité payante', async () => {
    await connecter('admin@club.ci', 'admin123');
    await aller('admin.html#/activites');
    await cliquer('[data-action=nouvelle]');
    const d = new Date(Date.now() + 10 * 864e5), iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    await remplir('.modal [name=titre]', 'Tournoi de basket test'); await remplir('.modal [name=date]', iso);
    await remplir('.modal [name=lieu]', 'Gymnase'); await remplir('.modal [name=places]', '20'); await remplir('.modal [name=montant_participation]', '1500');
    await cliquer('.modal [data-submit]');
    ok((await texte()).includes('Tournoi de basket test'), 'S9a activité créée');
    await connecter('koffi@club.ci', 'koffi1234');
    await aller('membre.html#/activites');
    const id = await page.evaluate(() => { const h = [...document.querySelectorAll('article')].find(a => a.innerText.includes('Tournoi de basket test')); return h.querySelector('[data-action=inscrire]').dataset.id; });
    await cliquer('[data-action=inscrire][data-id="' + id + '"]');
    await aller('membre.html#/cotisations');
    ok((await texte()).includes('Participation : Tournoi de basket test'), 'S9b l’inscrit doit la participation');
    await connecter('grace@club.ci', 'passe1234');
    await aller('membre.html#/cotisations');
    ok(!(await texte()).includes('Tournoi de basket test'), 'S9c un non-inscrit ne la doit pas (bug maquette corrigé)');
  });

  await etape('S10 appel', async () => {
    await connecter('admin@club.ci', 'admin123');
    await aller('admin.html#/activites?onglet=passees');
    await cliquer('[data-action=appel][data-id="3"]');
    await page.screenshot({ path: OUT + '/s_appel.png' });
    await page.$$eval('.modal input[type=radio][value=P]', l => l.forEach(r => { r.checked = true; }));
    await cliquer('.modal [data-submit]');
    ok((await texte()).includes('Présence : 100 %'), 'S10 appel enregistré, taux de présence mis à jour');
  });

  await etape('S11 communication', async () => {
    await aller('admin.html#/communication?onglet=envoyer');
    await remplir('form[data-form=envoyer] [name=sujet]', 'Test envoi');
    await remplir('form[data-form=envoyer] [name=message]', 'Bonjour à tous, ceci est un message de test.');
    await cliquer('form[data-form=envoyer] [type=submit]');
    ok(await attendreTexte('Test envoi'), 'S11a message groupé envoyé (historique)');
    await aller('admin.html#/communication?onglet=sondages');
    await remplir('form[data-form=sondage] [name=question]', 'Quel sport pour le prochain tournoi ?');
    const opts = await page.$$('form[data-form=sondage] [name=option]');
    await opts[0].type('Basket'); await opts[1].type('Volley');
    await cliquer('form[data-form=sondage] [type=submit]');
    await connecter('christelle@club.ci', 'passe1234');
    await aller('membre.html#/communication');
    ok((await texte()).includes('Test envoi'), 'S11b le membre reçoit la notification');
    await aller('membre.html#/communication?onglet=sondages');
    const formId = await page.evaluate(() => { const c = [...document.querySelectorAll('.card')].find(x => x.innerText.includes('prochain tournoi')); const f = c.querySelector('form[data-form=voter]'); f.querySelector('input[type=radio]').checked = true; return f.dataset.id; });
    await cliquer('form[data-form=voter][data-id="' + formId + '"] [type=submit]');
    ok((await texte()).includes('Votre choix'), 'S11c vote enregistré, résultats affichés');
  });

  await etape('S12 public', async () => {
    await deconnecter();
    await aller('index.html#/adherer');
    for (const [n, v] of [['nom', 'Test'], ['prenoms', 'Paul'], ['email', 'paul.test@exemple.ci'], ['telephone', '07 11 22 33 44'], ['mot_de_passe', 'motdepasse1'], ['confirmation', 'motdepasse1']]) await remplir('form[data-form=adhesion] [name=' + n + ']', v);
    await page.$eval('form[data-form=adhesion] [name=reglement]', e => { e.checked = true; });
    await cliquer('form[data-form=adhesion] [type=submit]');
    ok(await attendreTexte('Demande envoyée'), 'S12a demande d’adhésion envoyée');
    await aller('index.html#/verifier?numero=ADH-0002');
    ok((await texte()).includes('Carte valide'), 'S12b vérification d’une carte par numéro (cible du QR code)');
    await aller('index.html#/mot-de-passe-oublie');
    await remplir('form[data-form=oublie] [name=email]', 'koffi@club.ci');
    await cliquer('form[data-form=oublie] [type=submit]');
    const lien = await page.$eval('[data-zone=resultat] a', a => a.getAttribute('href'));
    await aller(lien);
    await remplir('form[data-form=reinit] [name=mot_de_passe]', 'nouveau1234'); await remplir('form[data-form=reinit] [name=confirmation]', 'nouveau1234');
    await cliquer('form[data-form=reinit] [type=submit]');
    await connecter('koffi@club.ci', 'nouveau1234');
    ok(page.url().endsWith('membre.html'), 'S12c mot de passe oublié puis connexion avec le nouveau');
  });

  await etape('S13 menu mobile et thème', async () => {
    await aller('membre.html#/accueil');
    await cliquer('.topbar-menu');
    ok(await page.$eval('#app-shell', e => e.classList.contains('menu-open')), 'S13a le menu coulissant s’ouvre (☰)');
    await page.screenshot({ path: OUT + '/s_menu_mobile.png' });
    await cliquer('.sidebar [data-nav=profil]');
    ok(!(await page.$eval('#app-shell', e => e.classList.contains('menu-open'))) && page.url().endsWith('#/profil'), 'S13b il se referme après un choix');
    const avant = await page.$eval('html', e => e.dataset.theme);
    await cliquer('.topbar [data-ui=theme]');
    const apres = await page.$eval('html', e => e.dataset.theme);
    ok(avant !== apres, 'S13c bascule clair/sombre (' + avant + ' -> ' + apres + ')');
    await page.screenshot({ path: OUT + '/s_sombre.png', fullPage: true });
  });

  console.log(res.join('\n'));
  console.log(erreursJS.length ? 'ERREURS JS :\n' + erreursJS.join('\n') : 'Aucune erreur JavaScript.');
  await browser.close();
  reinitBase();   // remet les données de démonstration après les essais
})().catch(e => { console.error('ECHEC', e); process.exit(1); });
