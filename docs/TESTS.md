# Tests du Grin

## Résultats du 5 décembre 2026 : backend PHP + MySQL

Tests lancés avec la vraie base MySQL 8.4 (WampServer) et le serveur PHP 8.3, le site étant réglé en `apiMode: 'http'`.

| Test | Ce qui est vérifié | Résultat |
|---|---|---|
| `node tests/api.js` | Toutes les routes de `docs/API.md` appelées sans compte puis avec 7 comptes (membre simple, trésorière, secrétaire, chargée de communication, présidente, administrateur, membre ajouté pendant le test) : calculs des cotisations, droits, erreurs par champ, verrouillage, fichiers, sauvegardes, garde-fous. Puis une **vraie base** installée avec `installer.php --vide` : aucun compte de démo, mots de passe provisoires, paiement en ligne refusé | **202 / 202** |
| `node tests/toutes-pages.js` | Les 50 pages sur 4 tailles d'écran, avec les données venant de MySQL | **200 pages, aucun problème** |
| `node tests/scenarios.js` | Les 30 scénarios de bout en bout ci-dessous (S1 à S13), rejoués sur la vraie base | **30 / 30** |

Quelques exemples de ce que vérifie `api.js` : un membre ne peut pas ouvrir une route du bureau (403) ; la trésorière ne peut pas encaisser plus que le reste dû ; un paiement daté dans le futur est refusé ; le dernier administrateur ne peut pas être suspendu ni perdre son droit ; un lien « mot de passe oublié » ne sert qu'une fois ; dans une vraie base, `membre@club.ci` / `membre123` ne marche pas et un secrétaire ne peut pas réinitialiser le mot de passe d'un membre du bureau ; une fausse image est refusée ; les fichiers du dossier `backend/` sont introuvables depuis le navigateur.

> Les scénarios affichent 7 lignes « Failed to load resource : 401 / 429 » : ce sont les 6 mauvais mots de passe volontaires du scénario S1 puis le verrouillage. Ce ne sont pas des erreurs JavaScript.

Non testé automatiquement : l'hébergement avec Apache (fichiers `.htaccess`) ; seul le serveur intégré de PHP (`lancer-site.bat`) a été essayé.

## Résultats du 1er décembre 2026 : frontend avec le faux serveur

Tests automatisés lancés dans le navigateur Edge, en simulant de vrais écrans (taille, écran tactile).

| Écran simulé | Taille | Pages vérifiées | Problèmes |
|---|---|---|---|
| Petit Android | 360 × 740 | 49 | aucun |
| iPhone | 390 × 844 | 49 | aucun |
| Tablette | 768 × 1024 | 49 | aucun |
| Ordinateur | 1366 × 768 | 49 | aucun |

**196 affichages de pages** (site public, espace membre, espace d'administration, tous les onglets) : aucune erreur JavaScript, aucun débordement horizontal (pas de défilement de côté sur téléphone).

**30 vérifications de scénarios** de bout en bout sur téléphone, toutes réussies :

| N° | Scénario | Résultat |
|---|---|---|
| S1 | Même message d'erreur que le compte existe ou non ; verrouillage après 5 échecs | OK |
| S2 | Le membre paie par Mobile Money, reçoit son reçu, le reste à payer passe à 0 | OK |
| S3-S4 | Le membre signale une absence avec motif ; le bureau voit le motif à l'appel | OK |
| S5 | Supprimer un membre puis ouvrir l'appel (plantage de la maquette) : plus de plantage | OK |
| S6 | Validation d'une adhésion, puis connexion du nouveau membre | OK |
| S7 | La trésorière ne voit que « Tableau de bord » et « Finances » ; rubrique interdite refusée | OK |
| S8 | La trésorière encaisse un impayé ; il disparaît de la liste | OK |
| S9 | Activité payante : seuls les inscrits doivent la participation (bug de la maquette corrigé) | OK |
| S10 | Appel enregistré, taux de présence mis à jour | OK |
| S11 | Message groupé reçu par un membre ; sondage créé puis voté | OK |
| S12 | Demande d'adhésion, vérification de carte (QR code), mot de passe oublié complet | OK |
| S13 | Menu coulissant sur téléphone, mode sombre | OK |

Vérifié aussi : ouverture par double-clic sur `index.html` (adresse `file://`), connexion membre et admin, sans erreur.

## Relancer les tests

**Attention : chaque test réinstalle la base `legrin` (données de démonstration).** Ne pas les lancer sur une base qui contient de vraies données.

1. Démarrer WampServer (icône verte), puis double-cliquer sur `lancer-site.bat` (serveur sur le port 8080).
2. Dans un terminal :
   ```
   cd tests
   npm install      (une seule fois)
   npm run api      (test de l'API, sans navigateur)
   npm test         (toutes les pages, puis les scénarios)
   ```
   Les captures d'écran sont rangées dans `tests/captures/`.
3. Pour Chrome au lieu d'Edge : définir la variable `NAVIGATEUR` avec le chemin de `chrome.exe`.

## Test sur un vrai téléphone (à faire par l'équipe)

Les tests ci-dessus simulent des téléphones. Avant la soutenance, faire un passage sur un vrai téléphone :

1. Lancer `lancer-site.bat` sur le PC, taper l'adresse affichée sur le téléphone (même Wi-Fi).
2. Vérifier :
   - [ ] la barre d'onglets du bas et le menu ☰ ;
   - [ ] un paiement Mobile Money et l'affichage du reçu ;
   - [ ] « Changer la photo » avec l'appareil photo ;
   - [ ] la carte de membre : scanner son QR code avec un **autre** téléphone (il doit ouvrir la page de vérification) ;
   - [ ] le bouton WhatsApp (contact, relance d'un impayé) ;
   - [ ] le mode sombre du téléphone.
