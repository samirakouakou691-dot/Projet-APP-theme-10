# Charte graphique du Grin (site + PowerPoint)

Le site et le PowerPoint de la soutenance utilisent **la même palette** : le jury voit une seule identité visuelle.

## L'idée

- **Bleu nuit** : sérieux et confiance (on parle d'argent et de données des membres).
- **Orange doré** : énergie et vie associative ; il rappelle aussi l'orange du drapeau ivoirien.
- **Blanc et gris très clair** : lisible, propre, et contrasté au vidéoprojecteur.

L'ancienne palette (vert sauge) manquait de contraste et passait mal à la projection.

## Couleurs principales

| Rôle | Nom | Hex | RVB (pour PowerPoint) | Utilisation |
|---|---|---|---|---|
| Couleur dominante | Bleu nuit | `#14213D` | 20, 33, 61 | Menu, bandeaux, fond des diapos de titre, titres |
| Couleur d'action | Bleu roi | `#2B4C9B` | 43, 76, 155 | Boutons, liens, série 1 des graphiques |
| Accent | Orange doré | `#FCA311` | 252, 163, 17 | Bouton principal, mots mis en valeur, puces |
| Fond | Gris très clair | `#F4F6FA` | 244, 246, 250 | Fond des pages et des diapos de contenu |
| Surface | Blanc | `#FFFFFF` | 255, 255, 255 | Cartes, encadrés |
| Texte | Bleu-noir | `#1B2437` | 27, 36, 55 | Texte courant |
| Texte secondaire | Gris ardoise | `#5A6478` | 90, 100, 120 | Légendes, sous-titres |
| Bordures | Gris perle | `#E1E5EE` | 225, 229, 238 | Traits, séparateurs |

## Couleurs d'état (toujours avec un mot ou une icône, jamais seules)

| État | Hex | RVB | Exemple |
|---|---|---|---|
| Succès | `#1A7F5A` | 26, 127, 90 | « Payée », « Présent(e) » |
| Attention | `#B7791F` | 183, 121, 31 | « À payer », « En attente » |
| Danger | `#C0392B` | 192, 57, 43 | « En retard », « Suspendu » |
| Graphique, série 2 | `#C97200` | 201, 114, 0 | Dépenses (vérifiée pour les daltoniens avec le bleu roi) |

Fonds pâles assortis : bleu `#E8EEFA`, orange `#FFF3DC`, vert `#E3F4EC`, rouge `#FBE9E7`.

## Typographie

- **Poppins** (gratuite, Google Fonts) : titres en 700 (gras), texte en 400 et 500.
- Sur le site, la police est rangée dans `assets/fonts/` : elle s'affiche même sans internet.
- Pour le PowerPoint : installer Poppins sur l'ordinateur de la présentation (fonts.google.com/specimen/Poppins). Sinon, utiliser **Segoe UI**, présente sur tous les Windows.

## Le nom

**Le Grin** : en Côte d'Ivoire et en Afrique de l'Ouest, le grin est le groupe d'amis qui se retrouve régulièrement, souvent autour du thé, et où chacun met sa part pour le thé et le sucre. C'est exactement l'esprit d'une association étudiante : se retrouver, s'entraider, cotiser ensemble.
Slogan : **« On est ensemble »**, l'expression ivoirienne de la solidarité.

À l'écrit, le nom garde son article : « Bienvenue au Grin », « les membres du Grin » (le site fait cet accord tout seul).

## Logo

Carré arrondi bleu nuit, trois points blancs (les membres) réunis autour d'un point orange central, comme un grin autour du thé. Fichier : `assets/img/favicon.svg` (vectoriel, s'agrandit sans flou).

## Conseils pour le PowerPoint

1. **Diapo de titre** : fond bleu nuit `#14213D`, titre en blanc, un mot clé en orange `#FCA311`, logo en haut à gauche.
2. **Diapos de contenu** : fond blanc ou `#F4F6FA`, titre en bleu nuit, un petit trait orange sous le titre.
3. **Captures du site** : dans un cadre blanc à coins arrondis, avec une ombre légère. Montrer la version téléphone à côté de la version ordinateur.
4. **Graphiques** : série 1 en bleu roi `#2B4C9B`, série 2 en orange `#C97200`, statuts avec leurs couleurs d'état.
5. **Une seule couleur d'accent** : l'orange sert à attirer l'œil. S'il y en a partout, il n'attire plus rien.
6. **Contraste** : jamais de texte blanc sur orange (illisible au projecteur). Sur orange, écrire en bleu nuit.

## Dans le code

Toutes les couleurs sont des variables dans `assets/css/base.css` (`--navy`, `--primary`, `--accent`...). Pour changer la charte, on modifie ces lignes seulement. Le mode sombre a ses propres teintes, choisies pour garder un bon contraste.
