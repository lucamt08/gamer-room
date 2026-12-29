# Documentation de Gamer Room

Bienvenue ! Ici, on explique **comment fonctionne Gamer Room**, avec des mots simples.
Le but : que Luca et Isaac comprennent le projet et puissent décider en connaissance de cause,
même quand le code a été écrit avec l'aide de l'IA.

::: tip Chercher
La **recherche** (en haut, ou `Ctrl + K`) trouve une page avec un mot incomplet, une faute de frappe ou sans accents :
« flawles », « lancemnt », « ecran » marchent.
:::

## Par où commencer ?

| Tu veux… | Lis… |
| --- | --- |
| Comprendre l'appli dans les grandes lignes | [Vue d'ensemble](./vue-d-ensemble.md) |
| Comprendre un mot (hub, rideau, IPC…) | [Glossaire](./glossaire.md) |
| Comprendre une fonctionnalité précise | Une page de la liste ci-dessous |
| Savoir **pourquoi** c'est fait comme ça | [Les décisions](./decisions/README.md) |
| Savoir comment garder la doc à jour | [Tenir la doc à jour](./tenir-la-doc-a-jour.md) |
| Noter un bug ou en corriger un | [Tickets de bugs](./tickets-de-bugs.md) |

## Les fonctionnalités expliquées

### Ajouter des jeux
- [Détection des jeux du PC](./fonctionnalites/detection-des-jeux-du-pc.md) : « Ajouter un jeu » (Steam, Epic,
  Battle.net, GOG, Riot, jeux sans launcher).
- [Ajouter un jeu à la main](./fonctionnalites/ajouter-un-jeu-a-la-main.md) : glisser un `.exe`, jeu ou launcher ?
- [Jaquettes (SteamGridDB)](./fonctionnalites/jaquettes.md) : trouver l'image et le vrai nom du jeu.
- [Le serveur des jaquettes](./fonctionnalites/serveur-des-jaquettes.md) : des jaquettes sans clé, par notre petit
  serveur chez Cloudflare (mise en ligne, clé, pannes).

### Le hub
- [Le premier démarrage](./fonctionnalites/premier-demarrage.md) : les écrans juste après l'installation (compte, PC,
  magasins, jeux, style, amis), et comment les revoir.
- [L'écran de lancement](./fonctionnalites/ecran-de-lancement.md) : l'animation d'ouverture, son clic et son ding.
- [L'accueil : jeux récents et sections](./fonctionnalites/accueil.md) : un seul écran à la manette (jeux récents,
  Nouveautés, Bibliothèque, Musique, Paramètres) et la page « Tous les jeux ».
- [Les DA « Cinéma » et « Pop »](./fonctionnalites/da-cinema-et-pop.md) : deux autres habillages du hub, en test
  (le jeu en plein écran ; fond uni et boutons ronds), avec leurs animations et leurs sons.
- [L'étagère 3D](./fonctionnalites/etagere-3d.md) : les boîtes en WebGL.
- [Le carrousel et le fond du hub](./fonctionnalites/carrousel-et-fond.md) : sa place (en grand au milieu, ou plus
  petit en bas, en haut), en 3D ou à plat, et derrière lui une image animée du jeu, sa bande-annonce, ou le fond
  animé à ses couleurs.
- [Apparence : lampe à lave, verre et palettes](./fonctionnalites/apparence.md) : le fond en 3D, les fenêtres en
  verre qui naissent de leur bouton, la couleur des boutons et celle du fond.
- [Bibliothèques](./fonctionnalites/bibliotheques.md) : les onglets (Joués récemment, Steam, Installés…).
- [Mur de jaquettes](./fonctionnalites/mur-de-jaquettes.md) : la vue d'ensemble en grille, de A à Z.
- [Navigation : clavier, souris, manette](./fonctionnalites/navigation.md) : touches, molette, élan.
- [Le menu sous le hub et le bandeau](./fonctionnalites/etages-du-hub.md) : le hub en croix, comme le menu d'une
  console. En bas des lignes qui tournent, chacune avec sa forme (Ce jeu, Musique, Amis, et celles qu'on ajoute), en haut un
  bandeau (Rechercher, Musique, Amis, Son, Paramètres).
- [Les pages en plein écran](./fonctionnalites/pages-en-plein-ecran.md) : chaque mot du haut ouvre sa page (Musique, Amis, Son,
  Paramètres) ; où trouver quoi.
- [Les pages du hub](./fonctionnalites/pages-du-hub.md) : Carnet ← Jeux → Magasin, trois écrans côte à côte qu'on
  fait glisser avec les gâchettes.
- [Recherche et clavier virtuel](./fonctionnalites/recherche-et-clavier-virtuel.md) : chercher un jeu (même mal
  écrit), tous les menus à la manette.
- [L'avant-lancement](./fonctionnalites/avant-lancement.md) : A sur un jeu montre son résumé, un 2e A le lance.
- [Mes manettes](./fonctionnalites/mes-manettes.md) : la manette dessinée (le bon modèle), ses boutons en direct,
  changer ses touches.
- [Panneau de détails](./fonctionnalites/panneau-de-details.md) : fiche du jeu, succès Steam.
- [Gérer la bibliothèque](./fonctionnalites/gerer-la-bibliotheque.md) : les réglages d'un jeu, en retirer, doublons.
- [Paramètres](./fonctionnalites/parametres.md) : les rubriques, « Chercher un réglage », et comment en ajouter un.
- [Les langues](./fonctionnalites/langues.md) : 12 langues, et comment traduire un nouveau texte.
- [Le hub et la barre des tâches](./fonctionnalites/hub-et-barre-des-taches.md)

### Jouer
- [Lancement d'un jeu](./fonctionnalites/lancement-d-un-jeu.md) : du clic sur « Jouer » au jeu en plein écran.
- [Quand le lancement attend le joueur](./fonctionnalites/lancement-bloque.md) : connexion, question, mise à jour.
- [Plein écran sans bordure](./fonctionnalites/plein-ecran-sans-bordure.md) : la fonction clé.
- [Le rideau des transitions](./fonctionnalites/rideau.md) : jamais de flash ni de bureau.
- [Les animations de lancement](./fonctionnalites/animations-de-lancement.md) : Le trait, Lever de rideau, Le titre ou
  L'originale, au choix dans les Paramètres.
- [Panneau des fenêtres](./fonctionnalites/panneau-des-fenetres.md) : Steam, Epic… dans Gamer Room.
- [Nouveautés](./fonctionnalites/nouveautes.md) : promos, jeux gratuits, sorties et actus du jeu vidéo.
- [Magasin](./fonctionnalites/magasin.md) : acheter un jeu au meilleur prix (launchers et sites de clés).
- [Musique et vocal](./fonctionnalites/musique-et-vocal.md) : radios, YouTube Music, Spotify, Deezer, Discord… dans Gamer Room.
- [Amis et partie vocale](./fonctionnalites/amis-et-partie-vocale.md) : amis (code à 6 chiffres) et parties vocales à plusieurs dans le menu du bouton Xbox / PS, sans serveur.
- [Le compte Gamer Room](./fonctionnalites/compte-gamer-room.md) : un compte facultatif (e-mail + mot de passe) pour retrouver ses amis sur un autre PC ; le serveur des comptes.
- [Carnet de jeux](./fonctionnalites/carnet.md) : noter ses jeux, écrire ses avis, réagir, conseiller un jeu à un ami, et le carnet public (façon réseau social).
- [Sauvegardes](./fonctionnalites/sauvegardes.md) : une copie des parties de chaque jeu à la fin de chaque partie, au cas où (façon Ludusavi).
- [Les clips](./fonctionnalites/clips.md) : garder les 30 dernières secondes d'une partie, et les publier dans son carnet.
- [Bouton Xbox / PS et menu en jeu](./fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md) : appui court, appui long, et la
  mécanique du menu (jeu figé, photo, fermeture).
- [Le menu en jeu, et le volet du hub](./fonctionnalites/menu-en-jeu.md) : le même menu, à gauche, pour tout ce qui se fait à la
  volée ; en jeu, « Le volet » ou « Un seul trait », et « Personnaliser ».
- [Le lecteur de musique](./fonctionnalites/lecteur-en-jeu.md) : ses playlists, celles qu'Apple Music propose, et tous
  leurs morceaux, dans le hub ou sans quitter la partie.
- [Son : volume et sortie](./fonctionnalites/sortie-du-son.md) : volume, casque, enceintes… depuis le hub ou en jeu.
- [Flawless Widescreen](./fonctionnalites/flawless-widescreen.md) : correctifs ultrawide activés tout seuls.

### Installations et temps de jeu
- [Installer un jeu et suivre les téléchargements](./fonctionnalites/installations.md) : la carte « Installer », où en est le
  téléchargement, « Installé, prêt à jouer », et les mises à jour proposées avant de jouer.
- [Temps de jeu (et mode arrière-plan)](./fonctionnalites/temps-de-jeu.md)

### Coulisses
- [Filets de sécurité](./fonctionnalites/filets-de-securite.md) : plantages, sécurité d'Electron.
- [Le robot testeur](./robot-testeur.md) : de faux jeux et un espion qui testent les lancements à notre place.
- [Mises à jour et publication d'une version](./fonctionnalites/mises-a-jour-et-publication.md)

## Comment lire cette doc ?

- **Dans Claude Code** : tape `/doc` (ou `/doc rideau` pour une page précise). Le site s'ouvre dans le navigateur
  intégré, à côté de la conversation.
- **Une question précise** : tape `/explique <sujet>` dans Claude Code. Claude lit le vrai code et t'explique.
- **Sur ton PC, en site** : `npm run docs`, puis ouvre <http://localhost:5199>.
- **Sur GitHub** : ouvre le dossier `docs`. Les pages et les schémas s'affichent tout seuls.
- **Dans VS Code** : ouvre une page `.md`, puis `Ctrl + Maj + V` pour l'aperçu.

## Comment est rangée une page de fonctionnalité ?

1. **Mots-clés** : d'autres mots pour la trouver avec la recherche.
2. **Fichiers** : les fichiers du code que la page explique.
3. **En une phrase** : l'idée générale.
4. **Ce que voit le joueur** : la fonctionnalité vue de l'extérieur.
5. **Comment ça marche** : le chemin dans le code, étape par étape, avec un schéma.
6. **Pièges et choses à savoir** : ce qui peut surprendre ou casser.
7. **Pour aller plus loin** : les pages liées.
