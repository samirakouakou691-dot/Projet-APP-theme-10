# Backend du Grin (PHP + MySQL)

Ce document explique comment **lancer**, **comprendre** et **mettre en ligne** le backend du Grin.
Le contrat détaillé de chaque route (ce que le site envoie et reçoit) est dans [API.md](API.md).

| Élément | Choix |
|---|---|
| Langage | PHP 8 « simple », sans framework (le code se lit de haut en bas) |
| Base de données | MySQL 8 (fonctionne aussi avec MariaDB), 28 tables |
| Accès à la base | PDO avec requêtes préparées (protection contre l'injection SQL) |
| Serveur sur le PC | WampServer pour MySQL, serveur intégré de PHP pour le site |
| Format des échanges | JSON (envoi de fichiers : `multipart/form-data`) |

---

## 1. Lancer le site sur ton PC (3 étapes)

1. **Démarrer WampServer** et attendre que son icône, en bas à droite de l'écran, soit **verte**. C'est lui qui fait tourner MySQL.
2. **Première fois seulement** : double-cliquer sur `installer-base.bat` et choisir le type de base (voir section 2) :
   - `1` = **base de démonstration** : données fictives, comptes de démo affichés sur la page de connexion ;
   - `2` = **vraie base** : vide, aucun compte de démo, un seul compte administrateur à **votre** e-mail.
3. Double-cliquer sur `lancer-site.bat`. Le navigateur s'ouvre sur `http://localhost:8080`. La fenêtre noire affiche aussi l'adresse à taper sur un téléphone connecté au même Wi-Fi.

Pour arrêter : fermer la fenêtre noire. Les données restent dans MySQL.

> `lancer-site.bat` vérifie tout seul que MySQL répond et que la base existe. S'il manque la base, il propose de l'installer.
> Pour **remettre les données de démonstration à zéro** (avant une présentation) : relancer `installer-base.bat`, choix `1`. Attention, cela efface tout ce qui a été saisi.

### Autre méthode : avec Apache et phpMyAdmin (sans les .bat)

1. Copier le dossier du projet dans `C:\wamp64\www\legrin`.
2. Ouvrir `http://localhost/phpmyadmin`, créer une base `legrin` avec l'interclassement **utf8mb4_unicode_ci**.
3. Dans cette base, onglet **Importer** : `backend/database/01_structure.sql`, puis `backend/database/02_donnees_demo.sql` (base de démonstration). Pour une vraie base, utiliser plutôt `installer-base.bat`, choix `2`, qui crée le premier compte administrateur.
4. Ouvrir `http://localhost/legrin/`.

Les fichiers `.htaccess` fournis font le travail d'Apache : ils redirigent `/api/...` vers `api/index.php` et interdisent l'accès direct aux dossiers `backend/`, `tests/` et `docs/`. Le module `mod_rewrite` doit être actif (il l'est par défaut dans WampServer).

---

## 2. Base de démonstration ou vraie base

C'est **la base installée** qui décide du mode, pas un réglage à ne pas oublier :

| | Base de démonstration (choix `1`) | Vraie base (choix `2`) |
|---|---|---|
| Données | Fictives (15 membres, activités, paiements…) | Vide |
| Comptes | Ceux du tableau ci-dessous, mots de passe connus de tous | Un seul administrateur, à votre e-mail, mot de passe provisoire tiré au hasard |
| Page de connexion | Comptes de démo affichés avec « Utiliser » | Rien d'affiché |
| « Mot de passe oublié » | Le lien s'affiche à l'écran | Jamais à l'écran (sinon n'importe qui prendrait n'importe quel compte) |
| Paiement Mobile Money par le membre | Simulé, validé tout de suite | Coupé : le membre paie le trésorier, qui enregistre le paiement |
| Pour quoi | Soutenance, essais, montrer le site | Une vraie association |

### Démarrer une vraie base

1. `installer-base.bat`, choix `2`, puis taper **votre e-mail**. La fenêtre affiche un mot de passe provisoire (`Bienvenue` + 8 chiffres) : le noter.
2. Se connecter avec cet e-mail et ce mot de passe. Un bandeau orange demande d'en choisir un nouveau : **Mon compte › Changer mon mot de passe**.
3. **Chaque membre du bureau reçoit SON compte** : Membres › **Ajouter un membre**, choisir son poste (les droits conseillés se cochent tout seuls), enregistrer. Une fenêtre montre **une seule fois** son mot de passe provisoire : le lui transmettre (WhatsApp, en main propre). À sa première connexion, le site lui demande de le changer.
4. **Mot de passe oublié** (pas encore d'e-mail réel) : dans la fiche du membre, **Nouveau mot de passe provisoire**. Pour un membre du bureau ou un administrateur : Administration › Comptes et droits › **Mot de passe**. Garde-fou : seul quelqu'un qui a le droit « Administration » peut le faire pour un membre du bureau, sinon une personne qui gère les membres pourrait prendre le compte du président.

### Comptes de la base de démonstration

| Profil | E-mail | Mot de passe | Droits |
|---|---|---|---|
| Présidente | `esther@club.ci` | `passe1234` | tous les droits du bureau |
| Secrétaire général | `koffi@club.ci` | `koffi1234` | membres, réunions, communication |
| Trésorière | `mariam@club.ci` | `mariam123` | finances |
| Simple membre | `membre@club.ci` | `membre123` | espace membre seulement |
| Administrateur technique | `admin@club.ci` | `admin123` | tout, sans cotisation |

Les autres membres fictifs ont le mot de passe `passe1234`. Ces comptes n'existent **que** dans la base de démonstration : ils sont écrits dans ce document public, il ne faut donc jamais y mettre de vraies données.

---

## 3. Ce qui est simulé (et où le voir)

Une association étudiante n'a pas encore de compte d'envoi d'e-mails ni de contrat Mobile Money. Le backend fait donc **tout le travail réel** (calculs, contrôles, enregistrement), sauf la toute dernière étape d'envoi, qui est simulée :

| Fonction | Ce qui se passe | Où le vérifier |
|---|---|---|
| E-mails (invitation, mot de passe oublié, relances, réponses au formulaire de contact) | Le message complet est enregistré au lieu d'être envoyé | phpMyAdmin › base `legrin` › table `envois_simules` |
| SMS (relances) | Idem | table `envois_simules` (canal `sms`) |
| Paiement Mobile Money (base de démo seulement) | Validé immédiatement, reçu créé avec un vrai numéro (`REC-2026-0012`…) | Espace membre › Cotisations, et table `paiements` |
| Lien « mot de passe oublié » (base de démo seulement) | Affiché à l'écran en plus de l'e-mail simulé | Page « Mot de passe oublié » |
| Mot de passe provisoire d'un membre ajouté par le bureau | Montré une seule fois au bureau, qui le transmet | Membres › Ajouter un membre |

Pour passer au réel plus tard : remplacer le contenu des fonctions `envoyer_courriel()` et `envoyer_sms()` dans `backend/metier/notifications.php` (par exemple avec l'API de Brevo), et la route `POST /moi/paiements` dans `backend/routes/finances.php` par un agrégateur (CinetPay, PayDunya, FedaPay). Aucune page du site n'est à modifier.

---

## 4. Organisation des fichiers

```
api/
  index.php            Porte d'entrée UNIQUE de l'API : toutes les adresses /api/... arrivent ici
  .htaccess            Pour Apache : redirige /api/... vers index.php
backend/               Code du serveur (jamais accessible depuis le navigateur)
  config.php           Réglages par défaut + lecture du fichier .env
  .env.example         Modèle de réglages à copier en .env
  demarrage.php        Charge tous les fichiers dans le bon ordre
  noyau/               Outils techniques, sans règle métier
    base.php           Connexion MySQL (PDO) et petites fonctions : ligne(), lignes(), inserer(), modifier()…
    http.php           Routeur, lecture de la requête, réponse JSON, gestion des erreurs
    outils.php         Validation des champs, dates, montants, paramètres de l'association
    securite.php       Sessions (jetons), droits, hachage des mots de passe
    fichiers.php       Photos, logo et documents envoyés (contrôle du type, de la taille)
  metier/              Règles de l'association, partagées entre plusieurs routes
    utilisateurs.php   Membres, droits, groupes, numéros d'adhérent
    activites.php      Activités, inscriptions, taux de présence
    finances.php       Cotisations, paiements, impayés, reçus, bilans
    notifications.php  Notifications, journal, e-mails et SMS (simulés)
  routes/              Une route = une adresse de l'API (voir API.md)
    auth.php · public.php · profil.php · activites.php · finances.php · membres.php
    communication.php · reunions.php · tableau-de-bord.php · administration.php
  database/
    01_structure.sql   Création des 28 tables
    02_donnees_demo.sql Données fictives (dates calculées à partir du jour de l'import)
  outils/installer.php Installe la base (utilisé par installer-base.bat et lancer-site.bat)
  stockage/            Créé automatiquement : sauvegardes et journal des erreurs (pas sur GitHub)
uploads/               Photos, logos et documents envoyés par les utilisateurs
serveur.php            Aiguillage pour le serveur intégré de PHP (site + API sur le même port)
installer-base.bat     Installe ou réinstalle la base
lancer-site.bat        Lance le site + le backend
```

### Le trajet d'une requête, pas à pas

Exemple : un membre clique sur « S'inscrire » à une activité.

1. Le frontend appelle `LG.api.activites.inscrire(6)`, qui envoie `POST api/activites/6/inscription` avec l'en-tête `Authorization: Bearer <jeton>`.
2. `serveur.php` (ou Apache) transmet la requête à `api/index.php`.
3. `api/index.php` charge `backend/demarrage.php`, qui charge le noyau, les règles métier et toutes les routes.
4. `traiter_requete()` (dans `noyau/http.php`) cherche la route qui correspond à `POST /activites/:id/inscription` et lui donne `$req` : la méthode, les paramètres (`id` = 6), les données envoyées et le jeton.
5. La fonction de la route (dans `routes/activites.php`) vérifie que la personne est un membre connecté (`exiger_membre`), que l'activité existe, n'est pas passée, n'est pas complète, puis enregistre l'inscription dans une **transaction**.
6. Elle renvoie un tableau PHP. `repondre()` le transforme en JSON avec le code 200.
7. En cas de problème, la route appelle par exemple `erreur(409, 'Il n’y a plus de place pour cette activité.')` : le frontend affiche ce message tel quel.

Pour ajouter une route : écrire `route('GET', '/mon-chemin/:id', function (array $req) { ... });` dans le bon fichier de `routes/`, puis la décrire dans `API.md`.

---

## 5. Sécurité

| Risque | Protection |
|---|---|
| Injection SQL | Toutes les requêtes sont préparées (`?` remplacés par PDO), jamais de texte collé dans le SQL |
| Mots de passe volés dans la base | Hachés avec bcrypt (`password_hash`), jamais renvoyés au site |
| Jeton de session volé dans la base | Seule son empreinte SHA-256 est enregistrée ; il expire après 7 jours |
| Essais de mots de passe en série | Verrouillage de 15 minutes après 5 échecs (code 429) |
| Savoir si un e-mail est inscrit | Même message et même durée de réponse que le compte existe ou non |
| Accès à une rubrique sans le droit | Chaque route vérifie le droit (`exiger('finances')`…), le menu caché ne suffit pas |
| Plus aucun administrateur | Impossible de retirer, suspendre ou supprimer le dernier compte qui a le droit « Administration » |
| Fichier piégé envoyé comme photo | Type vérifié par le contenu, image **redessinée** par PHP, nom aléatoire, scripts interdits dans `uploads/` |
| Lecture du code ou des réglages | `backend/`, `.env`, `.sql`, `.log`… renvoient 404 (serveur intégré) ou 403 (Apache) |
| Abus du formulaire de contact | 20 messages par heure au maximum |
| Lien « mot de passe oublié » | Utilisable une seule fois, valable 1 heure, empreinte seulement dans la base |

---

## 6. Réglages (`backend/.env`)

Sans fichier `.env`, les réglages par défaut conviennent à WampServer (utilisateur `root` sans mot de passe). Pour changer un réglage : copier `backend/.env.example` en `backend/.env` et modifier les lignes utiles. Ce fichier n'est **jamais** envoyé sur GitHub.

| Réglage | Rôle |
|---|---|
| `DB_HOTE`, `DB_PORT`, `DB_NOM`, `DB_UTILISATEUR`, `DB_MOT_DE_PASSE` | Connexion à MySQL |
| `MODE_DEBUG` | `1` : détail des erreurs PHP dans les réponses (pour corriger un bug sur le PC). Jamais en ligne |
| `DUREE_SESSION_HEURES` | Durée d'une connexion (168 = 7 jours) |
| `URL_SITE` | Adresse publique du site, écrite dans les liens des e-mails |
| `ORIGINES_AUTORISEES` | Seulement si le site et l'API sont sur deux adresses différentes |

---

## 7. Mettre le site en ligne

Il faut un hébergeur qui propose **PHP 8 et MySQL** (GitHub Pages ne fait pas tourner PHP). Étapes :

1. Créer une base MySQL chez l'hébergeur. Démonstration : importer `01_structure.sql` puis `02_donnees_demo.sql`. Vraie association : `php backend/outils/installer.php --vide` (jamais les données de démo, dont les mots de passe sont publics).
2. Envoyer tous les fichiers du projet (sauf `tests/` et `docs/`, inutiles en ligne).
3. Créer `backend/.env` sur le serveur avec les identifiants de la base et `URL_SITE=https://...`.
4. Vérifier que le dossier `uploads/` et ses sous-dossiers sont modifiables par PHP.
5. Se connecter avec le compte administrateur créé, changer son mot de passe, puis créer les comptes du bureau (section 2).

**Sauvegardes** : Administration › Sauvegardes enregistre toute la base dans un fichier JSON (les 10 dernières sont gardées dans `backend/stockage/sauvegardes/`). Les photos et documents du dossier `uploads/` n'y sont **pas** : les copier à part.

---

## 8. Tests automatiques

Avec WampServer démarré et `lancer-site.bat` ouvert :

```
cd tests
node api.js          (toutes les routes de l'API, sans navigateur)
npm install          (une seule fois, pour les tests suivants)
npm test             (toutes les pages sur 4 tailles d'écran, puis les scénarios)
```

Chaque test **réinstalle la base** au début et à la fin : ne pas les lancer sur une base qui contient de vraies données.
