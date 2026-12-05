# Contrat d'API du Grin (frontend ↔ backend)

Ce document dit **exactement** ce que le frontend envoie et attend. Si le backend le respecte, il suffit de changer deux lignes dans `assets/js/config.js` et le site marche avec les vraies données, sans toucher aux pages.

> **Depuis la v1.1, ce contrat est appliqué par le backend PHP + MySQL du dossier `backend/`** (installation et fonctionnement : [BACKEND.md](BACKEND.md)). Vérification automatique : `node tests/api.js`.

> **Référence exécutable** : `assets/js/api/mock-server.js` est un faux serveur qui applique toutes ces règles dans le navigateur. En cas de doute sur un calcul ou un contrôle, le code de ce fichier fait foi.
> **Liste des appels** : `assets/js/api/api.js` (une fonction = une route).

---

## 1. Conventions

| Sujet | Règle |
|---|---|
| Adresse de base | `LG.config.apiBaseUrl` : `api` (adresse relative, le site et l'API sont servis par le même serveur) |
| Format | JSON en UTF-8 (envoi de fichier : `multipart/form-data`) |
| Authentification | En-tête `Authorization: Bearer <jeton>` sur toutes les routes sauf `/auth/connexion`, `/auth/adhesion`, `/auth/mot-de-passe-oublie`, `/auth/reinitialiser` et `/public/*` |
| Succès | Code 200 ou 201, **le corps contient directement la donnée** (objet ou tableau), sans enveloppe |
| Erreur | Code 4xx/5xx avec `{ "message": "Texte lisible en français", "erreurs": { "champ": "message" } }` (`erreurs` est facultatif) |
| Dates | Date seule : `"2026-12-15"`. Date et heure : `"2026-12-15T14:30:00"` (heure locale d'Abidjan, UTC+0) |
| Montants | Nombres entiers en FCFA (`5000`), jamais de texte |
| Identifiants | Nombres entiers |
| GET avec filtres | En paramètres d'URL : `/membres?statut=actif&q=aya` (paramètre vide = ignoré) |
| CORS | Inutile tant que le site et l'API sont sur la même adresse. Sinon, lister l'adresse du site dans `ORIGINES_AUTORISEES` (`backend/.env`) |
| Fichiers | Photos, logo et documents : adresse **relative** au site, par exemple `uploads/photos/3f9a….jpg` |

### Codes d'erreur utilisés par le frontend

| Code | Quand | Réaction du frontend |
|---|---|---|
| 401 | Jeton absent, expiré ou compte désactivé | Déconnexion, retour à la page de connexion |
| 403 | Droit manquant pour cette rubrique | Message d'erreur |
| 404 | Élément introuvable | Message d'erreur |
| 409 | Action impossible dans l'état actuel (déjà inscrit, activité passée…) | Message d'erreur |
| 422 | Champs invalides | Messages affichés **sous chaque champ** grâce à `erreurs` |
| 429 | Trop de tentatives de connexion | Message d'erreur |

Exemple de 422 :
```json
{ "message": "Certains champs sont à corriger.", "erreurs": { "email": "Cette adresse e-mail est déjà utilisée." } }
```

---

## 2. Rôles et droits

- `role` vaut `"membre"` ou `"admin"`. Un **admin** est un compte technique sans cotisation.
- `permissions` est un tableau parmi : `membres`, `finances`, `activites`, `reunions`, `communication`, `administration`.
- Un membre du bureau est un `membre` avec des permissions (exemple : la trésorière a `["finances"]`). Il a l'espace membre **et** l'espace bureau.
- **Le backend doit vérifier le droit sur chaque route d'administration.** Le frontend ne fait que cacher les menus.
- Garde-fous : on ne peut pas retirer son propre droit `administration` ; il doit toujours rester au moins un compte actif avec `administration`.

---

## 3. Modèle de données

Création exacte des tables : `backend/database/01_structure.sql` (28 tables, avec en plus `sessions`, `tentatives_connexion`, `reinitialisations`, `sauvegardes` et `envois_simules` pour le fonctionnement interne).


**utilisateurs** : `id`, `numero` (ex. `ADH-0007`, attribué à la validation), `nom`, `prenoms`, `email` (unique), `telephone`, `mot_de_passe` (**haché** : bcrypt ou `password_hash`), `mot_de_passe_provisoire` (1 = donné par le bureau, à changer), `role`, `poste`, `statut` (`attente` | `actif` | `suspendu` | `radie`), `date_adhesion`, `date_demande`, `photo` (URL), `motivation`, `preferences` (JSON : `rappels_email`, `rappels_sms`)
**utilisateur_permissions** (`utilisateur_id`, `permission`) · **groupes** (`id`, `nom`, `description`) · **utilisateur_groupes** (`utilisateur_id`, `groupe_id`)
**activites** : `id`, `titre`, `description`, `date`, `heure`, `lieu`, `places`, `publique`, `statut` (`prevue` | `annulee`), `motif_annulation`. La cotisation d'une activité payante n'est pas une colonne : c'est la cotisation dont `activite_id` vaut l'id de l'activité (évite une double référence entre les deux tables).
**inscriptions** : `activite_id`, `membre_id`, `date`, `reponse` (`oui` | `non` | `peut_etre` | null), `justification`, `presence` (`P` | `A` | `E` | null)
**cotisations** : `id`, `libelle`, `montant`, `echeance`, `periode`, `activite_id` (null = tous les membres actifs)
**paiements** : `id`, `membre_id`, `membre_nom` (copié : le reçu reste lisible si le membre est supprimé), `cotisation_id`, `montant`, `mode`, `date`, `reference`, `numero_recu` (unique, ex. `REC-2026-0012`), `enregistre_par`
**operations** (caisse) : `id`, `type` (`recette` | `depense`), `libelle`, `montant`, `date`, `categorie`, `reference`
**annonces** : `id`, `titre`, `texte`, `date`, `publique`, `auteur`
**reunions** : `id`, `titre`, `date`, `heure`, `lieu`, `ordre_du_jour`, `cible` (`tous` | `bureau`), `convoquee_le`
**comptes_rendus** : `id`, `reunion_id`, `titre`, `date`, `contenu`, `publie_le`
**documents** : `id`, `nom`, `categorie`, `type` (extension), `taille` (octets), `date`, `fichier` (chemin enregistré ; l'API renvoie `url`)
**taches** : `id`, `titre`, `responsable_id`, `echeance`, `fait`, `reunion_id`
**messages** : `id`, `auteur_id` (null si visiteur), `nom`, `email`, `telephone`, `sujet`, `texte`, `date`, `source` (`membre` | `contact`), `reponse`, `date_reponse`, `repondu_par`
**sondages** : `id`, `question`, `date_fin`, `ferme`, `cree_le` · **sondage_options** (`id`, `sondage_id`, `libelle`) · **votes** (`sondage_id`, `membre_id`, `option_id`, unique par membre)
**notifications** : `id`, `cible_type` (`tous` | `membre` | `groupe` | `bureau`), `cible_id`, `titre`, `texte`, `date`, `lien` · **notifications_lues** (`notification_id`, `utilisateur_id`)
**envois** : `id`, `canal`, `cible` (JSON), `cible_libelle`, `sujet`, `message`, `date`, `auteur`, `nb_destinataires`
**journal** : `id`, `date`, `auteur`, `action` · **parametres** (une ligne) : `nom`, `sigle`, `slogan`, `mission`, `devise`, `annee`, `email`, `telephone`, `adresse`, `date_creation`, `logo`, `mode_demo` (1 = base de démonstration, mis par l'installateur)

Valeurs fixes (postes, modes de paiement, catégories…) : `assets/js/core/constantes.js`. Le backend doit accepter **les mêmes textes**.

---

## 4. Règles de calcul

1. **Membres concernés par une cotisation** : si `activite_id` est vide, tous les membres `actif` ; sinon, seulement les inscrits de l'activité (et personne si l'activité est annulée).
2. **Payé** = somme des paiements du membre pour cette cotisation. **Reste** = montant − payé (minimum 0).
3. **État** : `paye` si payé ≥ montant ; sinon `en_retard` si l'échéance est passée ; sinon `partiel` si payé > 0 ; sinon `a_payer`.
4. **Impayés** = toutes les paires (membre concerné, cotisation) avec un reste > 0.
5. **Paiement** : montant > 0 et ≤ reste ; date pas dans le futur ; le membre doit être concerné. Créer un `numero_recu` unique et notifier le membre.
6. **Activité passée** = date < aujourd'hui. L'appel (`presences`) n'est possible qu'à partir du jour de l'activité.
7. **Connexion** : même message `E-mail ou mot de passe incorrect.` que le compte existe ou non ; après 5 échecs, verrouillage de 15 minutes (code 429). Compte `attente`, `suspendu` ou `radie` : code 403 avec un message clair.
8. **Mot de passe oublié** : toujours la même réponse (ne jamais révéler si l'e-mail existe) ; lien valable 1 heure envoyé par e-mail vers `index.html#/reinitialiser?jeton=XXX`.
9. **Suppression d'un membre** : retirer ses inscriptions et ses tâches ; **garder ses paiements** (comptabilité).
10. **Journal** : enregistrer chaque action importante (auteur, date, texte).

---

## 5. Routes

Légende des droits : **public** = sans connexion · **connecté** = tout compte connecté · **membre** = rôle `membre` · `finances`, etc. = permission requise.

### Authentification

| Méthode | Chemin | Droit | Envoi | Réponse |
|---|---|---|---|---|
| POST | `/auth/connexion` | public | `{ email, mot_de_passe }` | `{ jeton, utilisateur }` |
| POST | `/auth/deconnexion` | connecté | | `{ ok: true }` |
| GET | `/auth/moi` | connecté | | `utilisateur` (sans mot de passe) |
| POST | `/auth/adhesion` | public | `{ nom, prenoms, email, telephone, mot_de_passe, motivation }` | `{ message }`, compte créé en `attente` |
| POST | `/auth/mot-de-passe-oublie` | public | `{ email }` | `{ message }` (+ `lien_demo` dans la base de démonstration seulement, jamais dans une vraie base) |
| POST | `/auth/reinitialiser` | public | `{ jeton, mot_de_passe }` | `{ message }` |

`utilisateur` : `{ id, numero, nom, prenoms, email, telephone, role, poste, statut, date_adhesion, date_demande, groupes: [ids], permissions: [], photo, motivation, preferences, mot_de_passe_provisoire }` (`mot_de_passe_provisoire` vrai : le site affiche un bandeau qui demande de le changer)

### Site public

| Méthode | Chemin | Réponse |
|---|---|---|
| GET | `/public/parametres` | `parametres` + `mode_demo` (vrai pour une base de démonstration : le site affiche les comptes de démo et le paiement simulé) |
| GET | `/public/accueil` | `{ parametres, chiffres: { membres, activites, annees, commissions }, activites: [3 activités publiques à venir], annonces: [3 annonces publiques], bureau: [{ id, nom, prenoms, poste, photo }] }` |
| GET | `/public/activites` | `{ a_venir: [activite], passees: [activite] }` (publiques, non annulées) |
| GET | `/public/annonces` | `[annonce]` publiques |
| POST | `/public/contact` | Envoi `{ nom, email, telephone, sujet, message }` → `{ message }` |
| GET | `/public/verifier/:numero` | `{ valide, numero, nom, prenoms, statut, poste, date_adhesion, photo, annee }` ou 404 |

### Commun aux comptes connectés

| Méthode | Chemin | Envoi | Réponse |
|---|---|---|---|
| GET | `/compteurs` | | `{ notifications, adhesions, messages, impayes, a_traiter }` (0 si pas le droit) |
| PUT | `/profil` | `{ nom, prenoms, email, telephone, preferences }` | `utilisateur` |
| PUT | `/profil/mot-de-passe` | `{ ancien, nouveau }` | `{ message }` |
| POST | `/profil/photo` | multipart `photo` (déjà réduite à 400 px par le frontend) | `utilisateur` |
| DELETE | `/profil/photo` | | `utilisateur` |

### Espace membre

| Méthode | Chemin | Droit | Envoi | Réponse |
|---|---|---|---|---|
| GET | `/moi/cotisations` | membre | | `[{ id, libelle, montant, echeance, periode, activite: {id, titre} \| null, paye, reste, etat }]` |
| GET | `/moi/paiements` | membre | | `[paiement]` |
| POST | `/moi/paiements` | membre | `{ cotisation_id, montant, operateur, telephone }` | `{ statut: 'valide', paiement }` **ou** `{ statut: 'en_attente', url_paiement }` | Vraie base (sans agrégateur) : **409**, le membre paie le trésorier.
| GET | `/moi/messages` | membre | | `[message]` |
| GET | `/activites?periode=a_venir\|passees\|toutes` | connecté | | `[activite]` (annulées cachées aux simples membres) |
| POST | `/activites/:id/inscription` | membre | | `activite` |
| DELETE | `/activites/:id/inscription` | membre | | `activite` |
| PUT | `/activites/:id/reponse` | membre | `{ reponse, justification }` | `activite` |
| GET | `/annonces` | connecté | | `[annonce]` |
| GET | `/comptes-rendus` | connecté | | `[compte_rendu]` |
| GET | `/documents` | connecté | | `[document]` (`url` = lien de téléchargement) |
| GET | `/reunions` | connecté | | `[reunion]` (les réunions `bureau` seulement pour le bureau) |
| GET | `/annuaire` | connecté | | `[{ id, nom, prenoms, poste, photo, groupes: [noms], email?, telephone? }]` (contacts seulement pour le bureau) |
| GET | `/notifications` | connecté | | `[{ id, titre, texte, date, lien, lue }]` |
| PUT | `/notifications/:id/lue` | connecté | | `{ ok }` |
| PUT | `/notifications/tout-lu` | connecté | | `{ ok }` |
| POST | `/messages` | membre | `{ sujet, texte }` | `message` |
| GET | `/sondages` | connecté | | `[{ id, question, options: [{ id, libelle, votes }], total, mon_vote, ferme, date_fin, cree_le }]` |
| POST | `/sondages/:id/vote` | membre | `{ option_id }` | `sondage` |

`activite` : `{ id, titre, description, date, heure, lieu, places, publique, statut, motif_annulation, passee, nb_inscrits, places_restantes, cotisation: { id, libelle, montant } | null, mon_inscription: { reponse, justification, presence } | null, taux_presence }`
`paiement` : `{ id, membre_id, membre_nom, cotisation_id, cotisation_libelle, montant, mode, date, reference, numero_recu, enregistre_par }`

**Paiement Mobile Money réel** : passer par un agrégateur (CinetPay, PayDunya, FedaPay…). Répondre `{ statut: 'en_attente', url_paiement }` : le frontend redirige vers la page de l'opérateur. Le paiement n'est créé qu'après la confirmation de l'agrégateur (webhook).

### Administration

| Méthode | Chemin | Droit | Envoi / réponse |
|---|---|---|---|
| GET | `/admin/tableau-de-bord` | bureau | `{ membres: {actifs, attente, suspendus, radies, total}, finances: {recettes, depenses, solde, attendu, encaisse, taux}, par_mois: [{mois:'2026-11', recettes, depenses, solde}] (6 derniers mois), presences: {P, A, E}, activites_a_venir: [activite], impayes: {nombre, en_retard, montant}, messages_non_repondus, derniers_paiements: [paiement], journal: [6 dernières lignes] }` |
| GET | `/membres?q=&statut=&groupe=` | membres | `[utilisateur]` (rôle membre) |
| GET | `/membres/:id` | membres | `utilisateur` + `cotisations` (situation), `paiements`, `activites` (nombre) |
| POST | `/membres` | membres | `{ nom, prenoms, email, telephone, poste, groupes, permissions }` → `utilisateur` + `mot_de_passe_temporaire` (statut `actif`, numéro attribué ; le mot de passe provisoire est montré **une fois** au bureau, qui le transmet) |
| PUT | `/membres/:id` | membres | mêmes champs ; `permissions` pris en compte seulement si l'auteur a `administration` |
| PUT | `/membres/:id/statut` | membres | `{ statut, motif }` → `utilisateur` (validation : numéro + date d'adhésion + notification) |
| POST | `/membres/:id/mot-de-passe` | membres | → `{ message, mot_de_passe_temporaire }` : nouveau mot de passe provisoire, sessions fermées. 403 pour un membre du bureau si l'auteur n'a pas `administration` ; 409 pour soi-même |
| DELETE | `/membres/:id` | membres | `{ ok }` |
| GET / POST | `/groupes` | connecté / membres | `[{ id, nom, description, nb_membres }]` / `{ nom, description }` |
| PUT / DELETE | `/groupes/:id` | membres | |
| GET | `/cotisations` | finances | `[{ id, libelle, montant, echeance, periode, activite_id, activite_titre, nb_concernes, nb_payes, attendu, encaisse, taux }]` |
| POST / PUT | `/cotisations`, `/cotisations/:id` | finances | `{ libelle, montant, echeance, periode, activite_id }` |
| DELETE | `/cotisations/:id` | finances | 409 si des paiements existent |
| GET | `/paiements?membre_id=&cotisation_id=` | finances | `[paiement]` |
| POST | `/paiements` | finances | `{ membre_id, cotisation_id, montant, mode, date, reference }` → `paiement` |
| DELETE | `/paiements/:id` | finances | annulation (inscrite au journal) |
| GET | `/impayes` | finances | `[{ membre_id, membre_nom, telephone, email, cotisation_id, libelle, montant, paye, reste, echeance, en_retard }]` |
| POST | `/relances` | finances | `{ elements: [{ membre_id, cotisation_id }], canal }` → `{ envoyees }` |
| GET | `/operations?type=` | finances | `[operation]` |
| POST / PUT / DELETE | `/operations`, `/operations/:id` | finances | `{ type, libelle, montant, date, categorie, reference }` |
| GET | `/finances/bilan?annee=2026` | finances | `{ annee, annees_disponibles, mois: [12 × {mois, recettes, depenses, solde}], total, recettes_par_categorie: [{categorie, montant}], depenses_par_categorie }` (les cotisations comptent comme recettes) |
| POST | `/activites` | activites | `{ titre, description, date, heure, lieu, places, publique, notifier, montant_participation }` (participation > 0 : créer une cotisation liée) |
| PUT | `/activites/:id` | activites | mêmes champs ; prévenir les inscrits si date, heure ou lieu changent |
| PUT | `/activites/:id/annuler` | activites | `{ motif }` ; prévenir les inscrits |
| DELETE | `/activites/:id` | activites | 409 si des paiements sont liés |
| GET | `/activites/:id/inscrits` | activites | `[{ membre_id, nom, prenoms, photo, telephone, reponse, justification, presence, date }]` |
| PUT | `/activites/:id/presences` | activites | `{ presences: [{ membre_id, presence }] }` |
| POST / PUT / DELETE | `/reunions`, `/reunions/:id` | reunions | `{ titre, date, heure, lieu, cible, ordre_du_jour, convoquer }` |
| POST | `/reunions/:id/convoquer` | reunions | notification aux participants |
| POST / PUT / DELETE | `/comptes-rendus`, `/comptes-rendus/:id` | reunions | `{ reunion_id, titre, date, contenu }` (publication : notifier tous les membres) |
| POST | `/documents` | reunions | multipart `fichier`, `nom`, `categorie` (5 Mo max) |
| DELETE | `/documents/:id` | reunions | |
| GET / POST | `/taches` | reunions | `[{ ..., responsable_nom }]` / `{ titre, responsable_id, echeance, reunion_id }` |
| PUT / DELETE | `/taches/:id` | reunions | `{ fait }` ou autres champs |
| POST / PUT / DELETE | `/annonces`, `/annonces/:id` | communication | `{ titre, texte, publique, notifier }` |
| GET | `/messages?statut=non_repondu\|repondu` | communication | `[message]` |
| PUT | `/messages/:id/reponse` | communication | `{ reponse }` (notifier le membre auteur) |
| DELETE | `/messages/:id` | communication | |
| GET | `/envois` | communication | `[envoi]` |
| POST | `/envois` | communication | `{ canal: 'notification'\|'email'\|'sms'\|'whatsapp', cible: { type: 'tous'\|'bureau'\|'impayes'\|'groupe'\|'membre', id }, sujet, message }` → `envoi` avec `nb_destinataires`. E-mail et SMS sont envoyés par le backend (Brevo, API SMS…). WhatsApp est ouvert côté téléphone par le frontend. |
| POST | `/sondages` | communication | `{ question, options: ['…'] (2 à 6), date_fin }` |
| PUT | `/sondages/:id/fermer` · DELETE `/sondages/:id` | communication | |
| GET | `/comptes` | administration | comptes `admin` + membres ayant des droits |
| POST | `/comptes` | administration | `{ nom, prenoms, email, mot_de_passe, permissions }` (crée un `admin`) |
| PUT | `/comptes/:id/permissions` | administration | `{ permissions }` |
| POST | `/comptes/:id/mot-de-passe` | administration | → `{ message, mot_de_passe_temporaire }` (comptes admin et bureau ; 409 pour soi-même) |
| DELETE | `/comptes/:id` | administration | comptes `admin` seulement, pas soi-même |
| PUT | `/parametres` | administration | `{ nom, sigle, slogan, mission, devise, annee, email, telephone, adresse }` → `parametres` |
| POST / DELETE | `/parametres/logo` | administration | multipart `logo` → `parametres` |
| GET / POST | `/sauvegardes` | administration | `[{ id, date, auteur, taille }]` / lancer une sauvegarde |
| POST | `/sauvegardes/:id/restaurer` | administration | `{ ok }` |
| GET | `/sauvegardes/:id/telecharger` | administration | fichier (JSON ou dump SQL) |
| GET | `/journal?q=` | administration | `[{ id, date, auteur, action }]` (200 dernières lignes) |

`/demo/reinitialiser` n'existe que dans le faux serveur : **ne pas l'implémenter**.

---

## 6. Brancher le backend

Le backend PHP fourni est déjà branché (`apiMode: 'http'`, `apiBaseUrl: 'api'` dans `assets/js/config.js`).

- **Revenir à la démo sans serveur** (double-clic sur `index.html`, sans WampServer) : `apiMode: 'mock'`.
- **Utiliser un autre backend** (par exemple sur une autre adresse) : mettre son adresse dans `apiBaseUrl`, l'ajouter dans `connect-src` de la Content-Security-Policy des trois fichiers HTML, et vérifier les mêmes scénarios que `docs/TESTS.md`.
- **Mise en ligne** : installer une **vraie base** (`installer-base.bat`, choix 2, ou `installer.php --vide`) : pas de comptes de démo, rien d'affiché sur la page de connexion. Détails : [BACKEND.md](BACKEND.md), sections 2 et 7.
