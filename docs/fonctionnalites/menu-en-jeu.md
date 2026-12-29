# Le menu en jeu, et le volet du hub

**Mots-clés :** menu en jeu, volet, volet du hub, appui long, bouton Xbox, bouton PS, bouton ☰, touche M, overlay, Le volet, Un
seul trait, volet à gauche, minimaliste, épuré, trait lumineux, Personnaliser, ranger le menu, ajouter, retirer, déplacer, taille,
raccourci, tuile, à la volée, musique, playlists, pause, amis, partie vocale, son, sortie du son, succès, noter un jeu, copier la
sauvegarde, téléchargements, réglages rapides, Tous les paramètres, Revenir au hub, quitter, Quitter Gamer Room, rester appuyé,
verre, ressort, gameMenu, gameMenuLayout, hubItems, askHub

**Fichiers :**
[gameMenu.ts](../../src/shared/gameMenu.ts) (la liste de tout ce qui peut aller dedans, les listes de départ, celle du hub) ·
[pages.ts](../../src/shared/pages.ts) (les pages, et ce que le menu peut demander au hub) ·
[GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx) (choisit le menu selon la DA) ·
[toWindows.ts](../../src/main/toWindows.ts) (les nouvelles envoyées au hub ET au menu) ·
**la coquille** : [GameMenu.tsx](../../src/renderer/src/gamemenu/GameMenu.tsx) · [game-menu.css](../../src/renderer/src/gamemenu/game-menu.css) ·
**commun aux deux menus** : [menuItems.ts](../../src/renderer/src/gamemenu/menuItems.ts) (nom, icône, couleur et geste de chaque chose) ·
[icons.tsx](../../src/renderer/src/gamemenu/icons.tsx) · [parts.tsx](../../src/renderer/src/gamemenu/parts.tsx) · [time.ts](../../src/renderer/src/gamemenu/time.ts) · [motion.ts](../../src/renderer/src/gamemenu/motion.ts) (les mouvements) ·
**derrière le menu** : [GameShot.tsx](../../src/renderer/src/gamemenu/GameShot.tsx) · [game-shot.css](../../src/renderer/src/gamemenu/game-shot.css) (la photo du jeu) ·
[softPhoto.ts](../../src/renderer/src/gamemenu/softPhoto.ts) (la même, toute floue : le verre) · [useHubGlass.ts](../../src/renderer/src/gamemenu/useHubGlass.ts) (le verre, dans le hub) ·
**les données** : [menuData.tsx](../../src/renderer/src/gamemenu/data/menuData.tsx) · [useMusic.ts](../../src/renderer/src/gamemenu/data/useMusic.ts) · [useSound.ts](../../src/renderer/src/gamemenu/data/useSound.ts) ·
[useClip.ts](../../src/renderer/src/gamemenu/data/useClip.ts) · [useGameThings.ts](../../src/renderer/src/gamemenu/data/useGameThings.ts) ·
**Le volet** : [Volet.tsx](../../src/renderer/src/gamemenu/volet/Volet.tsx) · [placement.ts](../../src/renderer/src/gamemenu/volet/placement.ts) · [Card.tsx](../../src/renderer/src/gamemenu/volet/Card.tsx) ·
[Pages.tsx](../../src/renderer/src/gamemenu/volet/Pages.tsx) · [GameHeader.tsx](../../src/renderer/src/gamemenu/volet/GameHeader.tsx) · [behaviour.ts](../../src/renderer/src/gamemenu/volet/behaviour.ts) ·
[volet.css](../../src/renderer/src/gamemenu/volet/volet.css) · [LiveIcon.tsx](../../src/renderer/src/gamemenu/LiveIcon.tsx) (les icônes vivantes) ·
**Un seul trait** : [Trait.tsx](../../src/renderer/src/gamemenu/trait/Trait.tsx) · [lines.tsx](../../src/renderer/src/gamemenu/trait/lines.tsx) · [line.ts](../../src/renderer/src/gamemenu/trait/line.ts) ·
[Shelf.tsx](../../src/renderer/src/gamemenu/trait/Shelf.tsx) · [trait.css](../../src/renderer/src/gamemenu/trait/trait.css) · [holdToQuit.ts](../../src/renderer/src/gamemenu/holdToQuit.ts) ·
**la musique** (`player/`) : [Le lecteur de musique](./lecteur-en-jeu.md) ·
**les grandes pages** (`panels/`) : [PanelPage.tsx](../../src/renderer/src/panels/PanelPage.tsx) (la place qu'elles ont ici) ·
[Settings.tsx](../../src/renderer/src/panels/settings/Settings.tsx) (les réglages à la volée) · [groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) (tous les autres) ·
**Personnaliser** : [Customize.tsx](../../src/renderer/src/gamemenu/customize/Customize.tsx) · [arrange.ts](../../src/renderer/src/gamemenu/customize/arrange.ts) ·
[useDragging.ts](../../src/renderer/src/gamemenu/customize/useDragging.ts) · [useGlide.ts](../../src/renderer/src/gamemenu/customize/useGlide.ts) · [customize.css](../../src/renderer/src/gamemenu/customize/customize.css)

(L'ouverture, la photo du jeu, le jeu figé et la fermeture sont dans
[Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).)

## En une phrase

Un menu sur le côté, posé sur ce qu'on regarde, pour ce qui se fait **à la volée** : mettre la musique en pause, répondre à un ami,
passer au casque, changer un réglage. C'est **le même** pendant une partie et dans le hub. En jeu, il y en a **deux au choix** :
**« Le volet »**, un panneau à gauche avec de vrais boutons, et **« Un seul trait »**, plus minimaliste. On choisit aussi ce qu'on
met dedans, un peu comme on range le Dock d'un Mac. Dans le hub, c'est toujours « Le volet ».

## Ce que voit le joueur

### L'ouvrir

| | Manette | Clavier / souris |
| --- | --- | --- |
| **En jeu** | Appui long sur le bouton Xbox / PS | |
| **Dans le hub**, d'où qu'on y soit | ☰, ou le même appui long | `M`, ou le bouton ☰ en haut à gauche de l'écran |

Sur le hub, ☰ et `M` le **referment** aussi. Un ami appelle ? Il s'ouvre tout de suite sur « Amis », pour répondre. (Dans le [mur de jaquettes](./mur-de-jaquettes.md), `M`
reste une lettre comme une autre : elle va aux jeux qui commencent par M.)

### Les deux menus

| | **Le volet** (au départ) | **Un seul trait** |
| --- | --- | --- |
| L'idée | Le menu d'une console : un panneau à gauche, et tout ce qu'on veut dedans | Des mots, un trait lumineux, rien d'autre |
| Ce qu'on voit | La jaquette du jeu, « Reprendre », puis un bouton par chose. Son icône est **vivante** : la pochette de ce qui joue, les visages de ceux qui parlent, un anneau pour le volume | Une colonne de grands mots à gauche ; un trait part de sous le mot choisi |
| Ouvrir une chose | Sa page prend la place des noms ; les icônes restent en colonne au bord | Rien ne s'ouvre, le trait **devient** ce qu'il faut. Sauf quand il faut plus de place : le lecteur de musique, ou une page posée à droite des mots (Amis, Paramètres, le choix du service de musique) |
| Quitter le jeu | Une page demande : « Rester » (choisi d'avance) ou « Quitter le jeu » | On **reste appuyé** : le trait se remplit, et redescend si on lâche |

**Changer de menu** : Paramètres → Menus → **« Le menu pendant une partie »**, même en pleine partie (l'ancien s'en va, l'autre
s'ouvre au même endroit), ou dans « Personnaliser ».

Dans « Un seul trait », le trait change de métier : il avance avec le morceau, il **est** le volume, il porte les
pochettes des playlists ou les amis, il ondule sous ceux qui parlent, il a un cran par succès.

### Ce qu'on peut mettre dedans

| Chose | Ce qu'elle fait |
| --- | --- |
| **Reprendre** | Retour au jeu. Toujours en haut |
| **Musique** | Ce qui joue, pause, morceau suivant ou d'avant. Elle s'ouvre en un [lecteur](./lecteur-en-jeu.md) : ses playlists, celles qu'Apple Music propose, tous leurs morceaux, les radios ; plein écran en option. Rien de relié ? « Choisir mon service », même en pleine partie |
| **Playlists** | En lancer une sans quitter le jeu (celles d'Apple Music, une fois connecté) |
| **Amis** | Qui est en ligne et à quel jeu, la partie vocale, son micro, ajouter un ami ([Amis et partie vocale](./amis-et-partie-vocale.md)) |
| **Son** | Le volume du PC, la musique à part, et par où le son sort, écrit dessous ([Son](./sortie-du-son.md)) |
| **Sortie du son** | Casque, enceintes, télé. Seulement dans « Un seul trait » : dans « Le volet », elle se choisit dans la page de « Son » |
| **Clip** | Garder les 30 dernières secondes, puis les publier ou non ([Les clips](./clips.md)) |
| **Succès** | Combien on en a, et les prochains à viser, les plus faciles d'abord (jeux Steam) |
| **Ta note** | Les étoiles et le coup de cœur du [carnet](./carnet.md) |
| **Sauvegarde** | Copier la partie maintenant ([Sauvegardes](./sauvegardes.md)) |
| **Téléchargements** | Où en est le jeu qui s'installe pendant qu'on joue |
| **Paramètres** | Les réglages à la volée, puis tous les autres (voir plus bas) |
| **Plein écran** | Remettre le jeu sur tout l'écran, si l'image est mal placée |
| **Revenir au hub** | Le jeu attend en pause, comme après un appui court |
| **Quitter le jeu** | Toujours en bas |

Une chose qui n'a **rien à montrer n'apparaît pas** : pas de « Succès » pour un jeu qui n'en a pas, pas de
« Téléchargements » quand rien ne s'installe. À l'inverse, pendant une partie vocale (ou si on est invité), « Amis » est
**toujours là**, même retiré du menu : on doit pouvoir couper son micro.

### Dans le hub

C'est le même volet, avec les mêmes pages, posé sur le hub qui continue de bouger derrière. Seule sa liste change, et elle est **fixe**
(pas de « Personnaliser ») :

- **Revenir au hub** : ferme tout ce qui est ouvert et ramène aux jeux, d'où qu'on soit. Une partie attend en pause ? C'est
  **« Reprendre »**, avec la jaquette du jeu, et « Revenir au hub » a sa propre ligne plus bas ;
- **Musique**, **Amis**, **Son**, **Téléchargements** (quand un jeu s'installe) et **Paramètres** ;
- **Quitter Gamer Room**, tout en bas. Il demande d'abord : « Rester » (choisi d'avance) ou « Quitter Gamer Room ». Ce qui se
  télécharge continue dans Steam et les autres ; un jeu en pause repart tout seul, il n'est pas fermé.

**Fermer n'est pas revenir au hub** : B, `Échap` ou un clic à côté ferment le volet et laissent là où l'on était (le Carnet, une
page, une fenêtre).

Pourquoi le même menu aux deux endroits ? Pour n'avoir **qu'un seul geste à apprendre** : la musique, les amis et le son sont à la
même place, qu'on joue ou qu'on choisisse un jeu ([décision 0075](../decisions/0075-un-volet-et-des-pages.md)).

### Les réglages à la volée

« Paramètres » commence par ce qu'on change **sans rien quitter** :

| En jeu | Dans le hub |
| --- | --- |
| « Réglages de ce jeu », « Garder mes meilleurs moments » (les [clips](./clips.md)), « Copier mes sauvegardes », « Couleur des boutons » | « Couleur des boutons », « Couleur du fond », « Fond animé », « Plein écran », « Garder mes meilleurs moments » |

Puis **« Tous les paramètres »** : les sept rubriques de la page [Paramètres](./parametres.md), sans quitter le menu. En pleine
partie, il y manque seulement ce qui ne change que le hub (les autres styles, l'accueil, Flawless Widescreen).

### Personnaliser

En jeu, le bouton **« Personnaliser »** (Y ou triangle à la manette) ouvre une colonne à droite ; le menu change **en direct** à
côté. On y choisit :

- **lequel des deux menus** on veut ;
- un **ensemble tout prêt** : Minimum, Essentiel, Musique, Amis, Tout. Essayer un ensemble ne perd pas le sien : il
  reste à un clic, sous le nom « Le mien », tant que le menu est ouvert ;
- **ce qu'il y a dedans et dans quel ordre**. Chaque menu a sa propre liste ;
- dans « Le volet », la **taille** de chaque chose : Raccourci (une petite tuile), Bouton (une ligne) ou Grand (une
  carte avec ses commandes directement dessus).

Tout s'enregistre tout seul.

### Les commandes

| Pour… | Manette | Clavier / souris |
| --- | --- | --- |
| Choisir | haut / bas | `↑` `↓`, la souris, la molette (« Un seul trait ») |
| Ouvrir, ou faire | A | `Entrée`, un clic |
| Régler sans ouvrir (volume, morceau, note…) | gauche / droite | `←` `→` ; la molette sur « Son » (« Le volet ») |
| Le geste tout prêt : pause, couper le micro, couper le son | X | `C` |
| Passer à la page voisine (« Le volet ») | LB / RB | `Tab`, ou `Page↑` `Page↓` |
| Personnaliser (en jeu) | Y | `E`, ou le bouton |
| Revenir | B | `Échap` |
| Fermer | le bouton Xbox / PS ; dans le hub, ☰ | un clic à côté ; dans le hub, `M` |

Dans « Personnaliser » : **A prend** une ligne, haut / bas la **déplacent**, A la **pose** ; X (ou `Suppr`) la retire ;
gauche / droite changent sa taille. À la souris, on la glisse, dans la liste ou directement dans le menu.

## Comment ça marche

```mermaid
flowchart LR
  A["Appui long,<br/>☰ ou M dans le hub"] --> B["main/gameOverlay.ts<br/>en jeu : jeu figé, puis sa photo"]
  B -->|"overlay:opened<br/>(jeu, photo, menu choisi, sa liste)"| C["GameMenu.tsx<br/>la coquille"]
  D["data/<br/>musique, son, amis, succès…"] --> C
  C --> E["volet/ ou trait/"]
  E --> P["panels/<br/>Amis, Son, Paramètres…"]
  C --> F["customize/"]
  F -->|"gameMenu, gameMenuLayout"| G["settings.json"]
  P -->|"askHub : ce que seul<br/>le hub sait faire"| H["Le hub<br/>App.tsx, runOrder"]
```

1. **Le choix du joueur** est dans `settings.json` : `gameMenu` (`'volet'` ou `'trait'`) et `gameMenuLayout` (une liste
   par menu, les tailles changées, et un numéro de `version`). Le main l'envoie avec le reste à chaque ouverture
   (`OverlayInfo.menu`). `cleanLayout` ([gameMenu.ts](../../src/shared/gameMenu.ts)) le remet toujours en ordre à la lecture : une
   chose inconnue est oubliée, « Reprendre » est en premier, « Quitter » en dernier.
2. **Une liste plus ancienne est convertie, une seule fois** (`cleanItems`). « Partie vocale » et « Amis », qui étaient deux lignes,
   deviennent « Amis » ; « Paramètres » arrive. Qui n'avait rien changé (`OLD_DEFAULTS`) reçoit la nouvelle liste de départ. Le
   numéro de `version` dit que c'est fait : sans lui, « Paramètres » reviendrait à chaque lecture chez qui l'a retiré.
3. **Jamais deux lignes qui mènent au même endroit** (`onePerPlace`) : dans « Le volet », « Sortie du son » n'est pas proposée,
   puisqu'elle est déjà dans la page de « Son ». Dans « Un seul trait », ce sont deux choses bien différentes : une jauge, et un choix.
4. **La liste du hub** ne vient pas des réglages : c'est `hubItems` ([gameMenu.ts](../../src/shared/gameMenu.ts)), dans le même ordre
   qu'en jeu.
5. **La coquille** (`GameMenu.tsx`) écoute le main, la manette, le clavier et la souris, et montre l'un des deux menus.
   Les deux reçoivent **la même chose** (`MenuViewProps`) et lisent les **mêmes données** (`useMenuData`) : ils ne font
   que l'habiller.
6. **Les données** (`data/`) ne sont écoutées que quand le menu est ouvert. Elles viennent des mêmes endroits que dans le
   hub. Le menu est une autre fenêtre : ce qu'on n'envoie qu'au hub n'y arrive jamais. D'où `sendToHubAndMenu`
   ([toWindows.ts](../../src/main/toWindows.ts)), et `sharedWatch` pour ce que dit Windows de la musique : l'écoute
   tourne tant qu'**une** des deux fenêtres en a besoin.
7. **Les grandes pages** (Amis, Son, Paramètres, choisir son service de musique, les réglages d'un jeu) sont écrites **une seule
   fois**, dans `panels/`, pour le menu et pour les pages en plein écran du hub. `PanelPage.tsx` leur donne leur place ici : dans le
   volet, ou à droite des mots. Tout est dans [Les pages en plein écran](./pages-en-plein-ecran.md#comment-ca-marche). Les petites
   (les succès, la note, le clip…) sont au menu seul.
8. **Les couleurs** suivent la règle des rôles ([Apparence](./apparence.md#les-couleurs)) : chaque chose a son rôle dans
   `ITEM_ROLES` (`menuItems.ts`), jamais une couleur en dur.
9. **Seulement dans la DA principale** : `GameOverlay.tsx` regarde la DA. Les trois DA de test gardent leur panneau à
   droite, `OverlayPanel.tsx` ([Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md)).

### Ce que le menu demande au hub

Le menu est une fenêtre à part : il ne peut pas ouvrir une fenêtre du hub, ni montrer un carnet. Il le **demande** (`askHub`), avec un
des mots de `HubOrder` ([pages.ts](../../src/shared/pages.ts)) :

| Demande | Ce que fait le hub (`runOrder`, `App.tsx`) | D'où elle part |
| --- | --- | --- |
| `home` | Ferme tout, et revient aux jeux | « Revenir au hub », dans le hub |
| `resume` | Reprend la partie en pause | « Reprendre », dans le hub |
| `page` | Ouvre une page en plein écran | Se connecter à un service de musique |
| `window` | Ouvre une de ses fenêtres ; en la fermant, on revient au menu, là où on l'avait laissé | « Voir et changer les touches », « Ajouter un jeu », « Changer la jaquette »… |
| `arrange` | Montre [le menu sous le hub](./etages-du-hub.md), prêt à être rangé | Paramètres → Menus → « Le menu sous le hub » |
| `carnet` | Ouvre le [carnet](./carnet.md) d'un ami | « Voir son carnet » |

Le menu **se ferme d'abord**, puis le hub fait ce qu'on lui a demandé. En pleine partie, le hub **revient** avant, comme après un appui
court : le jeu attend en pause derrière. Le main vérifie tout au passage (`gameOverlay.ts`) : la demande vient bien de la fenêtre du
menu, elle est connue (`cleanHubOrder`), et elle n'arrive pas dans le premier tiers de seconde, où un appui serait un reste du geste
qui a ouvert le menu.

### Les mouvements

Le menu lui-même, ses lignes, ses pages et le trait bougent par [motion.ts](../../src/renderer/src/gamemenu/motion.ts)
(les petits détails, comme une couleur qui change, restent en CSS) :

- **Des ressorts** (`Spring`), pas des transitions CSS : on change souvent d'avis en plein mouvement (passer vite d'une
  ligne à l'autre). Un ressort repart de là où il est, avec sa vitesse ; une transition perd cette vitesse, et l'à-coup se voit.
- **Une seule boucle d'images** (`useFrame`). React dit QUOI montrer ; OÙ c'est se calcule à chaque image et s'écrit
  directement dans le style (`setStyle`), sans redessiner React 60 fois par seconde. Mesuré le 24/12/2026 : environ
  1,2 ms de travail par image, aucune image en retard.
- **La sortie est comptée** (`Door`) : le menu entre comme un ressort, mais il sort en un temps fixe. Le main attend
  `MENU_EXIT_MS` avant de rendre le jeu, il ne doit donc plus rien rester à l'écran à ce moment-là.
- **Ce qui part s'en va avant ce qui arrive** (`Swap`, dans `parts.tsx`) : jamais deux textes l'un sur l'autre.

Toutes les tailles sont en `cqh` (1 % de la hauteur de l'écran) : le menu est le même en 1080p et en 4K.

### Le verre du volet

Le volet a l'air d'être en verre dépoli, mais il n'utilise pas `backdrop-filter` : il glisse, et flouter tout ce qui
passe derrière lui à chaque image coûterait cher pendant qu'un jeu occupe la carte graphique. À la place, une **petite** photo
du jeu (640 points de large, `OverlayInfo.small`) est floutée **une seule fois**, avant l'ouverture
([softPhoto.ts](../../src/renderer/src/gamemenu/softPhoto.ts)), et posée immobile derrière le volet qui glisse. L'effet est
le même. (La grande photo, nette, est derrière tout le menu : [GameShot.tsx](../../src/renderer/src/gamemenu/GameShot.tsx).)

**Dans le hub**, pas de grande photo : il reste visible, et vivant, derrière le menu. Le verre vient de la petite seule, avec trois
soins de plus :

- la photo est demandée **au hub lui-même** (`photographHub`, `gameOverlay.ts`), sans le menu dessus. Il est occupé ? Au bout de
  0,4 s, une petite copie de l'écran la remplace : le menu n'attend jamais sans fin ;
- elle est **éclaircie** (`brighten`, `softPhoto.ts`). Le hub est bien plus sombre qu'un jeu : avec le même verre, on ne voyait
  qu'un bleu nuit tout plat. Chaque point garde sa teinte ;
- elle est **reprise quand une couleur change** ([useHubGlass.ts](../../src/renderer/src/gamemenu/useHubGlass.ts)). On règle « Couleur
  du fond » dans le volet, le hub la prend derrière : le verre suit. En deux fois, parce que les couleurs du fond glissent pendant 3 s.

### Ajouter une chose au menu

1. Son nom dans `MenuItemId` et ses tailles dans `ITEM_FORMS` ([gameMenu.ts](../../src/shared/gameMenu.ts)). Elle sert aussi dans
   le hub : l'ajouter à `hubItems`.
2. Son nom affiché, sa phrase, son icône et son rôle dans
   [menuItems.ts](../../src/renderer/src/gamemenu/menuItems.ts). TypeScript signale tout ce qui manque.
3. Sa page dans `volet/Pages.tsx`, et ce que devient le trait dans `trait/lines.tsx`. Si elle existe aussi en plein écran dans le
   hub, elle va plutôt dans `panels/` ([Ajouter une page](./pages-en-plein-ecran.md#ajouter-une-page)).
4. Traduire ses textes : `npm run langues` ([Les langues](./langues.md)).

## Pièges et choses à savoir

- **Deux durées à garder ensemble** : `MENU_EXIT_MS` et `MENU_HUB_EXIT_MS` (`main/gameOverlay.ts`) avec `EXIT_SECONDS` et
  `HUB_EXIT_SECONDS` (`motion.ts`). La sortie doit finir AVANT que le main passe à la suite. Avec un ressort, qui traîne
  à la fin, une bande du volet restait au bord de l'écran quand le jeu reprenait.
- **Le hub ne sait pas tout seul qu'on le voit** quand le menu est ouvert par-dessus : il a perdu la main, comme s'il était caché. Son
  fond animé et sa bande-annonce s'arrêteraient. Le main le prévient donc (`overlay:over-hub`), et il continue de bouger
  ([hubSeen.ts](../../src/renderer/src/hubSeen.ts)).
- **La musique s'arrêtait d'être suivie dans le hub** : le hub et le menu demandent la même écoute à Windows. Le premier
  qui n'en avait plus besoin l'arrêtait pour l'autre. Toujours passer par `sharedWatch`.
- **Un clic raté ne ferme pas le menu** : dans « Un seul trait », un clic entre deux choses, à droite, est arrêté par
  `.tr-ground`. Sinon, il tombait sur le fond, et le menu se fermait.
- **Les noms des sorties du son** : Windows ne dit pas si c'est un casque ou des enceintes. `outputIcon` (`useSound.ts`)
  le devine à son nom, dans plusieurs langues ; sinon, c'est un haut-parleur.
- **La note s'enregistre 0,9 s après le dernier cran** (ou à la fermeture du menu), pas à chaque demi-étoile : sinon, le
  journal du carnet aurait dix lignes pour une seule note.
- **La toute première ouverture** après l'installation peut perdre un quart de seconde (la carte graphique prépare ses
  dessins). Les suivantes non, même après avoir redémarré Gamer Room. Et dans une partie, la première est un peu plus
  longue que les autres (0,26 s au lieu de 0,13 s), même si sa fenêtre est créée d'avance.
- **Certaines choses n'y sont pas, exprès** : seulement ce que Gamer Room sait vraiment faire. La maquette montrait aussi
  une photo de l'écran, un pense-bête, un minuteur et la batterie de la manette.

## Pour aller plus loin

- Le bouton, la photo du jeu et la fermeture : [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).
- Les mêmes choses, en grand, dans le hub : [Les pages en plein écran](./pages-en-plein-ecran.md).
- Pourquoi deux menus, et ce qui a été écarté :
  [décision 0067](../decisions/0067-deux-menus-en-jeu-au-choix.md). Pourquoi le même dans le hub :
  [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
- La musique, en grand ou en petit : [Le lecteur de musique](./lecteur-en-jeu.md).
- Idées : une photo de l'écran, un minuteur ou un pense-bête, la batterie de la manette, choisir un succès à garder en vue.
