# Bouton Xbox / PS et menu en jeu

**Mots-clés :** bouton Guide, bouton PS, bouton maison, home, appui court, appui long, menu en jeu, overlay,
Reprendre le jeu, Quitter le jeu, Remettre en plein écran, retour au hub, pause, jeu figé, Xbox Game Bar, overlay Steam,
Steam Input, DualSense, XInput, HID, priorité de la manette, clip des 30 dernières secondes, avant-lancement en
partie, Partie en cours, Retour à Gamer Room figé, animation de lancement, quitUnderCurtain

**Fichiers :**
[guideButton.ts](../../src/main/guideButton.ts) ·
[gamepads.ts](../../src/main/gamepads.ts) ·
[gameOverlay.ts](../../src/main/gameOverlay.ts) ·
[GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx) ·
[GameMenu.tsx](../../src/renderer/src/gamemenu/GameMenu.tsx) (DA principale) ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (DA de test) ·
[controllerPriority.ts](../../src/main/controllerPriority.ts) ·
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[hub.ts](../../src/main/hub.ts) ·
[PartyPanel.tsx](../../src/renderer/src/party/PartyPanel.tsx)

## En une phrase

Le bouton « maison » de la manette (logo Xbox ou PS) est surveillé en permanence, même quand le hub est caché :
**appui court** = ouvrir Gamer Room, **appui long** en jeu = un menu sur le côté de l'écran, par-dessus le jeu.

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

- **DA principale** : « Le volet » ou « Un seul trait », au choix (Paramètres → Apparence → « Menu en jeu »), à gauche.
  Musique, amis, son, succès, clip… : le joueur choisit ce qu'il y met. Tout est dans
  [Le menu en jeu](./menu-en-jeu.md).
- **DA de test** : un panneau de **verre** à droite (il floute l'image du jeu derrière lui), avec Reprendre le jeu, Clip
  des 30 dernières secondes ([Les clips](./clips.md)), Remettre en plein écran, Partie vocale, Volume, Sortie du son
  ([Son](./sortie-du-son.md)) et Quitter le jeu.

Si une invitation à une partie vocale attend, l'appui long ouvre directement la page
[Partie vocale](./amis-et-partie-vocale.md).

**Dans le hub**, le même menu s'ouvre par-dessus le hub, sans rien de ce qui parle d'un jeu : la partie vocale, le son
(et, dans la DA principale, la musique, les amis et les téléchargements), **Fermer le menu**. Rien n'est figé. C'est aussi vrai quand le hub a
été ouvert PENDANT un jeu (appui court) : tant que le hub est à l'écran, c'est le menu du hub, et il ne touche pas
au jeu ([décision 0023](../decisions/0023-parties-vocales-en-maillage.md)).
Pendant l'écran de chargement d'un jeu, l'appui long ne fait rien ; si un jeu se lance ou se ferme, le menu se ferme.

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

### Appui court en jeu (`openHubDuringGame`)

Même principe que les autres transitions (voir [le rideau](./rideau.md)) : le rideau couvre le jeu, le hub apparaît
dessous et se dessine, le rideau se lève, puis les cartes reviennent. Le jeu est **figé** sous le rideau, avant le
retour des cartes (sinon certains jeux recevaient aussi les boutons de la manette, et il ralentissait le retour des
cartes), mais **seulement une fois passé derrière le hub** (voir « Un jeu figé ne doit jamais être devant » plus bas).
« Reprendre le jeu » (`resumeGame`) fait l'inverse : les cartes repartent (le retour joué à l'envers), tout
passe au noir absolu, le rideau prend la suite sur ce noir et le jeu repart (voir
[le rideau](./rideau.md#reprendre-le-jeu-aussi-sur-du-noir-en-plus-court)).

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
  principale ([Le menu en jeu](./menu-en-jeu.md)), `OverlayPanel.tsx` pour les DA de test.
- Créée une seule fois puis gardée cachée : la réafficher est instantané.
- **Les clips s'arrêtent de filmer** dès que le menu s'ouvre (`freezeClips`), et reprennent quand il se referme : un
  clip finit juste avant le menu, jamais sur lui. Voir [Les clips](./clips.md).
- Le fond est une **capture de l'écran** prise juste avant ; le jeu est figé (`setGamePaused`), **jamais pour les jeux
  Riot**. Le verre du panneau des DA de test floute cette capture (`backdrop-filter`), comme celui du hub floute la
  lave ; « Le volet » en reçoit une version déjà floue (moins de travail pour la carte graphique).
- **Apparition sans saut** : la fenêtre est d'abord affichée **invisible** (opacité 0), le nouveau menu se dessine
  (avec la capture déjà décodée), et elle ne devient visible qu'à ce moment-là (`paintAck.ts`, comme le rideau).
  L'animation d'arrivée rejoue à chaque ouverture : le menu **glisse** depuis son bord, sans changer de taille.
- **Le menu ne prend la main au jeu qu'une fois visible** (`showInactive`, puis `bringToFront` après l'opacité 1) :
  ce que le jeu fait en perdant la main (se réduire, devenir noir) est alors caché derrière sa photo.
- **Fermeture en deux temps** (`hideOverlay`, quand on revient au jeu ou au hub) : le menu repart vers son bord et
  l'ombre s'efface ; puis le jeu repart et reprend la main **sous** le menu, et la photo s'efface en fondu sur le vrai
  jeu (`UNFREEZE_MS`). Si le jeu s'était réduit, la photo attend que Windows l'ait rouvert (`RESTORE_HOLD_MS`). Le main
  donne le rythme à l'interface (`IPC.overlayClosing` : `'panel'`, puis `'photo'`, puis `'hidden'` quand il n'y a plus
  rien à l'écran : la page arrête alors d'écouter la musique et le reste).
- **La durée de la sortie dépend du menu** (`exitMs`) : `EXIT_MS` pour les DA de test, `MENU_EXIT_MS` en jeu et
  `MENU_HUB_EXIT_MS` par-dessus le hub pour la DA principale. L'interface a ses propres durées, un peu plus courtes
  (`motion.ts`) : changer l'une = changer l'autre.
- **« Quitter » et « Gamer Room »** (revenir au hub) : dans la DA principale, le menu sort d'abord, puis le rideau couvre
  l'écran (`leaveMenuThen`). Coupé d'un coup, un menu qui prend la moitié de l'écran disparaîtrait d'une image à l'autre.
  Les autres fermetures (Alt+Tab, jeu fermé) restent immédiates : autre chose prend l'écran.
- **« Gamer Room »** fait comme un appui court (`openHubDuringGame`) : le hub revient sous le rideau, le jeu attend.
- **Il suit la DA choisie** : sa fenêtre reçoit les mêmes classes que le hub (`theme/look.ts`). Le panneau des DA de test
  (Cinéma : sobre, choix clair ; Pop : plein, cadre de couleur ; sinon le verre d'origine) est habillé par
  [da-surfaces.css](../../src/renderer/src/theme/da-surfaces.css), voir [Les DA Cinéma et Pop](./da-cinema-et-pop.md).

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

- **Appui court** : le rideau se referme sur le jeu à la façon de l'animation, puis le hub continue le même geste
  (`filmCover`, puis `filmArrive`). **« Reprendre »** : l'inverse (`filmLeave`, puis `filmOpen`). Ce qui se passe
  dessous ne change pas : le hub prend la main d'abord, le jeu n'est figé qu'une fois derrière lui. Un jeu qui s'était
  réduit est rouvert sous le rideau, avant qu'il s'ouvre (`waitGameBack`).
- **Le menu en jeu** arrive et repart toujours de la même façon, quelle que soit l'animation choisie : la sienne
  ([Le menu en jeu](./menu-en-jeu.md)).
- **« Quitter le jeu »** : le rideau se referme **par-dessus le menu** (`quitUnderCurtain`, `gameOverlay.ts`). Le menu
  sort, la photo du jeu, toujours figé, reste jusqu'à ce que le rideau cache tout : 4 s au plus (`QUIT_MAX_MS`).

### La priorité du bouton ([controllerPriority.ts](../../src/main/controllerPriority.ts))

Windows ne laisse pas une appli « réserver » un bouton. Gamer Room, Steam et la Xbox Game Bar réagissent tous au
même bouton : trois menus qui s'ouvrent en même temps. Avec l'option « Priorité à Gamer Room », on **coupe ce bouton
chez les autres** :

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
- **Plein écran exclusif** : le jeu passe au-dessus de tout, le menu ne peut pas s'afficher par-dessus.
- **Un jeu figé ne doit jamais être devant.** Un jeu en plein écran exclusif garde sa fenêtre « toujours
  au-dessus » tant qu'il a la main, et la range **lui-même** quand il apprend qu'il ne l'a plus. Figé, il n'apprend
  plus rien. Avec Divinity: Original Sin 2 (réglé en plein écran exclusif), le jeu était figé dès que le rideau le
  cachait, donc **avant** que le hub prenne la main : sa fenêtre restait « toujours au-dessus », par-dessus le hub.
  Résultat : la dernière image du jeu sur tout l'écran, les sons de Gamer Room derrière, plus rien d'accessible,
  même le Gestionnaire des tâches restait dessous. Il a fallu redémarrer le PC. Trois protections depuis
  (`gameLauncher.ts`) :
  1. le hub prend la main **d'abord**, puis Gamer Room attend que le jeu soit passé derrière lui (1,2 s au plus,
     `waitGameBehindHub`) ; il n'est figé qu'à ce moment-là. Un jeu qui a rangé sa fenêtre retombe en haut des
     fenêtres normales, donc encore devant le hub : le hub se range juste au-dessus (`putHubAboveGame`) ;
  2. un jeu qui ne se range pas n'est **pas figé**, et c'est le hub qui passe « toujours au-dessus »
     (`raiseHubOverGame`, défait à « Reprendre » et à la fin de la partie) ;
  3. un **garde-fou** tourne tant qu'un jeu est figé (`watchPausedGame`, toutes les 0,3 s) : il doit être sous une
     grande fenêtre de Gamer Room (hub, rideau, menu en jeu). Vu deux fois de suite devant toutes, il est relancé
     tout de suite, puis le hub repasse devant.
  En cas de blocage, **Ctrl+Alt+F4** (la fermeture forcée) relance le jeu figé puis le ferme : pas besoin de
  redémarrer. Le [robot testeur](../robot-testeur.md) rejoue ce cas avec ses faux jeux `exclusif` et `exclusif-tetu`.
- **Le menu s'affichait deux fois** (une image, un trou, puis le vrai menu) : quand une fenêtre cachée réapparaît,
  Windows remontre d'abord sa **dernière image**, ici l'ancien menu (autre choix sélectionné). D'où l'opacité 0 en
  attendant que le nouveau menu soit dessiné (voir plus haut).
- **La photo du jeu « zoomait »** à l'ouverture (vu image par image sur une vidéo d'Isaac) : Windows anime toute
  fenêtre qui apparaît, en la faisant grandir en fondu. Ici, c'était la fenêtre du menu, photo du jeu comprise, posée
  sur le vrai jeu. Cette animation est coupée pour cette fenêtre (`disableWindowAnimations`,
  `DWMWA_TRANSITIONS_FORCEDISABLED`) : seule notre animation joue.
- **On voyait « une capture d'écran se faire »** : la photo du jeu prenait une demi-seconde (capture d'Electron,
  `desktopCapturer`), pendant laquelle le jeu continuait, puis il n'était figé que 300 ms après l'ouverture. La
  photo, plus vieille que le jeu, le faisait « sauter » en arrière en apparaissant. Maintenant le jeu est figé **dès
  l'appui long**, avant la photo : l'image s'arrête net, et la photo est exactement cette image. Elle est copiée
  directement depuis l'écran (`copyScreen`, `wm.captureScreenRect` : pixels exacts, bien plus rapide) ; la capture
  d'Electron ne sert plus que de secours (photo impossible ou toute noire). À la fermeture, le jeu reprend la main
  avant de repartir.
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

- [Le menu en jeu : « Le volet » et « Un seul trait »](./menu-en-jeu.md) : ce qu'on y met, « Personnaliser ».
- [Navigation](./navigation.md) · [Plein écran sans bordure](./plein-ecran-sans-bordure.md)
