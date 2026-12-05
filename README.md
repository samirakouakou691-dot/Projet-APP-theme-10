# Le Grin · Plateforme de gestion d'association

Site web de gestion d'une association étudiante : adhésions, cotisations payées par Mobile Money, activités et présences, réunions, communication et administration.

Ce dépôt contient :
- **le frontend** (HTML, CSS, JavaScript sans framework) ;
- **le backend** (PHP 8 + MySQL), dans `backend/` et `api/`, qui enregistre les données dans une vraie base (voir [docs/BACKEND.md](docs/BACKEND.md)).

Le frontend garde aussi un **faux serveur de démonstration** intégré, pour montrer le site sans base de données.

---

## Démarrer

**Avec le vrai backend (réglage actuel)**
1. Démarrer **WampServer** et attendre l'icône verte (MySQL).
2. Première fois seulement : double-cliquer sur `installer-base.bat` et choisir :
   - **1 = base de démonstration** : membres fictifs et comptes de démo, pour montrer le site (soutenance) ;
   - **2 = vraie base** : aucune donnée, aucun compte de démo. Un seul compte administrateur est créé avec votre e-mail et un **mot de passe provisoire** affiché dans la fenêtre (à noter, puis à changer dans **Mon compte**).
3. Double-cliquer sur `lancer-site.bat` : le site s'ouvre sur `http://localhost:8080`. La fenêtre affiche aussi une adresse du type `http://192.168.1.20:8080` à taper sur un téléphone connecté au même Wi-Fi.

**Sur un autre ordinateur** (un camarade, le PC de la soutenance)
- Il faut **WampServer installé dans `C:\wamp64`** (dossier proposé par défaut), avec PHP 8.1 ou plus récent, et MySQL ou MariaDB sur le port 3306 avec l'utilisateur `root` sans mot de passe (réglage d'origine de WAMP).
- Récupérer le projet par GitHub (**Code › Download ZIP**), puis **extraire** le ZIP (clic droit › Extraire tout). Ne pas lancer les `.bat` depuis l'intérieur du ZIP.
- Ensuite, mêmes étapes que ci-dessus : WampServer au vert, `installer-base.bat`, `lancer-site.bat`. Si Windows affiche « Windows a protégé votre ordinateur », cliquer sur **Informations complémentaires › Exécuter quand même**.
- Si son MySQL a un mot de passe ou un autre port : copier `backend/.env.example` en `backend/.env` et changer `DB_MOT_DE_PASSE` ou `DB_PORT`.

**Sans serveur ni base** : dans `assets/js/config.js`, mettre `apiMode: 'mock'`, puis double-cliquer sur `index.html`. Les données fictives sont alors gardées dans le navigateur.

### Comptes de démonstration (base de démonstration seulement)

Ces comptes et l'encadré qui les affiche sur la page de connexion n'existent **que dans la base de démonstration** (choix 1). Dans une vraie base (choix 2), la page de connexion n'affiche aucun identifiant.

| Profil | E-mail | Mot de passe | Ce qu'on voit |
|---|---|---|---|
| Membre | `membre@club.ci` | `membre123` | Espace membre |
| Trésorière (bureau) | `mariam@club.ci` | `mariam123` | Espace membre + rubrique Finances |
| Administrateur | `admin@club.ci` | `admin123` | Toutes les rubriques d'administration |

Autres comptes : `esther@club.ci` / `passe1234` (présidente, tous les droits du bureau), `koffi@club.ci` / `koffi1234` (secrétaire général).
Une seule page de connexion : chacun arrive automatiquement dans son espace.

### Comptes dans une vraie base

1. L'administrateur se connecte avec le mot de passe provisoire de l'installation, puis le change dans **Administration › Mon compte**.
2. Pour chaque membre du bureau : **Membres › Ajouter un membre**, avec son poste et ses droits. Le site affiche **une seule fois** son mot de passe provisoire : le lui transmettre (en main propre ou par WhatsApp).
3. À sa première connexion, un bandeau lui demande de choisir son propre mot de passe.
4. Mot de passe oublié : le bureau lui crée un nouveau mot de passe provisoire depuis sa fiche (**Membres**) ou depuis **Administration › Comptes** pour un compte du bureau.

Dans une vraie base, le paiement en ligne est désactivé : le membre paie le trésorier, qui enregistre le paiement, et le reçu apparaît dans l'espace du membre.
Avant une présentation : relancer `installer-base.bat` remet les données de départ (en mode `mock` : **Administration › Sauvegardes › Réinitialiser la démo**).

---

## Fonctionnalités

**Site public** (`index.html`) : accueil (mission, chiffres clés, prochaines activités, actualités, bureau), activités, actualités, demande d'adhésion, contact (formulaire + WhatsApp), connexion, mot de passe oublié, vérification d'une carte de membre (cible du QR code).

**Espace membre** (`membre.html`)
- Accueil : alertes (retards, sondage, présence à confirmer), chiffres clés, activités, cotisations, annonces.
- Cotisations : état de chaque cotisation, **paiement Mobile Money** (Orange Money, MTN MoMo, Moov Money, Wave), paiement en plusieurs fois, reçus imprimables en PDF.
- Activités : inscription, réponse présent / absent / pas sûr, **motif d'absence transmis au bureau**, historique des présences, ajout à l'agenda.
- Informations : annonces, réunions, comptes rendus, documents (statuts, règlement, PV), annuaire du bureau et des membres.
- Communication : notifications, messages au bureau avec réponses, sondages.
- Profil : coordonnées, photo, rappels, **carte de membre avec vrai QR code**, mot de passe.

**Espace d'administration** (`admin.html`), rubriques affichées **selon les droits** de chacun
- Tableau de bord : à traiter (adhésions, retards, messages), recouvrement, solde, graphiques.
- Membres : recherche, filtres, fiche complète, validation des adhésions, statuts, groupes, **droits proposés selon le poste**, export Excel, impression.
- Finances : cotisations (pour tous ou pour les inscrits d'une activité), paiements avec reçu, impayés et relances (site + WhatsApp), recettes et dépenses, bilan annuel exportable.
- Activités : création (avec participation payante), inscrits, **appel avec les motifs d'absence**, annulation (inscrits prévenus), feuille d'émargement.
- Réunions : convocations, comptes rendus, archives de documents, tâches assignées.
- Communication : messages reçus, envois groupés (notification, e-mail, SMS, WhatsApp), annonces, sondages.
- Administration : comptes et droits, mots de passe provisoires, paramètres et logo, sauvegardes, journal d'activité.
- Mon compte : coordonnées et mot de passe de la personne connectée.

**Partout** : pensé d'abord pour le téléphone (menu coulissant + barre d'onglets en bas), mode clair et sombre, accessible au clavier, police et bibliothèques incluses (fonctionne sans internet).

---

## Organisation des fichiers

```
index.html, membre.html, admin.html   Les 3 pages (site public, espace membre, administration)
lancer-site.bat                       Lance le site + le backend (ordinateur et téléphone)
installer-base.bat                    Installe ou remet à zéro la base MySQL
serveur.php                           Aiguillage du serveur intégré de PHP
api/index.php                         Porte d'entrée de l'API
backend/                              Code PHP du serveur, fichiers SQL (détails : docs/BACKEND.md)
uploads/                              Photos, logos et documents envoyés
assets/
  css/   base.css (couleurs, mode sombre) · components.css (boutons, cartes…) · layout.css (mise en page) · print.css
  fonts/ Poppins (4 graisses)
  img/   favicon.svg (logo)
  js/
    config.js            réglages : mode démo ou vrai backend
    core/                outils communs : utils, ui (fenêtres, composants, graphiques), router, session, shell (menu), icônes
    api/api.js           point d'entrée unique vers les données (une fonction = une route)
    api/mock-server.js   faux serveur de démonstration (référence pour le backend)
    api/mock-data.js     données fictives
    pages/public.js      pages du site public
    pages/commun.js      reçu, carte de membre…
    pages/membre/*.js    une page par fichier (accueil, cotisations, activités…)
    pages/admin/*.js     une rubrique par fichier
    espace-membre.js, espace-admin.js   démarrage de chaque espace
    vendor/qrcode.min.js bibliothèque QR code (qrcode-generator, licence MIT)
docs/   BACKEND.md (installation, fonctionnement, mise en ligne) · API.md (contrat frontend ↔ backend) · CHARTE-GRAPHIQUE.md · TESTS.md
tests/  tests automatisés (API, toutes les pages, scénarios)
```

### Comment une page fonctionne

Chaque page est un objet dans `LG.pages.<espace>.<nom>` avec une fonction `rendu()` qui demande les données à `LG.api` puis renvoie du HTML. Les boutons portent `data-action="..."` et les formulaires `data-form="..."` : le routeur (`core/router.js`) appelle la bonne fonction de la page. Voir l'en-tête de `core/router.js`.

### Règles de code (à respecter par toute l'équipe)

1. **Aucun style ni JavaScript dans le HTML** (`style=`, `onclick=`) : la politique de sécurité (CSP) les bloque. Utiliser les classes de `components.css`.
2. **Tout texte venant des données passe par `LG.u.esc()`** avant d'être mis dans le HTML (protection contre l'injection).
3. Les pages n'appellent jamais `fetch` : elles passent par `LG.api`.
4. Commentaires en français, un par bloc au minimum.

---

## Backend

- [docs/BACKEND.md](docs/BACKEND.md) : lancer avec WampServer, organisation du code, sécurité, ce qui est simulé (e-mails, SMS, Mobile Money), mise en ligne.
- [docs/API.md](docs/API.md) : conventions, modèle de données, règles de calcul et liste des routes.
- Mots de passe hachés (bcrypt), droits vérifiés sur chaque route, requêtes SQL préparées, verrouillage après 5 échecs de connexion.

## Charte graphique

Bleu nuit `#14213D`, bleu roi `#2B4C9B`, orange doré `#FCA311`, police Poppins. Détails et conseils pour le PowerPoint : [docs/CHARTE-GRAPHIQUE.md](docs/CHARTE-GRAPHIQUE.md).

## Tests

Résultats et méthode : [docs/TESTS.md](docs/TESTS.md).
