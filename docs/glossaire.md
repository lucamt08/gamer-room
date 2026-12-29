# Glossaire

Les mots de Gamer Room et du développement qu'on croise dans le code, expliqués simplement.
Un mot manque ? Ajoute-le ici (ou demande à Claude de le faire).

## Les mots de Gamer Room

### Hub
La fenêtre principale de Gamer Room, avec l'étagère de jeux. Elle couvre tout l'écran et se cache pendant
qu'on joue. *Code : [hub.ts](../src/main/hub.ts)*

### Étagère
L'endroit où sont rangées les boîtes de jeux, dessiné en 3D avec [WebGL](#webgl).
*Code : [shelf3d/](../src/renderer/src/shelf3d/ShelfScene.ts)*

### Bibliothèque
Un onglet au-dessus de l'étagère qui ne montre qu'une partie des jeux (« Joués récemment », « Steam »…).
Voir [Bibliothèques](./fonctionnalites/bibliotheques.md). *Code : [libraries.ts](../src/shared/libraries.ts)*

### Section (accueil)
Un onglet sous la rangée « Jeux récents » de l'accueil (Nouveautés, Bibliothèque, Musique, Paramètres), qu'on change
avec LB / RB ; chacun montre une rangée de tuiles. Voir [L'accueil](./fonctionnalites/accueil.md).
*Code : [sections.ts](../src/renderer/src/home/sections.ts)*

### DA (direction artistique) et style du hub
L'« habillage » du hub : ce qu'on voit, comment ça bouge et quels sons ça fait. Gamer Room en a plusieurs : l'originale
(étagère 3D), la **DA principale**, et trois **DA de test**, la « Nouvelle DA », « Cinéma » et « Pop », au choix dans
Paramètres → Allure → « Les trois autres styles » (pour en revenir : Paramètres → Apparence → « Style du hub »).
Voir [Les DA « Cinéma » et « Pop »](./fonctionnalites/da-cinema-et-pop.md). *Code :
[main.tsx](../src/renderer/src/main.tsx)*

### Allure (« look ») et fond de la DA
La DA choisie ET son fond (chaque DA de test en propose plusieurs : dégradé, affiche floue, blanc…). Elle est posée
en deux classes sur la page (`da-pop`, `bg-light`…) et notée pour le rideau, qui prend la même. Voir
[Les DA « Cinéma » et « Pop »](./fonctionnalites/da-cinema-et-pop.md#le-fond-de-chaque-da). (« Allure » est aussi le nom de
la première rubrique des [Paramètres](./fonctionnalites/parametres.md), où tout ça se choisit.) *Code :
[look.ts](../src/renderer/src/theme/look.ts)*

### Barre d'icônes (DA « Pop »)
La ligne de boutons ronds sous la rangée de jeux de la DA « Pop » (Nouveautés, Musique, Paramètres…). Elle remplace
les sections. *Code : [dockItems.ts](../src/renderer/src/pop/dockItems.ts)*

### Web Audio
L'outil du navigateur qui FABRIQUE des sons par calcul (une note, un souffle), sans fichier audio. Tous les sons de
l'interface sont faits comme ça. *Code : [sound.ts](../src/renderer/src/sound.ts),
[synth.ts](../src/renderer/src/home/synth.ts)*

### Widevine (musique protégée, DRM)
Le module qui permet à un navigateur de jouer une musique ou une vidéo **protégée** (Spotify, Apple Music, Netflix…).
Chrome et Edge l'ont ; le navigateur de Gamer Room (Electron) ne l'a pas : ces sites s'y affichent sans rien jouer.
D'où le navigateur à part pour Spotify et Apple Music sur le web. *Page : [Musique et
vocal](./fonctionnalites/musique-et-vocal.md)*

### Navigateur à part, fenêtre d'appli, tuyau (DevTools Protocol)
Pour Spotify et Apple Music, Gamer Room démarre son **propre** Chrome (ou Edge), avec un profil rangé dans son
dossier : ses comptes ne se mélangent pas à ceux du navigateur du joueur. Il s'ouvre en **fenêtre d'appli**
(`--app`) : sans onglets ni barre d'adresse. Gamer Room le **télécommande** par le protocole des outils de
développement de Chrome (« DevTools Protocol »), passé par un **tuyau** entre les deux programmes : seul Gamer Room
peut s'en servir. *Code : [webPlayers.ts](../src/main/webPlayers.ts), [cdpPipe.ts](../src/main/cdpPipe.ts)*

### MusicKit
L'outil d'Apple qui joue la musique sur le site music.apple.com. Gamer Room lui demande, DANS la page, ce qui joue
et les playlists du joueur connecté, et appuie sur ses boutons. *Code : [appleMusicWeb.ts](../src/main/appleMusicWeb.ts),
[appleMusicPage.ts](../src/main/appleMusicPage.ts) (le [lecteur en jeu](./fonctionnalites/lecteur-en-jeu.md))*

### Liste virtuelle
Une longue liste dont on ne dessine que ce qui se voit : pour une playlist de 2 000 morceaux, une quinzaine de lignes
existent vraiment, et elles changent pendant qu'on défile. Sans ça, l'ouvrir prendrait longtemps et défiler ferait des
à-coups. *Code : [TrackList.tsx](../src/renderer/src/gamemenu/player/TrackList.tsx)*

### PKCE (connexion officielle à Spotify)
Une façon de se connecter à un service sans mot de passe ni secret dans l'appli : le joueur se connecte sur la page
officielle, l'appli reçoit un code qu'elle seule peut échanger (elle a inventé un « défi » au départ). Préparé pour
l'API Spotify, inactif tant que l'appli Gamer Room n'est pas inscrite chez Spotify. *Code :
[spotifyAuth.ts](../src/main/spotify/spotifyAuth.ts)*

### Image « hero » et logo d'un jeu
La grande image en largeur d'un jeu (celle du haut de sa page dans la bibliothèque Steam), et son titre dessiné sur
fond transparent. L'accueil les met en fond et en haut à gauche. *Code : [gameArt.ts](../src/main/gameArt.ts)*

### Image animée (« hero » animé)
Une grande image de jeu qui bouge vraiment (un fichier WEBP ou APNG animé, pas une vidéo), faite par la communauté
de SteamGridDB. Gamer Room peut la mettre derrière le carrousel. Voir
[Le carrousel et le fond du hub](./fonctionnalites/carrousel-et-fond.md). *Code :
[animatedHero.ts](../src/main/animatedHero.ts)*

### Extrait de vidéo (image animée)
Une « image animée » de SteamGridDB qui est en fait un morceau de vidéo du jeu : la caméra bouge, les plans changent.
Gamer Room le repère (un gros saut d'une image à l'autre) et garde l'image fixe à sa place. *Code :
[animationCheck.ts](../src/renderer/src/components/animationCheck.ts)*

### Retrait (du fond)
Quand on fait défiler les jeux, l'image derrière le carrousel s'assombrit un peu et attend : l'image du nouveau jeu
n'arrive qu'une fois qu'on s'est arrêté. Ça évite que tout l'écran clignote. *Code :
[HubBackdrop.tsx](../src/renderer/src/components/HubBackdrop.tsx)*

### K-moyennes (k-means)
Une façon de trouver les couleurs principales d'une image : on range ses pixels en quelques groupes (ici 4) de
couleurs voisines, puis on garde la couleur au centre de chaque groupe. Le fond animé prend ainsi les couleurs de la
jaquette du jeu choisi. *Code : [coverPalette.ts](../src/renderer/src/lava/coverPalette.ts)*

### Enregistrement automatique
Dans les Paramètres, il n'y a pas de bouton « Enregistrer » : chaque changement est envoyé tout seul, juste après
(un champ de texte : quand on a fini d'écrire). Voir [Paramètres](./fonctionnalites/parametres.md#enregistre-tout-seul).

### Mur de jaquettes (vue d'ensemble)
L'étagère « dézoomée » : toutes les boîtes rangées en grille, avec une colonne de lettres A → Z.
Voir [Mur de jaquettes](./fonctionnalites/mur-de-jaquettes.md).

### Clavier virtuel
Un clavier dessiné à l'écran, qu'on utilise à la manette pour écrire (recherche, nom d'un jeu…). Voir
[Recherche et clavier virtuel](./fonctionnalites/recherche-et-clavier-virtuel.md).

### Menu sous le hub (les étages)
Les **lignes** sous le carrousel : Ce jeu, Musique et Amis au départ, et celles qu'on ajoute avec « Personnaliser ». Un coup
de stick vers le bas range le carrousel en une petite pile de jaquettes et les montre. Elles tournent comme posées sur un
tambour. Dans le code, ce sont encore des **étages** (`floors`), leur premier nom. Voir
[Le menu sous le hub et le bandeau](./fonctionnalites/etages-du-hub.md).
*Code : [floors/](../src/renderer/src/floors/HubFloors.tsx)*

### Pages du hub
Les trois grands écrans posés côte à côte dans la DA principale : Carnet à gauche, Jeux (le carrousel) au milieu,
Magasin à droite. Les gâchettes (LT / RT) font glisser de l'un à l'autre. Voir
[Les pages du hub](./fonctionnalites/pages-du-hub.md).
*Code : [pages/](../src/renderer/src/pages/hubPages.ts)*

### Page (en plein écran)
Ce qu'ouvrent les mots en haut du hub : Musique, Amis, Son, Paramètres. La page prend tout l'écran, sous la barre du haut, à la
place du carrousel ; `Échap`, B, ou un deuxième clic sur son mot la referment. La même page existe en plus étroit dans le
[volet](#volet-menu-sur-le-cote). À ne pas confondre avec les pages du hub, juste au-dessus. Voir
[Les pages en plein écran](./fonctionnalites/pages-en-plein-ecran.md). *Code :
[fullpage/](../src/renderer/src/fullpage/FullPage.tsx), [panels/](../src/renderer/src/panels/openPage.ts)*

### Bandeau du hub
Les mots en haut à droite du hub : Rechercher, Musique, Amis, Son, Paramètres (et le pourcentage des téléchargements, pendant
que des jeux s'installent). Chacun ouvre sa [page](#page-en-plein-ecran) ou sa fenêtre. Stick vers le haut depuis le
carrousel : on y monte. Avec le menu sous le hub, il fait du hub une **croix** autour du carrousel. Voir
[Le menu sous le hub et le bandeau](./fonctionnalites/etages-du-hub.md).
*Code : [HubBand.tsx](../src/renderer/src/floors/HubBand.tsx)*

### Tiroir
Les cartes rangées sous un élément de la ligne « Ce jeu », dans le menu sous le hub : les succès sous « Succès », les copies sous
« Sauvegardes »… Elles se montrent dessous dès qu'on s'arrête sur lui ; A y entre. Sert à garder une ligne courte, sans longue
file d'icônes. Voir [Le menu sous le hub](./fonctionnalites/etages-du-hub.md#les-tiroirs).

### Avant-lancement
Ce qui s'affiche quand on appuie sur A (ou `Entrée`) sur un jeu de l'étagère : la boîte du jeu se décale, ses infos
descendent d'en haut à côté d'elle, et un 2e A lance le jeu. Évite de lancer un jeu par erreur. Pendant une partie,
c'est aussi l'écran sur lequel le hub revient (appui court sur le bouton Xbox / PS), avec « Reprendre le jeu ». Voir
[L'avant-lancement](./fonctionnalites/avant-lancement.md).
*Code : [LaunchStage.tsx](../src/renderer/src/components/LaunchStage.tsx)*

### Carnet de jeux
L'endroit de Gamer Room où l'on note ses jeux (de ½ à 5 étoiles), écrit ses avis et tient le journal de ce qu'on a
joué, un peu comme Letterboxd pour les films, construit comme un réseau social (fil, réactions, conseils). Les amis
voient le carnet des uns des autres ; un carnet public, tout le monde. Voir
[Carnet de jeux](./fonctionnalites/carnet.md). *Code : [carnet/](../src/renderer/src/carnet/CarnetPanel.tsx)*

### Clip
Un petit film des **30 dernières secondes** d'une partie, enregistré depuis le menu en jeu. Il reste sur le PC ;
on peut le **publier** dans son carnet. Voir [Les clips](./fonctionnalites/clips.md).
*Code : [clips.ts](../src/main/clips/clips.ts), [clipRecorder.ts](../src/renderer/src/clips/clipRecorder.ts)*

### Fil (du carnet)
Le premier écran du carnet : ce que les amis ont noté, écrit ou publié, et nos propres clips, du plus récent au plus
ancien (onglet « Amis »), ou les derniers avis publics des autres (« Tout le monde »). Voir [Carnet de jeux](./fonctionnalites/carnet.md). *Code : [feed.ts](../src/renderer/src/carnet/feed.ts)*

### Publication (du carnet)
Un clip qu'on a choisi de montrer à ses amis, avec quelques mots. Les amis en reçoivent l'**image** et le texte,
jamais la vidéo (trop lourde pour les messages des amis). Voir [Les clips](./fonctionnalites/clips.md).

### Série (du carnet)
Le nombre de semaines d'affilée où l'on a écrit quelque chose dans son carnet (une note, un avis, un clip publié).
N'est plus affichée depuis la refonte du Carnet (20/12/2026). Voir [Carnet de jeux](./fonctionnalites/carnet.md).

### Réaction rapide (du carnet)
Un petit mot qu'on pose sous l'avis d'un autre d'un seul geste : « Pareil ! », « Faut que j'essaie », « GG », « Mdr »,
« Pas d'accord ». Comme un J'aime, il fait partie du carnet de celui qui réagit. Voir [Carnet de jeux](./fonctionnalites/carnet.md).

### Conseil (du carnet)
Un jeu qu'on conseille à un ou plusieurs amis, avec un petit mot. Il ne part que vers l'ami choisi, jamais en public ;
l'ami peut dire « Merci ! », et on voit dans l'Activité s'il l'a suivi. *Code : [RecoSheet.tsx](../src/renderer/src/carnet/RecoSheet.tsx)*

### Carnet public
Un carnet que tous les joueurs de Gamer Room peuvent lire, même quand le PC de son auteur est éteint : ses fiches
restent sur les relais Nostr (messages durables). Éteint au départ. Voir la
[décision 0047](./decisions/0047-carnet-public-sur-nostr.md). *Code : [publicCarnet.ts](../src/main/carnet/publicCarnet.ts)*

### Message éphémère / message durable (Nostr)
Un message **éphémère** est transmis par le relais à ceux qui écoutent à ce moment-là, puis oublié (les messages
des amis). Un message **durable** est gardé par le relais : on peut le lire plus tard (le carnet public). Les nôtres
sont « remplaçables » : le relais ne garde que le dernier de chaque fiche.

### Pierre tombale
Un message qui remplace une fiche publiée par « effacé » (`{"gone":true}`). Comme le relais ne garde que le dernier
message d'une fiche, la pierre tombale l'efface chez lui. *Code : [publicCarnet.ts](../src/main/carnet/publicCarnet.ts)*

### Limite de débit (« rate limit »)
Le nombre de messages qu'un serveur accepte par minute. Au-delà, il répond « trop vite », et s'il insiste, il le
bloque un moment (« banned »). Gamer Room laisse tranquille un relais qui dit « trop vite » (15 min) et ne lui envoie
jamais plus que son budget. *Code : [nostrLink.ts](../src/main/social/nostrLink.ts)*

### Masque (CSS)
Une façon d'**effacer** un élément sur un bord, en douceur, sans rien poser par-dessus (`mask-image`). Les pages du
hub s'en servent à la place d'un voile ou d'une ombre : un masque n'a pas de couleur, donc pas de bord qui se voit
quand la page glisse. Voir [Les pages du hub](./fonctionnalites/pages-du-hub.md).

### Numéro de programme (pid)
Le numéro que Windows donne à chaque programme qui tourne. Gamer Room suit ceux du jeu pour savoir quand la partie
est finie. Piège : Windows **redonne** le numéro d'un programme fermé à un autre programme. Voir
[Lancement d'un jeu](./fonctionnalites/lancement-d-un-jeu.md#fermer-le-jeu).

### Jeux de chevet
Les 4 jeux qu'on met en avant en haut de son profil du carnet (ses préférés). Un coup de cœur y va tout seul s'il
reste de la place. Voir [Carnet de jeux](./fonctionnalites/carnet.md).

### Goûts en commun (compatibilité)
Le pourcentage affiché à côté d'un ami dans le carnet : 100 % = vous avez mis les mêmes notes aux jeux que vous avez
notés tous les deux (3 au moins). Chaque étoile d'écart en moyenne retire 25 %. *Code : `tasteMatch` dans
[carnet.ts](../src/shared/carnet.ts)*

### Copie de sauvegarde (« point »)
Une copie de **tous** les fichiers de partie d'un jeu à un moment donné, rangée dans
`Documents\Gamer Room\Sauvegardes`, au cas où. Dans le code, on dit encore « point » (`point.json`). Gamer Room ne
la remet jamais lui-même dans le jeu. Voir [Sauvegardes](./fonctionnalites/sauvegardes.md).
*Code : [savePoints.ts](../src/main/saves/savePoints.ts)*

### Ludusavi (et son manifeste)
Un logiciel libre qui sauvegarde les parties des jeux PC. Son **manifeste** est la grande liste qui dit, pour des
dizaines de milliers de jeux, dans quels dossiers ils rangent leurs parties (tirée de PCGamingWiki). Gamer Room lit
cette liste (pas le logiciel). *Code : [manifest.ts](../src/main/saves/manifest.ts)*

### Premier démarrage
Les écrans que Gamer Room montre juste après l'installation : compte, ton PC, magasins, jeux, style, amis, puis
« C'est prêt ». Réglage `firstRunDone`. Voir [Le premier démarrage](./fonctionnalites/premier-demarrage.md).
*Code : [FirstRun.tsx](../src/renderer/src/firstRun/FirstRun.tsx)*

### Compte Gamer Room
Un compte **facultatif** (e-mail + mot de passe) pour retrouver ses amis sur un autre PC ou après une réinstallation.
Il ne garde que le profil et le [coffre](#coffre-du-compte). Voir [Le compte Gamer Room](./fonctionnalites/compte-gamer-room.md).
*Code : [account.ts](../src/main/account/account.ts)*

### Coffre (du compte)
La clé secrète des amis, le pseudo et la liste d'amis, **fermés sur le PC** avant de partir au serveur des comptes,
qui le garde sans pouvoir l'ouvrir. Il a deux clés : le mot de passe et le [code de secours](#code-de-secours).
*Code : [accountCrypto.ts](../src/main/account/accountCrypto.ts)*

### Code de secours
20 caractères montrés UNE fois à la création du compte : la deuxième clé du [coffre](#coffre-du-compte). Avec lui, un
mot de passe oublié ne fait rien perdre ; sans lui, les amis du coffre sont perdus.

### Homographie
La transformation que subit une image plate quand on la regarde en perspective (un peu tournée) : ses 4 coins
bougent, et tout le reste suit, comme une photo d'un tableau prise de biais. Elle est fixée par 4 points. Gamer Room
s'en sert pour poser la copie de la jaquette de la fiche pile sur la boîte 3D de l'étagère (une `matrix3d` CSS),
pendant que l'une devient l'autre. Voir [Panneau de détails](./fonctionnalites/panneau-de-details.md).
*Code : [quadWarp.ts](../src/renderer/src/components/quadWarp.ts)*

### Courbe « ressort »
La façon dont une animation avance dans le temps. Un « ressort » part vite, dépasse un tout petit peu sa cible, puis
revient s'y poser, comme un objet au bout d'un ressort : le mouvement paraît vivant. En CSS, la fonction `linear()`
reprend les points d'un vrai ressort calculé à l'avance. Dans le menu sous le hub, le ressort est calculé **image par
image** : il garde son élan quand on change d'avis en route. Voir
[Le menu sous le hub](./fonctionnalites/etages-du-hub.md#le-tambour-et-les-ressorts).
Dans le [menu en jeu](./fonctionnalites/menu-en-jeu.md), le ressort est calculé à chaque image : on peut changer d'avis en
plein mouvement, il repart de là où il est, sans à-coup.
*Code : [floors.css](../src/renderer/src/floors/floors.css), [motion.ts](../src/renderer/src/floors/motion.ts) ·
[motion.ts](../src/renderer/src/gamemenu/motion.ts)*

### Gyroscope
Un capteur dans la manette (DualSense, DualShock 4, manettes Switch) qui mesure à quelle **vitesse** elle tourne,
en degrés par seconde. En additionnant ces vitesses au fil du temps, on sait de combien elle a tourné : Gamer Room
s'en sert pour viser les touches du clavier virtuel en bougeant la manette. Au repos, il ne dit jamais tout à fait 0
(la « dérive ») : il faut corriger. Voir [Recherche et clavier virtuel](./fonctionnalites/recherche-et-clavier-virtuel.md).
*Code : [padMotion.ts](../src/main/padMotion.ts), [useGyroPointer.ts](../src/renderer/src/input/useGyroPointer.ts)*

### Remappage (changer les touches)
Donner à un bouton de la manette une autre fonction que celle d'origine (ex. valider avec le bouton de droite).
Dans Gamer Room, ça se fait dans la fenêtre « Mes manettes », par **famille** de manette (PS5, PS4, Xbox, Switch Pro),
et ne vaut que dans Gamer Room (pas dans les jeux). Voir [Mes manettes](./fonctionnalites/mes-manettes.md).
*Code : [padRemap.ts](../src/renderer/src/input/padRemap.ts)*

### VID / PID
Deux numéros que chaque appareil USB ou Bluetooth donne à Windows : le **VID** dit la marque (054C = Sony, 057E =
Nintendo, 045E = Microsoft), le **PID** le modèle. Gamer Room s'en sert pour savoir quelle manette est branchée et la
dessiner. Voir [Mes manettes](./fonctionnalites/mes-manettes.md).
*Code : [identify.ts](../src/renderer/src/controllers/identify.ts), [windowManager.ts](../src/main/windowManager.ts)*

### Légende des contrôles
La petite bande en bas à droite qui dit quel bouton de la manette fait quoi, avec des dessins de boutons (le bouton à
presser est allumé). À la souris et au clavier, elle ne se montre pas : aucune touche n'est écrite.
*Code : [ControlHints.tsx](../src/renderer/src/components/ControlHints.tsx), [PadGlyph.tsx](../src/renderer/src/components/PadGlyph.tsx)*

### Navigation spatiale
À la manette, aller à l'élément le plus proche dans la direction poussée (en regardant où il est à l'écran),
plutôt qu'à « l'élément suivant » dans le code. *Code : [focusNav.ts](../src/renderer/src/input/focusNav.ts)*

### Distance de Damerau-Levenshtein
Le nombre de fautes de frappe pour passer d'un mot à un autre : une lettre en trop, en moins, remplacée, ou deux
lettres inversées. « leage » → « league » = 1. Sert à la recherche tolérante. *Code : [fuzzySearch.ts](../src/shared/fuzzySearch.ts)*

### Jaquette
L'image de couverture d'un jeu, téléchargée sur [SteamGridDB](#steamgriddb) et gardée sur le PC.
*Code : [covers.ts](../src/main/covers.ts)*

### Rideau
Une fenêtre plein écran, au-dessus de tout, qui couvre l'écran pendant les passages du hub au jeu et du jeu au hub.
Elle cache tout ce qui se passe derrière (launchers qui s'ouvrent, fenêtres qui clignotent) et affiche l'écran de
chargement. *Code : [curtain.ts](../src/main/curtain.ts)*

### Partition (d'une animation)
Dans les [animations de lancement](./fonctionnalites/animations-de-lancement.md) : la liste, écrite d'avance, de tout ce qui
bouge et à quelle heure (« la boîte va de là à là, entre 0,1 et 0,9 seconde »). Le hub et le rideau suivent la même : ils
dessinent donc la même image au même instant. *Code : [engine.ts](../src/renderer/src/film/engine.ts),
[score.ts](../src/renderer/src/film/score.ts)*

### Valise (du rideau)
Ce que le hub donne au rideau pour qu'il sache dessiner la même image que lui : ses mesures, le logo du jeu, ses couleurs,
des photos de la boîte 3D. Elle est prête avant qu'on appuie sur « Jouer ».
*Code : [kit.ts](../src/renderer/src/film/hub/kit.ts), [filmKit.ts](../src/main/film/filmKit.ts)*

### Voile (du plein écran)
Une fenêtre transparente posée un instant sur tout l'écran quand le hub passe en plein écran, ou en fenêtre. Elle montre
une photo du hub qui grandit pendant que le vrai change de taille dessous. *Code : [hubZoom.ts](../src/main/hubZoom.ts)*

### Bouclier
Le rideau en mode « toujours au-dessus » pendant un lancement : les launchers s'ouvrent derrière lui au lieu de
passer devant.

### Garde d'après annulation
Pendant la minute qui suit « Annuler » (ou jusqu'à la fin d'une mise à jour), Gamer Room ferme tout programme du jeu qu'un
magasin ou un launcher démarrerait quand même. Sans elle, le jeu surgissait par-dessus le hub quelques secondes après
l'annulation. Voir [Lancement d'un jeu](./fonctionnalites/lancement-d-un-jeu.md).

### Robot testeur, faux jeu, fond témoin, espion
Le robot joue à la place du joueur avec de **faux jeux** (petits programmes à la fenêtre rose, au comportement
réglable : lent, launcher, question, plantage…). Le **fond témoin** est une fenêtre verte rangée derrière Gamer
Room : du vert à l'écran = on a vu « le bureau ». L'**espion** lit l'écran 58 fois par seconde et note les couleurs.
Voir [Le robot testeur](./robot-testeur.md).

### Panneau des fenêtres
Le cadre au milieu de Gamer Room qui montre la fenêtre d'un autre programme (une connexion, une page web, un launcher), ou
la carte de Gamer Room qui la remplace, sans quitter Gamer Room. *Code : [launcherEmbed.ts](../src/main/launcherEmbed.ts)*

### Carte « Installer »
La carte de Gamer Room qui remplace la boîte d'installation d'un magasin : où installer, les cases à cocher, « Installer ».
C'est un **miroir** : la vraie boîte est cachée derrière, chaque clic y est fait tout de suite, et la carte montre ce
qu'elle répond. Voir [Installer un jeu](./fonctionnalites/installations.md).
*Code : [storeCard.ts](../src/main/installCard/storeCard.ts)*

### Mise au point
La façon dont la fenêtre d'un autre programme apparaît dans Gamer Room : le hub devient flou, et la fenêtre devient nette
sur place, en une demi-seconde, comme un appareil photo qui fait la mise au point. Jamais pour les fenêtres de Gamer Room.
Voir [la décision 0063](./decisions/0063-mise-au-point-des-fenetres.md).

### Masque du panneau
Une fenêtre transparente de Gamer Room posée juste au-dessus de la fenêtre montrée dans le panneau : sa bande
cache la barre de titre (« Fermer » à la place), son cadre arrondit les coins. Le milieu est vide, les clics y
passent. *Code : [panelMask.ts](../src/main/panelMask.ts)*

### Fenêtre appelée (ou empruntée)
La fenêtre d'un **autre** programme qu'un launcher ouvre pour le joueur : le plus souvent une page de connexion dans
le navigateur. Le panneau l'« emprunte » (il la montre), puis la remet à sa place sans la fermer.
Voir [Panneau des fenêtres](./fonctionnalites/panneau-des-fenetres.md). *Code : [summonedWindows.ts](../src/main/summonedWindows.ts)*

### Clignoter dans la barre des tâches
Ce que fait Windows quand une fenêtre veut passer devant mais n'en a pas le droit : son bouton clignote en orange
dans la barre des tâches (« elle demande l'attention »). Gamer Room écoute ce signe pour savoir qu'un launcher a
appelé une fenêtre pendant un lancement. *Code : `listenForFlashes` dans [summonedWindows.ts](../src/main/summonedWindows.ts)*

### Photo de la fenêtre (PrintWindow)
Une image de la fenêtre d'un autre programme, prise par Windows même quand elle est cachée. Le panneau l'affiche
pendant qu'il s'ouvre et se ferme, pour que la vraie fenêtre arrive et parte sans trou.
*Code : `captureWindow` dans [windowManager.ts](../src/main/windowManager.ts)*

### Volet (menu sur le côté)
Le menu qui glisse sur la gauche de l'écran, pour ce qui se fait **à la volée** : la musique, les amis, le son, un réglage. Dans le
hub, il s'ouvre avec ☰, la touche `M` ou un appui long sur le bouton Xbox / PS ; en jeu, avec l'appui long : c'est alors un des
deux menus en jeu, juste en dessous. Voir [Le menu en jeu, et le volet du hub](./fonctionnalites/menu-en-jeu.md).
*Code : [Volet.tsx](../src/renderer/src/gamemenu/volet/Volet.tsx)*

### Menu en jeu (Le volet, Un seul trait)
Le menu qui s'ouvre sur le côté, par-dessus le jeu, avec un appui long sur le bouton Xbox / PS. Dans la DA principale,
il y en a deux au choix : **Le volet** (un panneau à gauche, de vrais boutons) et **Un seul trait** (des mots et un trait
lumineux). « Personnaliser » y range ce qu'on veut. Voir [Le menu en jeu](./fonctionnalites/menu-en-jeu.md).
*Code : [gameOverlay.ts](../src/main/gameOverlay.ts), [GameMenu.tsx](../src/renderer/src/gamemenu/GameMenu.tsx)*

### Plein écran sans bordure (borderless)
La fonction clé de Gamer Room : la fenêtre du jeu est étirée sur tout l'écran, sans barre de titre ni bord.
Avantage par rapport au plein écran exclusif (juste en dessous) : on peut passer d'une fenêtre à l'autre
sans écran noir. *Code : [windowManager.ts](../src/main/windowManager.ts)*

### Plein écran « fait maison » (du hub)
Le hub ne prend pas le plein écran d'Electron : Gamer Room retire lui-même ses bords et lui donne la taille de
l'écran. Celui d'Electron rétrécissait d'1 pixel quand un autre programme prenait la main (flash noir).
*Code : `setHubFullscreen` dans [hub.ts](../src/main/hub.ts)*

### Plein écran exclusif
Le mode où le jeu prend le contrôle total de l'écran : aucune autre fenêtre ne se voit par-dessus lui. Certains jeux obtiennent
le même résultat avec une fenêtre « toujours au-dessus ». Gamer Room attend alors qu'ils **rendent l'écran** avant de montrer son
menu. *Code : [gameScreen.ts](../src/main/gameScreen.ts)*

### Photo du jeu (jeu figé)
L'image exacte de l'écran, prise à l'instant où le jeu est figé. Elle est posée devant lui pendant que le menu ou le hub
arrive : on ne voit rien de ce que fait le vrai jeu derrière. *Code : [gamePhoto.ts](../src/main/gamePhoto.ts)*

### G-Sync, FreeSync (écran qui suit le jeu)
D'habitude, un écran montre toujours le même nombre d'images par seconde. Avec G-Sync (Nvidia) ou FreeSync (AMD), c'est lui qui
s'adapte au jeu : pas d'image coupée en deux. Le piège : un jeu **figé** ne donne plus d'images, et tout l'écran ralentit avec lui.
*Voir : [le cache noir](./fonctionnalites/rideau.md#devant-un-jeu-fige-le-cache-noir)*

### SDL
Une bibliothèque gratuite que beaucoup de jeux utilisent pour ouvrir leur fenêtre, lire la manette et le clavier. Ses réglages se
donnent au jeu quand on le démarre. *Code : [gameEnvironment.ts](../src/main/gameEnvironment.ts)*

### Doublon
Le même jeu présent deux fois (ex. Rocket League sur Steam **et** sur Epic). Gamer Room garde les deux, mais
n'affiche qu'une boîte. Deux jeux sont « le même » si leur nom est identique, sans tenir compte des majuscules,
accents et symboles. *Code : [duplicates.ts](../src/shared/duplicates.ts)*

### Source
D'où vient un jeu : Steam, Epic, Battle.net, GOG, Riot, ou `pc` (trouvé par la détection générale des .exe).

## Les jeux et les launchers

### Launcher
Un programme qui sert à acheter, installer et lancer des jeux : Steam, Epic Games, Battle.net, Riot Client,
GOG Galaxy… On dit aussi « magasin » (*store*). *Liste : [knownLaunchers.ts](../src/main/knownLaunchers.ts)*

### Lancement par le magasin
Dans le code : `launchKind: 'store'`. Certains jeux ne se lancent pas en double-cliquant leur .exe : il faut passer par leur launcher (connexion au
compte, anti-triche, mises à jour). Gamer Room demande alors au launcher de lancer le jeu, puis reconnaît le jeu
quand une fenêtre apparaît dans son dossier.

### Jeu non installé
Un jeu que tu possèdes mais qui n'est pas sur le disque. Sa boîte est grise, avec un bouton « Installer ». Voir
[Installer un jeu](./fonctionnalites/installations.md).

### Anti-triche
Petit programme qui démarre avant certains jeux en ligne (BattlEye, EasyAntiCheat, Vanguard…) pour empêcher la
triche. Gamer Room ne le prend jamais pour le jeu et ne le saute jamais.

### Clé (de jeu)
Un code (ex. « ABCDE-12345-FGHIJ ») vendu par un site de clés (Instant Gaming, G2A…) : on l'entre dans un launcher
(Steam le plus souvent) et le jeu s'ajoute au compte, comme s'il y avait été acheté. Souvent moins cher que le
magasin du launcher. Voir [Magasin](./fonctionnalites/magasin.md).

### Place de marché
Un site de clés où ce sont des particuliers et des revendeurs qui vendent (G2A, Kinguin, Eneba, K4G…) : le site
n'est qu'un intermédiaire. Souvent le moins cher, mais sans la garantie de l'éditeur. Le contraire : un magasin
« officiel », qui achète ses clés aux éditeurs (Green Man Gaming, Fanatical…). *Code :
[dlCompare.ts](../src/main/shop/dlCompare.ts) (`MARKETPLACES`)*

### Comparateur de prix
Un site qui suit les prix d'un jeu chez des dizaines de magasins (DLCompare, CheapShark…). Le Magasin de Gamer Room
lit leurs listes, plutôt que chaque magasin un par un (beaucoup refusent les programmes). Voir
[la décision 0042](./decisions/0042-magasin-prix-par-des-comparateurs.md).

### Écran d'accueil (splash)
La petite image qu'un programme affiche pendant qu'il démarre (ex. le logo du Riot Client).

### Écran de lancement (intro)
L'animation d'ouverture de Gamer Room (titre, clic et ding), jouée pendant que le hub se prépare. Voir
[L'écran de lancement](./fonctionnalites/ecran-de-lancement.md).

## Electron et le code de l'appli

### Electron
L'outil qui permet de faire une appli de bureau avec les technologies du web : en gros, un navigateur Chrome
(pour l'interface) + Node.js (pour accéder au PC), emballés ensemble. Discord et VS Code sont faits avec.

### Processus principal (main)
La partie « cerveau » de l'appli, qui tourne avec Node.js et a accès au PC. Tout le dossier `src/main/`.
Voir [Vue d'ensemble](./vue-d-ensemble.md).

### Interface (renderer)
La partie qu'on voit, une page web faite en React. Elle n'a pas accès au PC. Tout le dossier `src/renderer/`.

### Preload
Le « pont » entre l'interface et le processus principal : la liste précise des demandes que l'interface a le droit
de faire (`window.api.xxx()`). *Code : [preload/index.ts](../src/preload/index.ts)*

### IPC
« Communication entre processus » : la façon dont l'interface envoie une demande au processus principal et reçoit
la réponse. Chaque demande a un nom de canal. *Code : [shared/ipc.ts](../src/shared/ipc.ts), [main/ipc.ts](../src/main/ipc.ts)*

### Node.js
Le moteur qui fait tourner du JavaScript en dehors d'un navigateur, avec accès aux fichiers et aux programmes du PC.

### Clé React (key)
Une étiquette donnée à un élément de l'interface (`key="…"`) : React s'en sert pour savoir si c'est le **même**
élément qu'avant (il le garde) ou un **nouveau** (il le recrée, et ses animations rejouent). Deux éléments voisins ne
doivent jamais avoir la même clé : React se trompe et peut garder un ancien élément à l'écran (voir
[Le rideau](./fonctionnalites/rideau.md), « Deux écrans de chargement l'un sur l'autre »).

### Clé de traduction
Le texte français écrit dans le code (`t('Retour')`) : il sert à retrouver la traduction dans le fichier de chaque
langue. À ne pas confondre avec la clé React. Voir [Les langues](./fonctionnalites/langues.md).
*Code : [i18n/index.ts](../src/shared/i18n/index.ts)*

### TypeScript
Du JavaScript avec des **types** : on précise ce que contient chaque variable (un texte, un nombre, un jeu…).
L'ordinateur vérifie qu'on ne se trompe pas avant même de lancer l'appli (`npm run typecheck`).

### React
La bibliothèque qui construit l'interface en petits morceaux réutilisables, les **composants**
(ex. `PcImport.tsx` = la fenêtre « Ajouter un jeu »).

### Composant
Un morceau d'interface React, dans un fichier `.tsx` (ex. un bouton, un menu, une fenêtre).

### JSON
Un format de fichier texte pour ranger des données, lisible par un humain : `{ "nom": "Hades II" }`.

### userData / %APPDATA%
Le dossier où chaque appli Windows range ses données : pour nous `%APPDATA%\Gamer Room\`
(`library.json`, `settings.json`, jaquettes).

### WebGL
La technique qui permet de dessiner de la 3D dans une page web avec la carte graphique. L'étagère l'utilise via
la bibliothèque **three.js** ; la lampe à lave l'utilise directement (WebGL2).

### Shader
Un petit programme exécuté par la carte graphique, pour chaque pixel en même temps. La lampe à lave est entièrement
dessinée par un shader. *Code : [lavaShader.ts](../src/renderer/src/lava/lavaShader.ts)*

### Raymarching
Une façon de dessiner de la 3D sans modèles : pour chaque pixel, on lance un rayon et on avance pas à pas, guidé par
une formule qui donne la distance jusqu'à la forme la plus proche. Pratique pour des formes molles qui fusionnent,
comme la lave. Voir [Apparence](./fonctionnalites/apparence.md).

### Bokeh
Les ronds de lumière flous qu'on voit sur une photo, derrière ce qui est net : une petite lumière lointaine
devient un disque doux. Le fond animé « Lucioles » en est fait. Voir
[Apparence](./fonctionnalites/apparence.md#plusieurs-fonds-animes).

### Palette
L'ensemble des couleurs de Gamer Room du moment (boutons, fond animé, teinte du verre). Elle vient de deux choix faits dans
Paramètres → Allure : « Couleur des boutons » et « Couleur du fond ». *Code : [palettes.ts](../src/shared/palettes.ts)*

### Rôle (d'une couleur)
Ce à quoi sert un élément coloré : se repérer, jouer, montrer un prix, une note, un ami… Avec les boutons « Normal », chaque
rôle a sa couleur. Voir [Apparence](./fonctionnalites/apparence.md#les-couleurs). *Code :
[roles.css](../src/renderer/src/theme/roles.css)*

### Verre (backdrop-filter)
L'effet des fenêtres et des menus : ce qui est derrière (la lave) se voit à travers, flou et teinté. En CSS, c'est
`backdrop-filter: blur(…)`. Voir [Apparence](./fonctionnalites/apparence.md).

### HLS (vidéo en morceaux)
Une façon d'envoyer une vidéo sur Internet en petits morceaux de quelques secondes, chacun disponible en plusieurs
qualités : le lecteur choisit la qualité selon la vitesse de la connexion. Les bandes-annonces de Steam sont en HLS
(fichier `.m3u8`), lues par la bibliothèque **hls.js**. Voir [Panneau de détails](./fonctionnalites/panneau-de-details.md).

### SteamGridDB
Un site communautaire de jaquettes de jeux. Gamer Room utilise son API, avec la clé du joueur s'il en a mis une,
sinon par le [serveur des jaquettes](#serveur-des-jaquettes). Une clé n'est jamais dans Git.

### Serveur des jaquettes
Notre petit programme chez [Cloudflare](#worker-cloudflare-workers-dev) qui garde la clé SteamGridDB de Gamer Room :
un joueur sans clé lui envoie ses demandes de jaquettes. Voir
[Le serveur des jaquettes](./fonctionnalites/serveur-des-jaquettes.md). *Code : [index.js](../server/jaquettes/src/index.js)*

### Worker Cloudflare (workers.dev)
Un petit programme que Cloudflare fait tourner pour nous dans ses centres du monde entier, sans machine à louer
(gratuit jusqu'à 100 000 demandes par jour). Son adresse finit par `.workers.dev`. On le met en ligne avec
[wrangler](#wrangler).

### wrangler
L'outil de Cloudflare, en ligne de commande : `npx wrangler deploy` met le serveur en ligne,
`npx wrangler secret put` lui donne un [secret](#secret-cloudflare), `npx wrangler tail` montre son journal en direct.

### Secret (Cloudflare)
Une valeur cachée (ex. une clé API) rangée chez Cloudflare et lue par le serveur seulement. Elle n'est écrite ni
dans le code ni dans Git, et personne ne peut la relire ensuite, même pas nous (on peut seulement la remplacer).

### Limite de demandes (« rate limit », 429)
Un nombre maximum de demandes par minute. Au-delà, le serveur répond « 429 : trop de demandes ». Le serveur des
jaquettes en met une par adresse Internet, pour qu'on ne puisse pas s'en servir comme d'une clé gratuite.


### Serveur des comptes
Notre deuxième [Worker Cloudflare](#worker-cloudflare-workers-dev), avec sa base [D1](#d1-base-de-donnees-de-cloudflare) :
il garde les comptes Gamer Room (e-mail, pseudo, empreinte de la [preuve](#preuve-du-mot-de-passe), coffre fermé).
Voir [Le compte Gamer Room](./fonctionnalites/compte-gamer-room.md). *Code : [index.js](../server/comptes/src/index.js)*

### D1 (base de données de Cloudflare)
Une petite base de données (du SQLite) rangée chez Cloudflare, que le serveur des comptes lit et écrit. Ses tables
sont dans [schema.sql](../server/comptes/schema.sql).

### Resend
Un service qui envoie des mails pour un programme (ici les codes à 6 chiffres du compte), depuis notre nom de domaine
`gamer-room.com`. Gratuit jusqu'à 100 mails par jour. Sa clé est un [secret](#secret-cloudflare) (`RESEND_KEY`).

### Nostr (relais)
Un réseau public et gratuit de **relais** : des serveurs tenus par des bénévoles qui font passer des messages
signés d'une identité à une autre. Gamer Room s'en sert comme boîte aux lettres pour les amis (messages chiffrés),
et pour le carnet public (messages durables, lisibles par tous).
Voir [Amis et partie vocale](./fonctionnalites/amis-et-partie-vocale.md). *Code : [nostrLink.ts](../src/main/social/nostrLink.ts)*

### Partie vocale (maillage)
Un groupe de joueurs (6 au plus) qui se parlent. Il n'y a pas de serveur : chaque PC est relié **en direct à chacun
des autres**, comme les fils d'un filet (un « maillage »). Voir la
[décision 0023](./decisions/0023-parties-vocales-en-maillage.md). *Code : [party.ts](../src/main/social/party.ts)*

### Code à 6 chiffres (code d'invitation)
Six chiffres, valables 10 minutes, qu'un joueur dit à un ami pour devenir amis. Ils servent de lieu de rendez-vous
sur Nostr. Voir la [décision 0022](./decisions/0022-code-d-invitation-a-6-chiffres.md).
*Code : [inviteCode.ts](../src/main/social/inviteCode.ts)*

### scrypt
Un calcul volontairement **lent et gourmand en mémoire** qui transforme un petit secret (ici le code à 6 chiffres)
en une grande clé. Sa lenteur décourage celui qui voudrait essayer tous les codes. Le compte Gamer Room s'en sert aussi
pour le mot de passe.


### Preuve (du mot de passe)
Ce que Gamer Room envoie au serveur des comptes à la place du mot de passe : un nombre tiré de lui par
[scrypt](#scrypt) puis [HKDF](#hkdf). Le serveur n'en garde que l'empreinte ; il ne peut pas retrouver le mot de passe.

### HKDF
Un calcul qui tire plusieurs clés différentes d'un même secret (« preuve » et « clé du coffre » à partir du mot de
passe), sans qu'on puisse passer de l'une à l'autre.

### Jeton de connexion
Un long code tiré au hasard que le serveur des comptes donne à un PC connecté, pour qu'il n'ait pas à redonner son mot
de passe. Rangé chiffré par Windows (`safeStorage`) dans `account.json`. *Code : [accountStore.ts](../src/main/account/accountStore.ts)*

### Clé publique / clé secrète (code permanent)
Deux nombres liés : la clé **secrète** reste sur le PC et sert à signer et chiffrer ; la clé **publique** se
montre à tout le monde et sert d'identité. Écrite en « npub1… », c'est le **code permanent** de Gamer Room (trop long à dicter : d'où le code à 6 chiffres).
*Code : [identity.ts](../src/main/social/identity.ts)*

### Chiffrement
Transformer un message en charabia que seul le destinataire peut relire. Les messages entre amis (NIP-44) et la
voix (WebRTC) sont chiffrés.

### WebRTC
La technologie de Chromium qui envoie du son (ou de la vidéo) **en direct** d'un ordinateur à un autre, sans passer
par un serveur. Utilisée pour la partie vocale. *Code : [voiceEngine.ts](../src/renderer/src/voice/voiceEngine.ts)*

### STUN / TURN
**STUN** : un serveur public qui dit à un PC son adresse vue d'Internet (derrière la box), pour que l'ami puisse le
joindre ; aucune voix n'y passe. **TURN** : un serveur qui fait passer la voix quand la connexion directe est
bloquée (pas encore utilisé par Gamer Room).

### API
Une « porte d'entrée » qu'un programme ou un site ouvre aux autres programmes pour leur répondre
(ex. l'API de SteamGridDB répond « voici les jaquettes de ce jeu »).

## Windows

### API Win32
Les fonctions que Windows met à disposition des programmes : trouver une fenêtre, la déplacer, enlever ses
bordures… Tout notre code Win32 est dans [windowManager.ts](../src/main/windowManager.ts).

### UI Automation
L'outil de Windows qui dit ce qu'il y a dans une fenêtre : ses textes, ses cases, ses boutons, et qui sait appuyer dessus
**sans la souris**. Il est fait pour les lecteurs d'écran des personnes aveugles. Gamer Room s'en sert pour montrer en gros
les boutons d'une fenêtre (à la manette), et pour lire la petite boîte « Installer » d'un magasin, dans un petit programme à
part. Voir [Lire une petite fenêtre](./fonctionnalites/panneau-des-fenetres.md#lire-une-petite-fenetre).
*Code : [windowReader/](../src/main/windowReader/index.ts)*

### Rapport HID et mode complet
**HID** est la famille de Windows des claviers, souris et manettes. Une manette PlayStation y envoie en continu des
**rapports** : de petits paquets d'octets (boutons, sticks, gâchettes…), chacun avec un numéro qui dit comment le
lire. En Bluetooth, elle commence en mode « simple » (sans gyroscope) ; dès qu'un programme lui demande ses données
d'étalonnage (Steam, un jeu, Gamer Room), elle passe en **mode complet** (avec le gyroscope) jusqu'à sa déconnexion.
Chromium ne comprend pas ce mode : c'est pourquoi le processus principal relaie ces manettes à l'interface. Voir
[Navigation](./fonctionnalites/navigation.md#les-manettes-playstation-passent-par-le-processus-principal).
*Code : [windowManager.ts](../src/main/windowManager.ts) (section 10), [padRelay.ts](../src/main/padRelay.ts)*

### Touches multimédia
Les touches « ⏯ ⏭ ⏮ » d'un clavier. Windows les donne au lecteur de musique utilisé en dernier (Spotify,
Deezer, un navigateur…), même s'il est caché. Gamer Room les « appuie » pour piloter la musique. Windows sait aussi
ce qui joue en ce moment (titre, artiste). *Voir : [Musique et vocal](./fonctionnalites/musique-et-vocal.md)*

### HWND
Le « numéro d'identité » d'une fenêtre dans Windows. Avec lui, on peut dire à Windows « mets cette fenêtre en
plein écran ».

### DLL
Un fichier de code partagé par plusieurs programmes. Les fonctions de Windows sont dans des DLL
(`user32.dll` pour les fenêtres, `kernel32.dll` pour les processus).

### koffi (FFI)
La bibliothèque qui permet à notre code JavaScript d'appeler les fonctions des DLL de Windows. **FFI** =
« appeler du code écrit dans un autre langage ».

### COM
Un vieux système de Windows pour ses « objets » (le son, les raccourcis…) : chaque objet a une liste numérotée de
fonctions, sa « vtable ». On l'utilise pour lister et changer la sortie du son.
Voir [Sortie du son](./fonctionnalites/sortie-du-son.md). *Code : [audioDevices.ts](../src/main/audioDevices.ts)*

### Processus
Un programme en train de tourner. Un jeu peut en lancer plusieurs (launcher, anti-triche, puis le vrai jeu).

### .exe
Un fichier programme Windows, qu'on lance en double-cliquant.

### .lnk (raccourci)
Un raccourci Windows (sur le bureau, dans le menu Démarrer) qui pointe vers un .exe.

### Registre Windows
Une grande base de réglages de Windows, rangée comme des dossiers (« clés »). Beaucoup de launchers y notent
leurs jeux. On le lit avec la commande `reg query`. *Code : [registry.ts](../src/main/pcGames/registry.ts)*

## Formats de fichiers des launchers

### VDF / ACF
Les formats de fichiers de Steam. Certains sont du texte (`"clé" "valeur"`), d'autres sont **binaires** (des
octets, illisibles à l'œil) et lus octet par octet. *Code : [steamVdf.ts](../src/main/steamVdf.ts)*

### Protobuf
Un format binaire inventé par Google, utilisé par Battle.net pour sa liste de jeux (`product.db`).

### Binaire
Un fichier qui n'est pas du texte lisible : il faut connaître son format exact pour le lire.

## Git, GitHub et la publication

### Dépôt (repository)
Le dossier du projet avec tout son historique, sur le PC et sur GitHub.

### Commit
Une sauvegarde du projet à un moment donné, avec un message qui dit ce qui a changé.

### Branche
Une copie de travail du projet. On travaille sur une branche pour ne pas toucher à `main` tant que ce n'est pas prêt.

### main
La branche « officielle ». Elle est protégée : on ne peut pas y envoyer de modifications directement.

### Pull Request (PR)
La demande d'ajouter les modifications d'une branche dans `main`. On peut y relire le code et en discuter.

### Issue (ticket)
Une fiche sur GitHub (onglet **Issues**) qui décrit un bug à corriger, avec des étiquettes. Écrire `Corrige #12`
dans une PR ferme l'issue n° 12 au merge. Voir [Tickets de bugs](./tickets-de-bugs.md).

### Étiquette (label)
Un mot coloré collé sur une issue ou une PR, pour trier. Chez nous : la gravité (`bloquant`, `gênant`, `mineur`) et
la machine (`chez-luca`, `chez-isaac`, `chez-les-deux`).

### Fusionner (merge)
Accepter une PR : les modifications de la branche entrent dans `main`.

### Tag
Une étiquette posée sur un commit précis, ex. `v0.2.0`. Chez nous, pousser un tag déclenche la publication
d'une version.

### GitHub Action
Un programme que GitHub lance tout seul à certains moments (ex. quand on pousse un tag). Chez nous, il fabrique
l'installateur. *Code : [release.yml](../.github/workflows/release.yml)*

### Release
Une version publiée sur GitHub, avec l'installateur à télécharger. Les Gamer Room installés s'en servent pour se
mettre à jour.
