// Remise à zéro des données de test, commune aux tests du navigateur.
// - Site en mode 'mock' (faux serveur) : les données sont dans le navigateur,
//   le test les efface lui-même (localStorage.clear()).
// - Site en mode 'http' (backend PHP + MySQL) : on relance l'installateur,
//   qui recrée la base « legrin » avec les données de démonstration.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// Dossier racine du site (le dossier parent de tests/)
const RACINE = path.join(__dirname, '..');

// Lit le mode choisi dans assets/js/config.js
const MODE_HTTP = /apiMode:\s*'http'/.test(fs.readFileSync(path.join(RACINE, 'assets', 'js', 'config.js'), 'utf8'));

// Recrée la base MySQL (seulement en mode 'http'). Variable PHP = chemin de php.exe si php n'est pas dans le PATH.
function reinitBase() {
  if (!MODE_HTTP) return;
  execFileSync(process.env.PHP || 'php', [path.join(RACINE, 'backend', 'outils', 'installer.php')], { stdio: 'ignore' });
}

module.exports = { MODE_HTTP, reinitBase };
