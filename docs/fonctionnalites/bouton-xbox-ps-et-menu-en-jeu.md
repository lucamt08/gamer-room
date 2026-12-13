# Bouton Xbox / PS et menu en jeu

**Mots-clés :** bouton Guide, bouton PS, bouton maison, home, appui court, appui long, menu en jeu, overlay,
Reprendre le jeu, Quitter le jeu, Remettre en plein écran, pause, jeu figé, Xbox Game Bar, overlay Steam,
Steam Input, DualSense, XInput, HID, priorité de la manette

**Fichiers :**
[guideButton.ts](../../src/main/guideButton.ts) ·
[gameOverlay.ts](../../src/main/gameOverlay.ts) ·
[GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx) ·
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
| Gamer Room fermée (icône près de l'horloge) ou derrière | Le hub s'ouvre en plein écran | Le **menu du son** (voir plus bas), sans jeu |
| En jeu | Le hub apparaît, avec **« Reprendre le jeu »** | Le **menu en jeu** sur le côté droit |

Le menu en jeu : **Reprendre le jeu**, **Remettre en plein écran**, **Volume** (une jauge : gauche / droite) et
**Sortie du son** (casque, enceintes… voir [Son](./sortie-du-son.md)), **Quitter le jeu**. Le jeu est assombri à gauche
et **figé** pendant que le menu est ouvert. Le menu suit l'[apparence](./apparence.md) du hub : un panneau de
**verre** flottant (il floute l'image du jeu derrière lui), des icônes dans des bulles, et le choix sélectionné mis en
avant aux couleurs de la palette.

La ligne **Partie vocale** ouvre, dans ce même panneau, la page des amis et de la partie vocale (inviter,
rejoindre, couper son micro, ajouter un ami…) : voir [Amis et partie vocale](./amis-et-partie-vocale.md). Si une
invitation attend, l'appui long ouvre directement cette page.

**Dans le hub**, le même panneau s'ouvre par-dessus le hub avec **Partie vocale**, **Volume**, **Sortie du son** et
**Fermer le menu** (il n'y a ni jeu à reprendre ni à quitter, et rien n'est figé). C'est aussi vrai quand le hub a
été ouvert PENDANT un jeu (appui court) : tant que le hub est à l'écran, c'est le menu du hub, et il ne touche pas
au jeu ([décision 0023](../decisions/0023-parties-vocales-en-maillage.md)).
Pendant l'écran de chargement d'un jeu, l'appui long ne fait rien ; si un jeu se lance ou se ferme, le menu se ferme.

## Comment ça marche

### Lire le bouton ([guideButton.ts](../../src/main/guideButton.ts))

- **Manette Xbox** : lue toutes les 50 ms par XInput (la fonction de Windows pour les manettes Xbox).
- **Manette PlayStation** : lue directement (HID), et Gamer Room cherche les nouvelles manettes toutes les 3 s.
- La lecture elle-même est dans [windowManager.ts](../../src/main/windowManager.ts) (section 10).

Ce n'est **pas** la même lecture que la navigation dans le hub (Gamepad API de Chromium) : celle-ci ne marche que
quand le hub est affiché et a la main.

### Appui court en jeu (`openHubDuringGame`)

Même principe que les autres transitions (voir [le rideau](./rideau.md)) : le rideau couvre le jeu, le hub apparaît
dessous et se dessine, le rideau se lève, puis les cartes reviennent. Le jeu est **figé** dès que le rideau le cache
(sinon certains jeux recevaient aussi les boutons de la manette, et il ralentissait le retour des cartes).
« Reprendre le jeu » (`resumeGame`) fait l'inverse : les cartes repartent (le retour joué à l'envers), tout
passe au noir absolu, le rideau prend la suite sur ce noir et le jeu repart (voir
[le rideau](./rideau.md#reprendre-le-jeu-aussi-sur-du-noir-en-plus-court)).

Le hub arrive avec la lave **embrasée** du rideau (aux couleurs du jeu), la garde 0,35 s (le temps que le rideau se
lève : on ne voit pas le passage), puis elle reprend ses couleurs et sa taille en ~1,5 s
(`BURST_MS` dans `LavaBackground.tsx`, `calming` dans `LavaRenderer.ts`). Avant, elle restait embrasée 1,5 s puis se
calmait lentement : ça traînait ~4 s.

### Le menu en jeu ([gameOverlay.ts](../../src/main/gameOverlay.ts))

- C'est une **2e fenêtre** Electron, transparente, sans bordure, « toujours au-dessus », qui couvre l'écran du jeu.
- Elle charge la même interface que le hub, avec `#overlay` à la fin de l'adresse ([GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx)).
- Créée une seule fois puis gardée cachée : la réafficher est instantané.
- Le fond est une **capture de l'écran** prise juste avant ; le jeu est figé (`setGamePaused`), **jamais pour les jeux
  Riot**. Le verre du panneau floute cette capture (`backdrop-filter`), comme celui du hub floute la lave.
- **Apparition sans saut** : la fenêtre est d'abord affichée **invisible** (opacité 0), le nouveau menu se dessine
  (avec la capture déjà décodée), et elle ne devient visible qu'à ce moment-là (`paintAck.ts`, comme le rideau).
  L'animation d'arrivée du panneau rejoue à chaque ouverture.

### « Quitter le jeu » (`quitGameFromMenu`)

1. Le rideau « Retour à Gamer Room… » couvre d'abord l'écran ;
2. **puis** on demande au jeu de se fermer, comme un clic sur sa croix (`WM_CLOSE`) ;
3. la fin de partie ramène le hub sous le rideau, qui se lève.

Si le jeu est encore là après 6 s, il demande sûrement « Voulez-vous vraiment quitter ? » : on le remet devant. Si le
joueur redemande « Quitter », c'est que le jeu ignore la demande : on le ferme de force.

**Sauf si le jeu est simplement lent à se fermer.** Elden Ring met une vingtaine de secondes : sa fenêtre reste là,
mais elle **ne répond plus** à Windows (ou elle est déjà cachée). Ce n'est pas une question posée au joueur : le
remettre devant montrait une fenêtre figée, puis un écran noir, puis de nouveau « Retour à Gamer Room… ». Dans ce
cas (`wm.isWindowHung`, ou fenêtre plus visible), « Retour à Gamer Room… » reste affiché et on attend encore,
45 s au plus (`QUIT_WAIT_MAX`). Une fenêtre qui pose une vraie question, elle, répond à Windows.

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
- **Le menu s'affichait deux fois** (une image, un trou, puis le vrai menu) : quand une fenêtre cachée réapparaît,
  Windows remontre d'abord sa **dernière image**, ici l'ancien menu (autre choix sélectionné). D'où l'opacité 0 en
  attendant que le nouveau menu soit dessiné (voir plus haut).
- **Pas de lampe à lave derrière ce menu** : essayée (découpée à la forme du panneau), puis retirée à la demande de
  Luca. Elle calculait aussi tout l'écran alors qu'on n'en voyait que le panneau.

## Pour aller plus loin

- [Navigation](./navigation.md) · [Plein écran sans bordure](./plein-ecran-sans-bordure.md)
