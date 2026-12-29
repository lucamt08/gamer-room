# L'avant-lancement (A, puis A pour jouer)

**Mots-clés :** avant-lancement, confirmer avant de jouer, Lancer ce jeu, lancé par erreur, double appui, Prêt à
jouer, Jouer, Infos, Retour, boîte qui se décale, vers le haut, setStaged, stageRect, vague, clip-path, lueur coupée,
départ des cartes, saccadé, ressort, la boîte devient la jaquette, texte par-dessus, superposition, ordre d'arrivée,
pendant une partie, Reprendre le jeu, Partie en cours, bouton PS, écran bloqué, raiseStage, openStageInGame,
animation de lancement au choix, StageWords

**Fichiers :**
[LaunchStage.tsx](../../src/renderer/src/components/LaunchStage.tsx) ·
[launchStage.css](../../src/renderer/src/components/launchStage.css) ·
[ActionRow.tsx](../../src/renderer/src/components/ActionRow.tsx) ·
[PlayButton.tsx](../../src/renderer/src/components/PlayButton.tsx) ·
[stageRect.ts](../../src/renderer/src/shelf3d/stageRect.ts) ·
[launchLayout.ts](../../src/renderer/src/launchLayout.ts) ·
[ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

Dans l'accueil principal (l'étagère), **A** (ou `Entrée`) sur un jeu ne le lance pas tout de suite : on « monte »
vers lui, ses infos descendent d'en haut à côté de sa boîte, et c'est un **2e A** qui lance le jeu. Plus de jeu
lancé par erreur.

## Ce que voit le joueur

- **A sur le carrousel** (ou `Entrée`, ou **un clic sur le jeu du centre**) :
  - la **vraie boîte** du jeu (celle de l'étagère 3D) glisse vers la gauche, monte un peu, grandit un peu et se
    tourne vers ses infos ;
  - les autres cartes **s'écartent** de chaque côté, s'enfoncent et sortent de l'écran ;
  - la barre du haut, les onglets des bibliothèques et le nom du jeu sous l'étagère **descendent et s'effacent** ;
  - les infos du jeu **descendent d'en haut**, une ligne après l'autre, se poser à droite de la boîte (une fois sa
    place libre, voir « L'ordre d'arrivée » plus bas ; dans une colonne de 30 % de l'écran : un nom long passe à la
    ligne) : d'où vient
    le jeu, « Prêt à jouer » (ou « Mise à jour à faire », « À installer », « Installation en cours », « En pause »), son nom, le
    **temps de jeu**, la
    **dernière partie**, la **taille** (« 33,6 Go sur 78,2 Go » pendant un téléchargement, avec le **temps restant**), puis
    trois boutons en texte seul, avec un trait sous celui qui est choisi : **Jouer** (ou « Installer »,
    « Installation 42 % »), **Infos**, **Retour**.
- C'est l'**inverse du [menu sous le hub](./etages-du-hub.md)** : lui arrive par le bas (on descend), l'avant-lancement arrive
  par le haut (on monte vers le jeu).

| Pour… | Clavier / souris | Manette |
| --- | --- | --- |
| Choisir un bouton | `←` `→`, ou la souris | gauche / droite (stick ou croix) |
| Valider le bouton choisi (« Jouer » au départ) | `Entrée`, ou un clic | A |
| Voir la grande fiche du jeu (par-dessus) | `I`, ou « Infos » | View / Share |
| Revenir aux jeux | `Échap`, « Retour », ou un clic à côté | B |

- **Infos** : la grande fiche s'ouvre **par-dessus** l'avant-lancement. La boîte vole jusqu'à la place de la
  jaquette de la fiche et devient cette jaquette ([Panneau de détails](./panneau-de-details.md)) ; les infos de
  l'avant-lancement s'effacent. **B** referme la fiche : la jaquette retourne sur la boîte, les infos reviennent, le
  bouton choisi est gardé. « Jouer » dans la fiche lance le jeu depuis l'avant-lancement.
- **Retour** : tout est joué à l'envers. Les infos s'en vont d'abord (vite, en remontant un peu), puis la boîte
  reprend sa place, les cartes reviennent, et la barre du haut et le nom du jeu reviennent une fois les infos parties.
- **Jouer** : la boîte part de là où elle est vers l'écran de chargement (l'animation de lancement habituelle,
  [Le rideau](./rideau.md)). Un jeu pas installé : « Installer » ouvre la
  [carte « Installer »](./installations.md) et l'avant-lancement se referme.
- À la manette, la légende des contrôles (en bas à droite) montre Choisir, Valider, Infos, Retour.

### Pendant une partie

Quand le hub revient en pleine partie (appui court sur le bouton Xbox / PS), il revient **sur l'avant-lancement du
jeu en cours**, à chaque fois ([décision 0045](../decisions/0045-avant-lancement-pendant-la-partie.md)) :

- l'étiquette dit **« Partie en cours »**, et le premier bouton s'appelle **« Reprendre le jeu »** (déjà choisi) ;
- **Retour** le referme : on peut se promener dans le hub pendant que le jeu attend ;
- **A sur le jeu en cours**, dans le carrousel, le rouvre (comme hors partie : un appui ouvre, le suivant lance,
  ici reprend) ;
- **B sur le carrousel** ramène directement au jeu, comme avant.

### Avec une autre animation de lancement

Paramètres → Allure → « Quand un jeu se lance » : avec **Le trait**, **Lever de rideau** ou **Le titre**,
l'avant-lancement garde les mêmes boutons et les mêmes touches, mais pas la même allure. Ce sont le logo du jeu, « Jouer »,
son trait et la ligne d'infos **du hub** qui voyagent jusqu'à côté de la boîte, sans jamais la croiser
([qui passe d'abord](./animations-de-lancement.md#qui-passe-d-abord)) ; seuls « Prêt à jouer », « Infos » et « Retour »
s'ajoutent. Tout est raconté dans [Les animations de lancement](./animations-de-lancement.md).

Le reste de cette page parle de L'originale. Ce qui vaut pour toutes : les états d'`App.tsx` (sauf la durée du départ :
c'est l'animation qui dit quand tout est rentré), les doubles appuis, la souris qui doit bouger.

## Comment ça marche

### Pas de copie de la jaquette

C'est la **boîte 3D elle-même** qui bouge, dans l'étagère ([ShelfScene.ts](../../src/renderer/src/shelf3d/ShelfScene.ts),
`setStaged`). Avant, une copie de la jaquette (un élément de la page) volait au-dessus de l'étagère en tournant : au
moment où la copie laissait la place à la boîte 3D, ça se voyait (deux images pas tout à fait pareilles). Voir la
[décision 0033](../decisions/0033-confirmer-avant-de-lancer.md).

### Dans l'étagère 3D (`setStaged`)

- Chaque carte a sa valeur « avant-lancement » (0 = à sa place, 1 = décalée). Une **vague** la fait aller de sa
  valeur ACTUELLE à la cible, en un seul mouvement, avec un petit retard d'autant plus grand que la carte est loin du
  centre (`STAGE_IN`, `STAGE_OUT`). Changer d'avis en plein mouvement repart donc de là où chaque carte en est : rien
  ne saute.
- **Les courbes** : rien ne démarre à pleine vitesse depuis une place visible. Au départ, les autres cartes partent
  de l'arrêt et accélèrent (`LEAVE_EASE`) : le plus rapide se fait une fois sorties de l'écran, comme leur retour
  joué à l'envers. La boîte du jeu se pose comme un ressort sans rebond (`SETTLE`, sa propre durée). Avant
  (16/12/2026), les cartes partaient tout de suite à pleine vitesse : d'une image à l'autre, elles disparaissaient
  une par une (Isaac : « pas vraiment fluide, contrairement à quand le carrousel revient »).
- **L'ordre d'arrivée** (règle : un élément n'arrive que quand sa place est LIBRE, et un texte n'est jamais posé
  sur le hub qui bouge) :
  - A : le nom du jeu sous l'étagère et la barre du haut s'effacent tout de suite ; la boîte n'a quitté la place des
    infos qu'au bout de ~0,37 s (son ressort) et les cartes de droite partent en 0,54 s : les infos n'arrivent qu'à
    partir de 0,36 s (`launchStage.css`). Avant (16/12/2026), le titre arrivait à 0,18 s, par-dessus la boîte encore
    en route.
  - B : les infos s'effacent en 0,16 s, d'un seul bloc ; l'étagère attend 90 ms avant de repartir
    (`STAGE_OUT_HOLD`, seulement si l'avant-lancement était posé : en plein mouvement, la boîte s'arrêterait net) ;
    la barre du haut et le nom du jeu attendent 0,2 s (classe `stage-leaving` sur `.app`). Avant, les infos
    restaient presque entières 0,2 s pendant que le hub revenait dessous (Isaac : « les informations écrites du
    menu s'affichent pendant l'animation en superposition, c'est bizarre »).
  - Les fondus qui restent sont voulus : le voile des bords, et les infos qui s'effacent ou arrivent à une place vide.
- Où se pose la boîte : `STAGE_OFFSET` (à gauche du milieu de l'écran), `STAGE_LIFT` (de combien elle monte),
  `STAGE_SCALE` (de combien elle grandit), dans [launchLayout.ts](../../src/renderer/src/launchLayout.ts), à côté de
  la place de l'écran de chargement.
- La lueur est accrochée à la boîte (`cardAura.ts`) : elle bouge, grandit et tourne avec elle.
- **Lancement depuis l'avant-lancement** : `setLaunching` part de la place décalée, puis la boîte va vers l'écran de
  chargement comme d'habitude. Si l'avant-lancement est rangé pendant que la boîte est là-bas (fin de la partie),
  `dropStage` ajoute son décalage au trajet du lancement : rien ne bouge à l'écran.
- **Retour du hub pendant la partie** : le hub prend la main **avant** que les cartes reviennent. L'avant-lancement
  doit donc s'installer pendant que la boîte du jeu est encore sur sa place de l'écran de chargement. La mesurer à
  ce moment-là donnerait un trajet faux : sa place au repos est **recalculée** à partir du trajet du lancement (mesuré
  quand elle y était), et `raiseStage` (l'inverse de `dropStage`) installe l'avant-lancement d'un coup, sans rien
  faire bouger. Au retour des cartes (`setLaunching(false, …, keepStage)`), la boîte revient **d'un seul trajet** à sa
  place de l'avant-lancement, et les autres cartes restent écartées. Jamais « retour dans le carrousel, puis départ
  vers l'avant-lancement ».

### Les infos ([LaunchStage.tsx](../../src/renderer/src/components/LaunchStage.tsx))

- Leur place vient de l'étagère : [stageRect.ts](../../src/renderer/src/shelf3d/stageRect.ts) donne où se posera la
  boîte, et les infos se mettent juste à sa droite, quelle que soit la taille de l'écran.
- L'arrivée en cascade et le départ vers le haut sont en CSS
  ([launchStage.css](../../src/renderer/src/components/launchStage.css)), avec la courbe « ressort » du menu sous le hub.
- La classe `staging` sur `.app` fait descendre et s'effacer la barre du haut, les onglets et le nom du jeu.

### Les états (App.tsx)

| État | Ce qui se passe |
| --- | --- |
| `off` | Rien : le carrousel normal |
| `open` | Ouvert : la manette et le clavier ne servent qu'à lui (sauf si la grande fiche est ouverte par-dessus : c'est elle qui répond, et ses infos s'effacent, classe `is-covered`) |
| `leaving` | En train de se refermer (0,48 s : les infos s'en vont, puis le hub revient ; classe `stage-leaving` sur `.app`) |
| `launch` | Le jeu se lance depuis lui, ou une partie est en cours : la boîte reste décalée. Hub caché : il ne répond à rien. Hub revenu pendant la partie : il **répond** (`stageLive`), avec « Reprendre le jeu ». Il repasse à `off` à la fin de la partie |

Pendant une partie, deux choses le mettent dans l'état `launch` (`openStageInGame`) : le hub qui revient (l'effet
« hub rouvert pendant la partie »), et A / `Entrée` sur le jeu en cours dans le carrousel.

## Pièges et choses à savoir

- **Doubles appuis** : un A arrivé moins de **450 ms** après l'ouverture ne compte pas (`STAGE_GRACE_MS`) :
  c'est un double appui, pas un choix. `Entrée` gardée enfoncée (Windows la répète) ne compte qu'une fois
  (`useKeyboard.ts`) : sinon l'avant-lancement s'ouvrait et lançait le jeu dans la foulée. Pareil pour les **clics** :
  un double-clic sur le jeu l'ouvre, et son 2e clic, qui tombe sur « Jouer », « Retour » ou à côté, est ignoré.
- **Le clic sur le jeu du centre ouvre l'avant-lancement**, comme `Entrée` (`confirmShelfGame`, `App.tsx`). Il ouvrait
  la grande fiche « Infos » : à la souris, on n'arrivait pas au même endroit qu'au clavier et à la manette (Isaac,
  21/12/2026). La fiche reste à un clic : « Infos » dans l'avant-lancement.
- **Lueur coupée net** (vu le 16/12/2026) : la zone de l'étagère (`.shelf-scroll`) coupait tout ce qui dépasse. La
  boîte décalée est plus grande et plus haute : sa lueur et son reflet étaient coupés par un trait droit, en haut et
  en bas. La coupe se fait maintenant avec un `clip-path`, qui **s'ouvre en douceur** pendant l'avant-lancement.
  Un `overflow` qui change se serait vu d'un coup. Fermé, il laisse 100 px en haut, sinon c'est la lueur du carrousel
  au centre qui est coupée sous les onglets ([L'étagère 3D](./etagere-3d.md)).
- **L'écran sourd** (vu par Isaac le 19/12/2026, avec Zelda) : après un jeu lancé par l'avant-lancement, un appui
  court sur le bouton PS ramenait le hub sur « Jouer / Infos / Retour »… qui ne répondait ni à la manette ni au
  clavier. L'état `launch` voulait dire « le jeu se lance, ne touche à rien », même une fois le hub revenu. Depuis,
  il répond dès que le hub est à l'écran pendant la partie (`stageLive` dans `App.tsx`).
- **Une seule fois** (vu le 20/12/2026) : refermé avec « Retour », l'avant-lancement ne revenait plus aux appuis
  suivants. Il est maintenant rouvert à chaque retour du hub (`openStageInGame`).
- **Texte lisible sur une image claire** : un voile sombre et doux est posé derrière les infos (`launchStage.css`),
  seulement quand une image est derrière le carrousel. Le trait coloré qui était sous le nom du jeu a été retiré le
  22/12/2026 : un trait de couleur veut maintenant dire « bouton choisi ».
- Tant qu'il est ouvert, la manette et le clavier ne servent qu'à lui (pas de changement de jeu ni de bibliothèque).
  Il se referme tout seul si le jeu choisi disparaît ou change (bibliothèque mise à jour…) ou si une page ou une fenêtre s'ouvre
  (ouverte depuis la grande fiche, ex. « Modifier », elle ne le referme pas : il attend dessous).
  Un lancement qui n'a pas lieu (refusé…) le referme au bout de 4 s.
- La souris ne choisit un bouton que si elle **bouge** : sinon une souris immobile sur un bouton volerait le choix
  de la manette.
- Seulement dans l'accueil principal. Dans les DA de test (`AppConsole.tsx`), A ouvre la fiche du jeu, où « Jouer » est déjà
  choisi ; le bouton Menu ☰, lui, lance tout de suite ([leurs commandes](./accueil.md#les-commandes)).
- Animations réduites (réglage de Windows) : la boîte et les cartes vont directement à leur place.

## Pour aller plus loin

- [L'étagère 3D](./etagere-3d.md) : comment les boîtes sont dessinées.
- [Le menu sous le hub et le bandeau](./etages-du-hub.md) : ce qui arrive par le bas.
- [Panneau de détails](./panneau-de-details.md) : la grande fiche du jeu (bouton Infos).
- [Le rideau](./rideau.md) : l'animation de lancement.
