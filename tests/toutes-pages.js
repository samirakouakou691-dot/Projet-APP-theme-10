// Parcours de TOUTES les pages (public, membre, bureau, admin) sur 4 tailles d'écran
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
const ECRANS = [['android', 360, 740, true], ['iphone', 390, 844, true], ['tablette', 768, 1024, true], ['ordi', 1366, 768, false]];
const PUBLIC = ['accueil', 'activites', 'actualites', 'adherer', 'contact', 'connexion', 'mot-de-passe-oublie', 'verifier?numero=ADH-0001'];
const MEMBRE = ['accueil', 'cotisations', 'activites', 'activites?onglet=mes', 'activites?onglet=passees', 'communication', 'communication?onglet=messages', 'communication?onglet=sondages', 'informations', 'informations?onglet=reunions', 'informations?onglet=comptes-rendus', 'informations?onglet=documents', 'informations?onglet=annuaire', 'profil', 'profil?onglet=carte', 'profil?onglet=securite'];
const ADMIN = ['tableau-de-bord', 'mon-compte', 'membres', 'membres?onglet=demandes', 'membres?onglet=groupes', 'finances', 'finances?onglet=cotisations', 'finances?onglet=paiements', 'finances?onglet=impayes', 'finances?onglet=caisse', 'finances?onglet=bilan', 'activites', 'activites?onglet=passees', 'activites?onglet=annulees', 'reunions', 'reunions?onglet=comptes-rendus', 'reunions?onglet=documents', 'reunions?onglet=taches', 'communication', 'communication?onglet=envoyer', 'communication?onglet=annonces', 'communication?onglet=sondages', 'administration', 'administration?onglet=parametres', 'administration?onglet=sauvegardes', 'administration?onglet=journal'];
(async () => {
  const browser = await puppeteer.launch({ executablePath: EDGE, headless: true, args: ['--no-first-run', '--disable-gpu'] });
  const page = await browser.newPage();
  const problemes = [];
  let ici = '';
  page.on('console', m => { if (['error', 'warn'].includes(m.type())) problemes.push(ici + ' | console ' + m.type() + ': ' + m.text()); });
  page.on('pageerror', e => problemes.push(ici + ' | PAGEERROR: ' + e.message));
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  async function connecter(email, mdp) {
    await page.goto(BASE + 'index.html#/connexion', { waitUntil: 'load' });
    await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('legrin_session'); });
    await page.goto(BASE + 'index.html#/connexion', { waitUntil: 'load' }); await pause(500);
    await page.type('input[name=email]', email); await page.type('input[name=mot_de_passe]', mdp);
    await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.click('form[data-form=connexion] [type=submit]')]);
    await pause(900);
  }
  async function verifier(fichier, route, capture) {
    ici = fichier + '#/' + route;
    await page.goto(BASE + fichier + '#/' + route, { waitUntil: 'load' });
    await pause(650);
    const e = await page.evaluate(() => ({ bloc: document.querySelector('#contenu') ? document.querySelector('#contenu').innerText.includes('Réessayer') : false, w: document.documentElement.scrollWidth, vw: window.innerWidth, h1: (document.querySelector('#titre-page, h1') || {}).textContent }));
    if (e.bloc) problemes.push(ici + ' | BLOC ERREUR affiché');
    if (e.w > e.vw + 1) problemes.push(ici + ' | DEBORDEMENT horizontal ' + e.w + ' > ' + e.vw);
    if (capture) await page.screenshot({ path: OUT + '/' + capture + '.png', fullPage: true });
  }
  reinitBase();
  await page.goto(BASE + 'index.html', { waitUntil: 'load' });
  await page.evaluate(() => localStorage.clear());
  let nb = 0;
  for (const [nom, w, h, mobile] of ECRANS) {
    await page.setViewport({ width: w, height: h, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
    await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('legrin_session'); });
    for (const r of PUBLIC) { await verifier('index.html', r, nom === 'iphone' ? 'p_' + r.replace(/[?=]/g, '_') : null); nb++; }
    await connecter('membre@club.ci', 'membre123');
    for (const r of MEMBRE) { await verifier('membre.html', r, null); nb++; }
    await connecter('admin@club.ci', 'admin123');
    for (const r of ADMIN) { await verifier('admin.html', r, (nom === 'iphone' || nom === 'ordi') ? nom + '_a_' + r.replace(/[?=]/g, '_') : null); nb++; }
  }
  console.log('Pages vérifiées : ' + nb);
  console.log(problemes.length ? problemes.join('\n') : 'AUCUN PROBLEME');
  await browser.close();
})().catch(e => { console.error('ECHEC', e); process.exit(1); });
