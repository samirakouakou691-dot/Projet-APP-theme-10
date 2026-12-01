# ClubHub · Plateforme de gestion d'association (frontend)

Site web de gestion d'une association étudiante : adhésions, cotisations payées par Mobile Money, activités et présences, réunions, communication et administration.

Ce dépôt contient **le frontend complet** (HTML, CSS, JavaScript sans framework). Il fonctionne déjà seul grâce à un **faux serveur de démonstration** intégré. Le backend se branche ensuite sans modifier les pages (voir [docs/API.md](docs/API.md)).

---

## Démarrer

**Le plus simple** : double-cliquer sur `index.html`. Le site s'ouvre dans le navigateur, avec des données fictives.

**Pour tester sur un téléphone** : double-cliquer sur `lancer-site.bat`. La fenêtre affiche une adresse du type `http://192.168.1.20:8080` à taper sur le téléphone (connecté au même Wi-Fi que le PC).

### Comptes de démonstration

| Profil | E-mail | Mot de passe | Ce qu'on voit |
|---|---|---|---|
| Membre | `membre@club.ci` | `membre123` | Espace membre |
| Trésorière (bureau) | `mariam@club.ci` | `mariam123` | Espace membre + rubrique Finances |
| Administrateur | `admin@club.ci` | `admin123` | Toutes les rubriques d'administration |

Une seule page de connexion : chacun arrive automatiquement dans son espace.
Avant une présentation : **Administration › Sauvegardes › Réinitialiser la démo** remet les données de départ.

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
- Administration : comptes et droits, paramètres et logo, sauvegardes, journal d'activité.

**Partout** : pensé d'abord pour le téléphone (menu coulissant + barre d'onglets en bas), mode clair et sombre, accessible au clavier, police et bibliothèques incluses (fonctionne sans internet).

---

## Organisation des fichiers

```
index.html, membre.html, admin.html   Les 3 pages (site public, espace membre, administration)
lancer-site.bat                       Serveur local pour tester sur téléphone
assets/
  css/   base.css (couleurs, mode sombre) · components.css (boutons, cartes…) · layout.css (mise en page) · print.css
  fonts/ Poppins (4 graisses)
  img/   favicon.svg (logo)
  js/
    config.js            ⚙️ réglages : mode démo ou vrai backend
    core/                outils communs : utils, ui (fenêtres, composants, graphiques), router, session, shell (menu), icônes
    api/api.js           ⭐ point d'entrée unique vers les données (une fonction = une route)
    api/mock-server.js   faux serveur de démonstration (référence pour le backend)
    api/mock-data.js     données fictives
    pages/public.js      pages du site public
    pages/commun.js      reçu, carte de membre…
    pages/membre/*.js    une page par fichier (accueil, cotisations, activités…)
    pages/admin/*.js     une rubrique par fichier
    espace-membre.js, espace-admin.js   démarrage de chaque espace
    vendor/qrcode.min.js bibliothèque QR code (qrcode-generator, licence MIT)
docs/   API.md (contrat backend) · CHARTE-GRAPHIQUE.md (couleurs, PowerPoint) · TESTS.md
tests/  tests automatisés (toutes les pages + scénarios)
```

### Comment une page fonctionne

Chaque page est un objet dans `CH.pages.<espace>.<nom>` avec une fonction `rendu()` qui demande les données à `CH.api` puis renvoie du HTML. Les boutons portent `data-action="..."` et les formulaires `data-form="..."` : le routeur (`core/router.js`) appelle la bonne fonction de la page. Voir l'en-tête de `core/router.js`.

### Règles de code (à respecter par toute l'équipe)

1. **Aucun style ni JavaScript dans le HTML** (`style=`, `onclick=`) : la politique de sécurité (CSP) les bloque. Utiliser les classes de `components.css`.
2. **Tout texte venant des données passe par `CH.u.esc()`** avant d'être mis dans le HTML (protection contre l'injection).
3. Les pages n'appellent jamais `fetch` : elles passent par `CH.api`.
4. Commentaires en français, un par bloc au minimum.

---

## Pour l'équipe backend

1. Lire [docs/API.md](docs/API.md) : conventions, modèle de données, règles de calcul et liste des routes.
2. En cas de doute, `assets/js/api/mock-server.js` montre le comportement attendu (contrôles, messages d'erreur, calculs).
3. Pour brancher : dans `assets/js/config.js`, mettre `apiMode: 'http'` et l'adresse du serveur dans `apiBaseUrl`. Ajouter cette adresse dans `connect-src` de la CSP des 3 fichiers HTML si besoin.
4. Le backend doit : hacher les mots de passe, vérifier les droits sur chaque route, envoyer les e-mails (mot de passe oublié, invitations), autoriser CORS.

## Charte graphique

Bleu nuit `#14213D`, bleu roi `#2B4C9B`, orange doré `#FCA311`, police Poppins. Détails et conseils pour le PowerPoint : [docs/CHARTE-GRAPHIQUE.md](docs/CHARTE-GRAPHIQUE.md).

## Tests

Résultats et méthode : [docs/TESTS.md](docs/TESTS.md).
