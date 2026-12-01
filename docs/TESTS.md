# Tests du frontend ClubHub

## Résultats du 1er décembre 2026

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

1. Double-cliquer sur `lancer-site.bat` (serveur sur le port 8080).
2. Dans un terminal :
   ```
   cd tests
   npm install
   npm test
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
