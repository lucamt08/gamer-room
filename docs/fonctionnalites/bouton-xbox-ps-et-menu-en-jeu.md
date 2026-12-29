# Bouton Xbox / PS et menu en jeu

**Mots-clés :** bouton Guide, bouton PS, bouton maison, home, appui court, appui long, menu en jeu, overlay,
Reprendre le jeu, Quitter le jeu, Remettre en plein écran, retour au hub, pause, jeu figé, Xbox Game Bar, overlay Steam,
Steam Input, DualSense, XInput, HID, priorité de la manette, clip des 30 dernières secondes, avant-lancement en
partie, Partie en cours, Retour à Gamer Room figé, animation de lancement, leaveUnderCurtain, photo du jeu, saccade,
plein écran exclusif, toujours au-dessus, le jeu tient l'écran, résolution bizarre, 640 × 480, menu invisible, écran noir au
retour, Baldur's Gate 3, SDL, bouton ☰, touche M, volet du hub, Revenir au hub, demande au hub, HubOrder, Quitter Gamer Room

**Fichiers :**
[guideButton.ts](../../src/main/guideButton.ts) ·
[gamepads.ts](../../src/main/gamepads.ts) ·
[gameOverlay.ts](../../src/main/gameOverlay.ts) ·
[pages.ts](../../src/shared/pages.ts) (ce que le menu peut demander au hub) ·
[gamePhoto.ts](../../src/main/gamePhoto.ts) (la photo du jeu) ·
[gameScreen.ts](../../src/main/gameScreen.ts) (les jeux qui tiennent l'écran) ·
[gameEnvironment.ts](../../src/main/gameEnvironment.ts) ·
[GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx) ·
[GameShot.tsx](../../src/renderer/src/gamemenu/GameShot.tsx) ·
[game-shot.css](../../src/renderer/src/gamemenu/game-shot.css) ·
[readShot.ts](../../src/renderer/src/readShot.ts) ·
[GameMenu.tsx](../../src/renderer/src/gamemenu/GameMenu.tsx) (DA principale) ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (DA de test) ·
[controllerPriority.ts](../../src/main/controllerPriority.ts) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[hub.ts](../../src/main/hub.ts) ·
[PartyPanel.tsx](../../src/renderer/src/party/PartyPanel.tsx) (la partie vocale, dans les DA de test)

## En une phrase

Le bouton « maison » de la manette (logo Xbox ou PS) est surveillé en permanence, même quand le hub est caché :
**appui court** = ouvrir Gamer Room, **appui long** = un menu sur le côté de l'écran, par-dessus le jeu (ou le hub).

## Ce que voit le joueur

| Situation | Appui court | Appui long (0,6 s) |
| --- | --- | --- |
| Gamer Room fermée (icône près de l'horloge) ou derrière | Le hub s'ouvre en plein écran | Le **menu du hub** (voir plus bas), sans jeu |
| En jeu | Le hub apparaît sur l'**avant-lancement du jeu en cours**, avec **« Reprendre le jeu »** déjà choisi | Le **menu en jeu** sur le côté |

**Appui court en jeu** (DA principale) : on retombe **à chaque fois** sur l'[avant-lancement](./avant-lancement.md)
du jeu en cours (sa boîte à gauche, « Partie en cours », et les boutons **Reprendre le jeu**, Infos, Retour). Un
appui sur A reprend la partie. « Retour » le referme pour se promener dans le hub ; valider sur le jeu en cours dans
le carrousel le rouvre, et Retour sur le carrousel ramène directement au jeu
([décision 0045](../decisions/0045-avant-lancement-pendant-la-partie.md)).

**Appui long en jeu** : le menu s'ouvre à côté du jeu, assombri et **figé** pendant ce temps-là. Ce qu'il y a dedans
dépend de la DA :

- **DA principale** : « Le volet » ou « Un seul trait », au choix (Paramètres → Menus → « Le menu pendant une partie »), à gauche.
  Musique, amis, son, succès, clip, paramètres… : le joueur choisit ce qu'il y met. Tout est dans
  [Le menu en jeu, et le volet du hub](./menu-en-jeu.md).
- **DA de test** : un panneau de **verre** à droite (il floute l'image du jeu derrière lui), avec Reprendre le jeu, Clip
  des 30 dernières secondes ([Les clips](./clips.md)), Remettre en plein écran, Partie vocale, Volume, Sortie du son
  ([Son](./sortie-du-son.md)) et Quitter le jeu.

Un ami appelle ? L'appui long ouvre directement la page [Amis](./amis-et-partie-vocale.md), pour répondre (« Partie vocale » dans
une DA de test).

**Dans le hub**, le même appui long ouvre ce menu par-dessus le hub, sans rien de ce qui parle d'un jeu. Rien n'est figé.

- **DA principale** : toujours « Le volet », avec sa propre liste ([Dans le hub](./menu-en-jeu.md#dans-le-hub)). Le bouton ☰ de la
  manette, celui en haut à gauche de l'écran et la touche `M` l'ouvrent aussi, d'un simple appui.
- **DA de test** : la partie vocale, le volume, la sortie du son, **Fermer le menu**. (☰ y lance le jeu choisi : il n'ouvre ce menu
  que si un ami appelle.)

C'est aussi vrai quand le hub a été ouvert PENDANT un jeu (appui court) : tant que le hub est à l'écran, c'est le menu du
hub, et il ne touche pas au jeu ([décision 0023](../decisions/0023-parties-vocales-en-maillage.md)). Dans « Le volet », la première
ligne est alors « Reprendre ».

Pendant l'écran de chargement d'un jeu, l'appui long ne fait rien ; si un jeu se lance ou se ferme, le menu se ferme.

(Pour éteindre tout ça : Paramètres → Manette → « Le bouton Xbox ou PS ouvre le menu ».)

## Comment ça marche

### Lire le bouton ([guideButton.ts](../../src/main/guideButton.ts))

- **Manette Xbox** : lue toutes les 50 ms par XInput (la fonction de Windows pour les manettes Xbox).
- **Manette PlayStation** : lue directement (HID), et Gamer Room cherche les nouvelles manettes toutes les 3 s.
- [gamepads.ts](../../src/main/gamepads.ts) rassemble les deux (Xbox et PlayStation) et garde le dernier état de
  chaque manette PlayStation ; la lecture elle-même est dans [windowManager.ts](../../src/main/windowManager.ts)
  (section 10). Il sert aussi au [panneau des fenêtres](./panneau-des-fenetres.md), au relais des manettes
  PlayStation vers l'interface (`padRelay.ts`) et au gyroscope (`padMotion.ts`).

Ce n'est **pas** la même lecture que la navigation dans le hub (Gamepad API de Chromium) : celle-ci ne marche que
quand le hub est affiché et a la main. Seule exception : les manettes PlayStation lues ici sont aussi **relayées** à
l'interface, car Chromium ne les comprend plus en Bluetooth « mode complet » (voir
[Navigation](./navigation.md#les-manettes-playstation-passent-par-le-processus-principal)).

### Le principe : le jeu se fige, sa photo prend sa place

Ouvrir le menu ou le hub, c'est prendre la main au jeu. Et un jeu qui perd la main réagit : il se réduit, change de
taille, devient noir… Le joueur le voyait disparaître et revenir. Donc, pour le menu **et** pour le hub, toujours dans
cet ordre :

1. **à l'instant de l'appui**, le jeu est **figé** (`pauseAtPress`) : son image s'arrête net, et il ne peut plus réagir à
   rien ;
2. Gamer Room prend une **photo** de l'écran, exactement la même image ;
3. la photo est posée devant le jeu : rien ne change à l'écran, et le vrai jeu peut bouger derrière elle sans qu'on le
   voie ;
4. au retour, le jeu reprend la main **puis** se réveille, **sous** sa photo. Elle ne s'efface (0,18 s) qu'une fois le jeu
   **vraiment** revenu ([gameScreen.ts](../../src/main/gameScreen.ts), `waitGameInPlace`).

```mermaid
sequenceDiagram
    actor J as Joueur
    participant G as Gamer Room
    participant P as Photo du jeu
    participant X as Le vrai jeu
    J->>G: appui sur le bouton
    G->>X: figé tout de suite
    G->>P: prise en 30 ms, posée devant lui
    G-->>J: le menu (ou le hub) arrive
    Note over X: Il peut se réduire,<br/>devenir noir : ça ne se voit pas
    J->>G: « Reprendre »
    G->>X: reprends la main, réveille-toi
    X-->>G: je suis là
    G->>P: efface-toi
    Note over J: Le jeu continue
```

**La photo** ([gamePhoto.ts](../../src/main/gamePhoto.ts)) doit être la même image que le jeu **au point près**, sinon on
la voit arriver :

- elle est copiée directement depuis l'écran, en 30 ms (`copyScreen`). La capture d'Electron, bien plus lente (une
  demi-seconde), ne sert que de secours ;
- elle n'est pas compressée (BMP). En JPEG, les petits textes colorés bavaient ;
- elle est posée **point pour point** (`fitShot`, [readShot.ts](../../src/renderer/src/readShot.ts)), même si Windows
  agrandit tout à 125 ou 150 % ;
- elle n'est **jamais écrite sur le disque**. Il n'y en a qu'une à la fois, à l'adresse `cover://jeu/…`, et elle est
  oubliée dès qu'elle ne sert plus ;
- nos notifications n'y sont pas (`setContentProtection`, [toastWindow.ts](../../src/main/toastWindow.ts)) : celle qui
  était à l'écran serait restée collée sur l'image du jeu.

**Jamais figés** : les jeux **Riot**, à cause de leur anti-triche. Et si le jeu n'a déjà plus la main au moment de l'appui
(le joueur est dans un autre programme), il range peut-être encore sa fenêtre : il est figé dès qu'il a fini
(`freezeOnceTidy`).

**Appuyer pendant que le jeu revient** : l'appui n'est pas perdu, il est fait dès que le jeu est là (`onceGameIsBack`).

Chez Isaac, avec Baldur's Gate 3 (28/12/2026) : le menu est là en 0,13 s (0,26 s la première fois), le hub en 1 s, et le jeu
revient en 1,3 s.

### Appui court en jeu (`openHubDuringGame`)

Même principe que les autres transitions (voir [le rideau](./rideau.md)) : le rideau couvre le jeu, le hub apparaît
dessous et se dessine, le rideau se lève, puis les cartes reviennent. Le jeu reste figé tant que le hub est là : sinon
certains jeux recevaient aussi les boutons de la manette, et il ralentissait le retour des cartes.

« Reprendre le jeu » (`resumeGame`) fait l'inverse :

1. les cartes repartent (le retour joué à l'envers), et le rideau prend la suite ;
2. le hub se cache **pendant que le jeu est encore figé** : un jeu qui tient l'écran le rendrait en voyant une fenêtre
   bouger (voir plus bas) ;
3. le rideau s'ouvre sur la **photo** du jeu, ou reste sur le noir absolu avec L'originale (voir
   [le rideau](./rideau.md#reprendre-le-jeu-aussi-sur-du-noir-en-plus-court)), qui n'a donc pas besoin de photo ;
4. le jeu se réveille dessous, reprend tout l'écran s'il l'avait perdu (`giveWholeScreen`), et se montre.

Il n'est pas revenu ? Le hub se rouvre : le joueur ne reste jamais devant du noir.

**Ce que le hub montre en revenant** (DA principale, `App.tsx`) : l'avant-lancement du jeu en cours, à chaque fois
(`openStageInGame`). Les cartes sont encore « parties » quand il s'installe : la boîte du jeu revient donc **d'un
seul trajet** à sa place de l'avant-lancement, sans repasser par le carrousel (`raiseStage`, voir
[L'avant-lancement](./avant-lancement.md#pendant-une-partie)). Cet écran **répond** tant que le hub est à l'écran
(`stageLive`) ; avant le 19/12/2026, il restait affiché en mode « le jeu se lance », donc sourd à la manette et au
clavier : Isaac est resté bloqué devant.

Le hub arrive avec la lave **embrasée** du rideau (aux couleurs du jeu), la garde 0,35 s (le temps que le rideau se
lève : on ne voit pas le passage), puis elle reprend ses couleurs et sa taille en ~1,5 s
(`BURST_MS` dans `LavaBackground.tsx`, `calming` dans `LavaRenderer.ts`). Avant, elle restait embrasée 1,5 s puis se
calmait lentement : ça traînait ~4 s.

### Le menu en jeu ([gameOverlay.ts](../../src/main/gameOverlay.ts))

- C'est une **2e fenêtre** Electron, transparente, sans bordure, « toujours au-dessus », qui couvre l'écran du jeu.
- Elle charge la même interface que le hub, avec `#overlay` à la fin de l'adresse.
  [GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx) y montre le menu de la DA : `gamemenu/` pour la DA
  principale ([Le menu en jeu](./menu-en-jeu.md)), `OverlayPanel.tsx` pour les DA de test. La même fenêtre sert en jeu et
  par-dessus le hub.
- Créée **d'avance**, cachée, 2,5 s après l'arrivée du jeu à l'écran (`prepareOverlay`), puis gardée : la réafficher est
  instantané. Avant, la première ouverture d'une partie prenait une seconde de plus.
- **Les clips s'arrêtent de filmer** dès que le menu s'ouvre (`freezeClips`), et reprennent quand il se referme : un
  clip finit juste avant le menu, jamais sur lui. Voir [Les clips](./clips.md).
- Le fond est la **photo du jeu figé** ([GameShot.tsx](../../src/renderer/src/gamemenu/GameShot.tsx)). Le verre du panneau
  des DA de test la floute (`backdrop-filter`), comme celui du hub floute la lave ; « Le volet » reçoit en plus une
  **petite** photo, floutée d'avance (moins de travail pour la carte graphique). Par-dessus le hub, seulement cette petite-là :
  le hub reste visible, et vivant, derrière ([Le verre du volet](./menu-en-jeu.md#le-verre-du-volet)).
- **L'ouverture, dans l'ordre** : la fenêtre est affichée **invisible** (opacité 0), la photo et le menu s'y dessinent
  (`paintAck.ts`, comme le rideau), elle devient visible, et **alors seulement** elle prend la main au jeu. À ce moment-là,
  elle ne montre encore que la photo : rien n'a changé à l'écran. Un fond noir se glisse devant le vrai jeu
  ([pourquoi](./rideau.md#devant-un-jeu-fige-le-cache-noir)), puis le menu entre (`IPC.overlayEnter`) : il **glisse** depuis
  son bord, sans changer de taille.
- **La fermeture, dans l'ordre** (`hideOverlay`, puis `giveScreenBack`) : le menu repart vers son bord ; on attend que le
  bouton qui l'a fermé soit relâché (0,4 s au plus, sinon il compterait aussi pour le jeu) ; le jeu se réveille **sous** sa
  photo ; elle s'efface (`UNFREEZE_MS`). Le main donne le rythme à l'interface (`IPC.overlayClosing` : `'panel'`, puis
  `'photo'`, puis `'hidden'` quand il n'y a plus rien à l'écran : la page arrête alors d'écouter la musique et le reste).
- **« Remettre en plein écran »** est fait une fois le jeu **revenu** : demandé avant, ça attendrait chez lui, et tomberait
  au pire moment.
- **La durée de la sortie dépend du menu** (`exitMs`) : `EXIT_MS` pour les DA de test, `MENU_EXIT_MS` en jeu et
  `MENU_HUB_EXIT_MS` par-dessus le hub pour la DA principale. L'interface a ses propres durées, un peu plus courtes
  (`motion.ts`) : changer l'une = changer l'autre.
- **« Quitter le jeu » et « Revenir au hub »** : dans la DA principale, le menu sort d'abord, puis le rideau couvre
  l'écran (`leaveMenuThen`). Coupé d'un coup, un menu qui prend la moitié de l'écran disparaîtrait d'une image à l'autre.
  Les autres fermetures (Alt+Tab, jeu fermé) restent immédiates : autre chose prend l'écran.
- **« Revenir au hub »** fait comme un appui court (`openHubDuringGame`) : le hub revient sous le rideau, le jeu attend.
- **« Quitter Gamer Room »** n'existe que par-dessus le hub (`quit-app`) : le menu sort, puis l'appli se ferme, comme depuis son
  icône près de l'horloge. Un jeu en pause derrière le hub repart tout seul (`will-quit`, [index.ts](../../src/main/index.ts)) :
  jamais un jeu laissé figé.
- **Il suit la DA choisie** : sa fenêtre reçoit les mêmes classes que le hub (`theme/look.ts`). Le panneau des DA de test
  (Cinéma : sobre, choix clair ; Pop : plein, cadre de couleur ; sinon le verre d'origine) est habillé par
  [da-surfaces.css](../../src/renderer/src/theme/da-surfaces.css), voir [Les DA Cinéma et Pop](./da-cinema-et-pop.md).

### Ce que le menu demande au hub (`askHub`)

Le menu et le hub sont **deux fenêtres**. Certaines choses, seul le hub sait les faire : montrer la fenêtre où l'on se connecte à
Spotify, « Voir et changer les touches », le carnet d'un ami… Le menu les lui **demande**
([la liste](./menu-en-jeu.md#ce-que-le-menu-demande-au-hub)), en passant par le main :

```mermaid
sequenceDiagram
    participant M as Le menu
    participant G as gameOverlay.ts
    participant H as Le hub
    M->>G: que le hub fasse ça
    G-->>M: ferme-toi
    Note over G,H: En pleine partie, le hub revient d'abord,<br/>comme après un appui court
    G->>H: fais-le
    Note over H: runOrder (App.tsx)
```

**En pleine partie, le hub revient avant** : le menu sort, le rideau couvre le jeu, le hub apparaît, le rideau se lève
(`goToHub`), et la demande ne part qu'à ce moment-là (`onShown`) : plus tôt, la page s'ouvrirait cachée sous le rideau. Le jeu, lui,
attend en pause derrière : « Reprendre » le retrouve où il était. Le hub ne peut pas revenir ? Rien n'est demandé, et le jeu repart.

Le hub, lui, garde la demande (`asked`, App.tsx) et ne la fait qu'**après** s'être aperçu qu'il est revenu. En revenant, il se remet
sur le jeu en cours et referme ce qui était ouvert ; sur un PC très chargé, la demande arrivait avant : la page s'ouvrait, et ce retour
la refermait aussitôt. (Reproduit le 29/12/2026 en ralentissant sa fenêtre vingt fois.) Hub **fermé** pendant la partie : la demande
l'attend dans le main (`waitingOrder`), et il vient la chercher une fois ouvert.

Les messages entre les trois ([ipc.ts](../../src/shared/ipc.ts)) :

| Message | De → vers | Ce qu'il dit |
| --- | --- | --- |
| `overlay:open` | hub → main | Ouvre le menu par-dessus moi (☰, `M`, un ami qui appelle), sur sa liste ou sur une page |
| `overlay:opened` | main → menu | Dessine-toi : le jeu, sa photo, le menu choisi, la page demandée |
| `overlay:enter` | main → menu | (en jeu) Tout est prêt dessous, tu peux entrer |
| `overlay:action` | menu → main | Reprendre, remettre en plein écran, revenir au hub, quitter |
| `overlay:ask-hub`, puis `overlay:hub-order` | menu → main → hub | Une demande au hub |
| `overlay:hub-order-waiting` | hub → main | Je viens de m'ouvrir : le menu m'avait demandé quelque chose pendant que j'étais fermé ? |
| `overlay:over-hub` | main → hub | Le menu est posé sur toi : tu n'as plus la main, mais on te voit, continue de bouger |
| `overlay:glass` | menu → main | Une nouvelle photo du hub, pour mon verre : une couleur vient de changer |
| `overlay:closing` | main → menu | Où en est la fermeture |

Seule la fenêtre du menu a le droit de choisir (`accepts`), et seulement ce qui est connu (`cleanHubOrder`).

### Les jeux qui tiennent l'écran à eux tout seuls ([gameScreen.ts](../../src/main/gameScreen.ts))

La plupart des jeux sont dans une fenêtre, et une autre peut se poser dessus. Quelques-uns prennent l'écran **pour eux** :
le plein écran « exclusif », ou une fenêtre « toujours au-dessus » de toutes les autres (Baldur's Gate 3, Divinity:
Original Sin 2). **Rien ne se voit par-dessus eux** : ni le menu, ni le hub, ni même le Gestionnaire des tâches. Notre
fenêtre a beau être devant, avec la main, l'écran montre toujours la dernière image du jeu (filmé le 27/12/2026).

Le jeu doit donc **rendre l'écran**, et lui seul peut le faire : quand il apprend qu'il n'a plus la main, il range sa
fenêtre (souvent, il la réduit). Tout se passe derrière sa photo :

| Étape | Ce qui se passe | Pourquoi |
| --- | --- | --- |
| **À l'appui** | Figé, photographié, comme les autres ; puis le menu ou le rideau prend la main | Rien ne bouge à l'écran |
| **Il rend l'écran** | Il repart **un instant** (`pauseOnceGiven`), et le menu entre dès que l'écran est libre | Figé, il ne le rendrait jamais |
| **Il finit de se ranger** | Il n'est figé de nouveau qu'après (`watchTidying`) | Figé **au milieu**, il se perd (voir dessous) |
| **Au retour** | Il rouvre d'abord une fenêtre ordinaire, avec ses bordures, puis reprend l'écran un tiers de seconde après. Notre image reste devant, et il passe par-dessus en le reprenant | Sinon, on voyait l'image du jeu se décaler |
| **Une fois revenu** | Plus **aucune** fenêtre ne bouge, même derrière lui (`park`, `lowerOnceGiven`) | Il rendrait l'écran aussitôt |

Un jeu vraiment « exclusif », lui, ne peut pas reprendre l'écran si une fenêtre le couvre : notre image s'écarte donc
**avant** son retour (`stepAside`).

::: danger Jamais figé au milieu
Le 27/12/2026, Baldur's Gate 3 est revenu en **640 × 480**, et tout Windows avec lui (barre des tâches minuscule). Il avait
été figé pendant qu'il réduisait sa fenêtre. À son réveil, il finissait de la réduire alors qu'on lui rendait la main : il a
cru que sa taille était celle d'une fenêtre réduite. Depuis, on attend qu'il ait **fini**, à des signes : il est réduit et
il répond à Windows ; ou il est toujours là, il répond, et plus rien ne bouge. On ne lui rend pas non plus la main avant.
:::

Combien de temps attendre ? Ça dépend du jeu, et Gamer Room **l'apprend** pendant la partie (`TidyHabit`) : 1,5 s la
première fois, puis 0,3 s pour un jeu qui reste en place. S'il ne rend vraiment pas l'écran, le menu ou le hub renonce, et le
jeu reprend la main : jamais un menu que personne ne voit.

**Le mieux est qu'il n'en arrive jamais là.** Un jeu figé avant de perdre la main n'a rien remarqué. Et beaucoup de jeux
confient leur fenêtre à une bibliothèque très répandue, **SDL**, qui a des réglages officiels pour ne pas se réduire ni passer
« toujours au-dessus ». Gamer Room les donne au jeu en le démarrant
([gameEnvironment.ts](../../src/main/gameEnvironment.ts)), mais seulement quand il démarre **lui-même** le `.exe` : donnés à
Steam, ils vaudraient pour tous les jeux qu'il lance.

### « Quitter le jeu » (`quitGameFromMenu`)

1. Le menu sort (DA principale), et le rideau « Retour à Gamer Room… » couvre l'écran ;
2. **puis** on demande au jeu de se fermer, comme un clic sur sa croix (`WM_CLOSE`) ;
3. la fin de partie ramène le hub sous le rideau, qui se lève.

Si le jeu est encore là après 6 s, il demande sûrement « Voulez-vous vraiment quitter ? » : on le remet devant. Si le
joueur redemande « Quitter », c'est que le jeu ignore la demande : on le ferme de force.

**Sauf si le jeu est simplement lent à se fermer.** Elden Ring met une vingtaine de secondes : sa fenêtre reste là,
mais elle **ne répond plus** à Windows (ou elle est déjà cachée). Ce n'est pas une question posée au joueur : le
remettre devant montrait une fenêtre figée, puis un écran noir, puis de nouveau « Retour à Gamer Room… ». Dans ce
cas (`wm.isWindowHung`, ou fenêtre plus visible), « Retour à Gamer Room… » reste affiché et on attend encore,
45 s au plus (`QUIT_WAIT_MAX`). Une fenêtre qui pose une vraie question, elle, répond à Windows.

**« Retour à Gamer Room… » ne reste jamais affiché sans fin.** Le 19/12/2026, après « Quitter » sur Zelda, le jeu
était fermé mais l'écran restait figé : Gamer Room croyait qu'un programme du jeu tournait encore. Deux protections
depuis, expliquées dans [Lancement d'un jeu](./lancement-d-un-jeu.md#fermer-le-jeu) : un numéro de programme repris
par un autre programme est oublié, et une fois la fenêtre du jeu fermée, ses programmes restés en arrière-plan ne
sont attendus que **3 s** après « Quitter ».

### Avec une autre animation de lancement

L'animation choisie dans les Paramètres (voir [Les animations de lancement](./animations-de-lancement.md)) vaut aussi ici :

- **Appui court** : le rideau se referme sur la **photo** du jeu, à la façon de l'animation, puis le hub continue le même
  geste (`filmCover`, puis `filmArrive`). **« Reprendre »** : l'inverse. Le rideau s'ouvre sur la photo (`filmLeave`, puis
  `filmReopen`) pendant que le jeu est encore figé : l'animation a toute la carte graphique pour elle. Le jeu ne se réveille
  qu'ensuite, et la photo s'efface sur lui (`filmReveal`).
- **Le menu en jeu** arrive et repart toujours de la même façon, quelle que soit l'animation choisie : la sienne
  ([Le menu en jeu](./menu-en-jeu.md)).
- **« Quitter le jeu »** et **« Revenir au hub »** : le rideau se referme **par-dessus le menu**
  (`leaveUnderCurtain`, `gameOverlay.ts`). Le menu sort, la photo du jeu, toujours figé, reste jusqu'à ce que le rideau
  cache tout : 4 s au plus (`CURTAIN_MAX_MS`). Pour « Revenir au hub », le hub garde cette même photo : « Reprendre »
  s'ouvrira dessus.

### La priorité du bouton ([controllerPriority.ts](../../src/main/controllerPriority.ts))

Windows ne laisse pas une appli « réserver » un bouton. Gamer Room, Steam et la Xbox Game Bar réagissent tous au
même bouton : trois menus qui s'ouvrent en même temps. Avec l'option « Seulement Gamer Room » (Paramètres → Manette ; dans une DA
de test, « Priorité à Gamer Room »), on **coupe ce bouton chez les autres** :

| Chez qui | Réglage changé | Quand ça agit |
| --- | --- | --- |
| Xbox Game Bar | Registre : `UseNexusForGameBarEnabled` = 0 | Au **prochain démarrage** du PC (Windows ne le relit qu'à l'ouverture de session) |
| Steam (hors jeu) | `Controller_CheckGuideButton` = 0 dans `localconfig.vdf` | Dès que Steam a été fermé une fois |
| Steam (en jeu) | `SteamController_Enable_Chord` = 0 | Pareil |

Les valeurs d'origine sont notées dans `controller-priority.json` : décocher l'option remet tout comme avant, même
après un plantage.

## Pièges et choses à savoir

- **Steam réécrit son fichier** de réglages : on ne peut le modifier que quand Steam est **fermé**. Gamer Room vérifie
  toutes les 15 s et écrit dès que Steam est fermé.
- **Overlay Steam** : un jeu lancé par Steam avec Steam Input (manette PS) ouvre l'overlay Steam au bouton PS, même
  avec `SteamController_Enable_Chord` à 0. Aucun réglage connu ne l'empêche (seulement couper Steam Input ou
  l'overlay pour ce jeu).
- Avec Steam Input, Gamer Room ne voit souvent pas la manette PS directement, seulement la manette Xbox virtuelle de Steam.
- **Un jeu figé ne doit jamais rester devant.** Un jeu en plein écran exclusif garde sa fenêtre « toujours
  au-dessus » tant qu'il a la main, et la range **lui-même** quand il apprend qu'il ne l'a plus. Figé, il n'apprend
  plus rien. Avec Divinity: Original Sin 2 (réglé en plein écran exclusif), sa fenêtre restait donc par-dessus le hub.
  Résultat : la dernière image du jeu sur tout l'écran, les sons de Gamer Room derrière, plus rien d'accessible,
  même le Gestionnaire des tâches restait dessous. Il a fallu redémarrer le PC. Trois protections depuis
  (`gameLauncher.ts`) :
  1. figé à l'appui, un jeu qui tient l'écran **repart** dès que Gamer Room a la main, le temps de le rendre
     ([voir plus haut](#les-jeux-qui-tiennent-l-ecran-a-eux-tout-seuls-gamescreen-ts)) ;
  2. le hub ouvert, Gamer Room vérifie que le jeu est bien passé derrière lui (1,2 s au plus, `waitGameBehindHub`). Un jeu
     qui a rangé sa fenêtre retombe en haut des fenêtres normales, donc encore devant le hub : le hub se range juste
     au-dessus (`putHubAboveGame`). Un jeu qui ne se range pas n'est **pas figé**, et c'est le hub qui passe « toujours
     au-dessus » (`raiseHubOverGame`, défait à « Reprendre » et à la fin de la partie) ;
  3. un **garde-fou** tourne tant qu'un jeu est figé (`watchPausedGame`, toutes les 0,3 s) : il doit être sous une
     grande fenêtre de Gamer Room (hub, rideau, menu en jeu). Vu deux fois de suite devant toutes, il est relancé
     tout de suite, puis le hub repasse devant. Il ne regarde qu'après 1,8 s : avant, le menu ou le rideau est encore en train
     d'arriver, et un jeu relancé à ce moment-là se rangerait en pleine animation.
  En cas de blocage, **Ctrl+Alt+F4** (la fermeture forcée) relance le jeu figé puis le ferme : pas besoin de
  redémarrer. Le [robot testeur](../robot-testeur.md) rejoue ce cas avec ses faux jeux `exclusif` et `exclusif-tetu`.
- **Un jeu qui se réduit à peine revenu** (un autre programme lui a pris la main) : dans les 4 s, Gamer Room le rouvre, 3 fois
  au plus (`reopenGame`), au lieu de laisser le joueur devant du noir. Pas si c'est le joueur qui s'en va (Alt+Tab, touche
  Windows, un clic ailleurs).
- **« Passe devant » ne suffit pas toujours** : tant que Gamer Room n'a pas la main, Windows peut répondre « oui » à
  `setTopmost`… et ne rien faire. Le rideau restait derrière le jeu figé, et toute l'animation avec lui, une fois sur trois.
  `putOnTop` regarde donc où est la fenêtre, et prend la main s'il le faut.
- **Alt+Tab juste après un retour** : avec un jeu qui tient l'écran, un peu de noir (environ 0,1 s) peut se voir. C'est le
  rideau resté dessous, qui se range à ce moment-là seulement.
- **Le menu s'affichait deux fois** (une image, un trou, puis le vrai menu) : quand une fenêtre cachée réapparaît,
  Windows remontre d'abord sa **dernière image**, ici l'ancien menu (autre choix sélectionné). D'où l'opacité 0 en
  attendant que le nouveau menu soit dessiné (voir plus haut).
- **La photo du jeu « zoomait »** à l'ouverture (vu image par image sur une vidéo d'Isaac) : Windows anime toute
  fenêtre qui apparaît, en la faisant grandir en fondu. Ici, c'était la fenêtre du menu, photo du jeu comprise, posée
  sur le vrai jeu. Cette animation est coupée pour cette fenêtre (`disableWindowAnimations`,
  `DWMWA_TRANSITIONS_FORCEDISABLED`) : seule notre animation joue.
- **On voyait « une capture d'écran se faire »** : la photo du jeu prenait une demi-seconde, pendant laquelle le jeu
  continuait, puis il n'était figé que 300 ms après l'ouverture. La photo, plus vieille que le jeu, le faisait « sauter »
  en arrière en apparaissant. D'où l'ordre d'aujourd'hui : figé **dès l'appui**, photographié ensuite. Puis, en JPEG, elle
  n'avait pas tout à fait les mêmes couleurs que le jeu, et on la voyait encore : d'où l'image non compressée.
- **Toute fenêtre transparente apparaissait en fondu**, un quart de seconde (menu, rideau), même avec les animations de
  Windows coupées : le menu glissait à moitié effacé. C'est Chromium qui le fait ; c'est coupé pour toute l'appli
  (`wm-window-animations-disabled`, [index.ts](../../src/main/index.ts)).
- **Le menu s'ouvrait et repartait aussitôt**, parfois : l'interface envoyait « Reprendre » dans les 300 ms, avant
  même que le jeu soit figé. Un bouton de la manette déjà enfoncé quand la page prend la main comptait comme un
  nouvel appui. Deux protections : `useGamepad.ts` attend qu'un tel bouton soit relâché, et le main ignore un choix
  arrivé moins de `CHOICE_GRACE` ms après l'ouverture (le journal l'écrit : « Choix ignoré »).
- **Le jeu « rattrape son retard » après la pause** (il avance très vite une seconde) : ça dépend du jeu. Figé, il ne
  sait pas que le temps a passé ; relancé, certains jeux rejouent d'un coup tout le temps manqué. Gamer Room ne peut
  pas changer l'horloge d'un jeu. Pas de solution générale pour l'instant.
- **Le menu faisait un « zoom / dézoom »** à l'ouverture et à la fermeture. Trois autres causes : le panneau arrivait en
  grossissant (`scale`), ce qui faisait bouger le flou du verre sur l'image du jeu ; le menu prenait la main au jeu
  alors qu'il était encore invisible (un jeu qui se réduit en perdant la main le faisait à l'écran, et Windows anime
  une fenêtre qui se réduit ou se rouvre en la faisant rétrécir / grandir) ; et la fermeture coupait d'un coup. D'où le
  simple glissement, la main prise seulement une fois le menu visible, et la fermeture en deux temps.
- **Pas de lampe à lave derrière ce menu** : essayée (découpée à la forme du panneau), puis retirée à la demande de
  Luca. Elle calculait aussi tout l'écran alors qu'on n'en voyait que le panneau.

## Pour aller plus loin

- Pourquoi le jeu est figé dès l'appui, et tout ce qui a été essayé avant :
  [décision 0073](../decisions/0073-jeu-fige-des-l-appui.md).
- [Le menu en jeu, et le volet du hub](./menu-en-jeu.md) : ce qu'on y met, « Personnaliser », ce qu'il montre dans le hub.
- Pourquoi le même menu dans le hub : [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
- [Navigation](./navigation.md) · [Plein écran sans bordure](./plein-ecran-sans-bordure.md)
