# Le menu en jeu : « Le volet » et « Un seul trait »

**Mots-clés :** menu en jeu, appui long, bouton Xbox, bouton PS, overlay, Le volet, Un seul trait, volet à gauche,
minimaliste, épuré, trait lumineux, Personnaliser, ranger le menu, ajouter, retirer, déplacer, taille, raccourci,
tuile, musique en jeu, playlists, pause, volume, sortie du son, succès, noter un jeu, copier la sauvegarde,
téléchargements, retour au hub, quitter, rester appuyé, ressort, gameMenu, gameMenuLayout

**Fichiers :**
[gameMenu.ts](../../src/shared/gameMenu.ts) (la liste de tout ce qui peut aller dedans, les listes de départ) ·
[GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx) (choisit le menu selon la DA) ·
[toWindows.ts](../../src/main/toWindows.ts) (les nouvelles envoyées au hub ET au menu) ·
[AppearanceSettings.tsx](../../src/renderer/src/components/AppearanceSettings.tsx) (le réglage) ·
**la coquille** : [GameMenu.tsx](../../src/renderer/src/gamemenu/GameMenu.tsx) · [game-menu.css](../../src/renderer/src/gamemenu/game-menu.css) · [party.css](../../src/renderer/src/gamemenu/party.css) ·
**commun aux deux menus** : [menuItems.ts](../../src/renderer/src/gamemenu/menuItems.ts) (nom, icône, couleur et geste de chaque chose) ·
[icons.tsx](../../src/renderer/src/gamemenu/icons.tsx) · [parts.tsx](../../src/renderer/src/gamemenu/parts.tsx) · [time.ts](../../src/renderer/src/gamemenu/time.ts) · [motion.ts](../../src/renderer/src/gamemenu/motion.ts) (les mouvements) ·
[GameShot.tsx](../../src/renderer/src/gamemenu/GameShot.tsx) · [game-shot.css](../../src/renderer/src/gamemenu/game-shot.css) (la photo du jeu, derrière le menu) ·
[softPhoto.ts](../../src/renderer/src/gamemenu/softPhoto.ts) (la même, toute floue) ·
**les données** : [menuData.tsx](../../src/renderer/src/gamemenu/data/menuData.tsx) · [useMusic.ts](../../src/renderer/src/gamemenu/data/useMusic.ts) · [useSound.ts](../../src/renderer/src/gamemenu/data/useSound.ts) ·
[useClip.ts](../../src/renderer/src/gamemenu/data/useClip.ts) · [useGameThings.ts](../../src/renderer/src/gamemenu/data/useGameThings.ts) ·
**Le volet** : [Volet.tsx](../../src/renderer/src/gamemenu/volet/Volet.tsx) · [placement.ts](../../src/renderer/src/gamemenu/volet/placement.ts) · [Card.tsx](../../src/renderer/src/gamemenu/volet/Card.tsx) ·
[Pages.tsx](../../src/renderer/src/gamemenu/volet/Pages.tsx) · [GameHeader.tsx](../../src/renderer/src/gamemenu/volet/GameHeader.tsx) · [behaviour.ts](../../src/renderer/src/gamemenu/volet/behaviour.ts) ·
[volet.css](../../src/renderer/src/gamemenu/volet/volet.css) · [LiveIcon.tsx](../../src/renderer/src/gamemenu/LiveIcon.tsx) (les icônes vivantes) ·
**Un seul trait** : [Trait.tsx](../../src/renderer/src/gamemenu/trait/Trait.tsx) · [lines.tsx](../../src/renderer/src/gamemenu/trait/lines.tsx) · [line.ts](../../src/renderer/src/gamemenu/trait/line.ts) ·
[Shelf.tsx](../../src/renderer/src/gamemenu/trait/Shelf.tsx) · [trait.css](../../src/renderer/src/gamemenu/trait/trait.css) · [holdToQuit.ts](../../src/renderer/src/gamemenu/holdToQuit.ts) ·
**la musique** (`player/`) : [Le lecteur de musique en jeu](./lecteur-en-jeu.md) ·
**Personnaliser** : [Customize.tsx](../../src/renderer/src/gamemenu/customize/Customize.tsx) · [arrange.ts](../../src/renderer/src/gamemenu/customize/arrange.ts) ·
[useDragging.ts](../../src/renderer/src/gamemenu/customize/useDragging.ts) · [useGlide.ts](../../src/renderer/src/gamemenu/customize/useGlide.ts) · [customize.css](../../src/renderer/src/gamemenu/customize/customize.css)

(L'ouverture, la photo du jeu, le jeu figé et la fermeture sont dans
[Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).)

## En une phrase

Un appui long sur le bouton Xbox / PS ouvre un menu par-dessus le jeu. Il y en a **deux au choix** : **« Le volet »**,
un panneau à gauche avec de vrais boutons, et **« Un seul trait »**, plus minimaliste. Le joueur choisit aussi ce qu'il
met dedans, un peu comme on range le Dock d'un Mac.

## Ce que voit le joueur

### Les deux menus

| | **Le volet** (au départ) | **Un seul trait** |
| --- | --- | --- |
| L'idée | Le menu d'une console : un panneau à gauche, et tout ce qu'on veut dedans | Des mots, un trait lumineux, rien d'autre |
| Ce qu'on voit | La jaquette du jeu, « Reprendre », puis un bouton par chose. Son icône est **vivante** : la pochette de ce qui joue, les visages de ceux qui parlent, un anneau pour le volume | Une colonne de grands mots à gauche ; un trait part de sous le mot choisi |
| Ouvrir une chose | Sa page prend la place des noms ; les icônes restent en colonne au bord | Rien ne s'ouvre : le trait **devient** ce qu'il faut (sauf « Musique », qui s'ouvre en lecteur) |
| Quitter le jeu | Une page demande : « Rester » (choisi d'avance) ou « Quitter le jeu » | On **reste appuyé** : le trait se remplit, et redescend si on lâche |

**Changer de menu** : Paramètres → Apparence → **« Menu en jeu »**, ou dans « Personnaliser », directement en jeu.

Dans « Un seul trait », le trait change de métier : il avance avec le morceau, il **est** le volume, il porte les
pochettes des playlists ou les amis, il ondule sous ceux qui parlent, il a un cran par succès.

### Ce qu'on peut mettre dedans

| Chose | Ce qu'elle fait |
| --- | --- |
| **Reprendre** | Retour au jeu. Toujours en haut |
| **Musique** | Ce qui joue, pause, morceau suivant ou d'avant. Elle s'ouvre en un [lecteur](./lecteur-en-jeu.md) : ses playlists, celles qu'Apple Music propose, tous leurs morceaux, la recherche ; plein écran en option |
| **Playlists** | En lancer une sans quitter le jeu (celles d'Apple Music, une fois connecté dans le Lecteur du hub) |
| **Partie vocale** · **Amis** | Qui parle, son micro, inviter, rejoindre ([Amis et partie vocale](./amis-et-partie-vocale.md)) |
| **Volume** · **Sortie du son** | Le son du PC, la musique à part, casque ou enceintes ([Son](./sortie-du-son.md)) |
| **Clip** | Garder les 30 dernières secondes, puis les publier ou non ([Les clips](./clips.md)) |
| **Succès** | Combien on en a, et les prochains à viser, les plus faciles d'abord (jeux Steam) |
| **Ta note** | Les étoiles et le coup de cœur du [carnet](./carnet.md) |
| **Sauvegarde** | Copier la partie maintenant ([Sauvegardes](./sauvegardes.md)) |
| **Téléchargements** | Où en est le jeu qui s'installe pendant qu'on joue |
| **Plein écran** | Remettre le jeu sur tout l'écran, si l'image est mal placée |
| **Gamer Room** | Revenir au hub ; le jeu attend en pause, comme après un appui court |
| **Quitter le jeu** | Toujours en bas |

Une chose qui n'a **rien à montrer n'apparaît pas** : pas de « Succès » pour un jeu qui n'en a pas, pas de
« Téléchargements » quand rien ne s'installe. À l'inverse, pendant une partie vocale (ou si on est invité), « Partie
vocale » est **toujours là**, même retirée du menu : on doit pouvoir couper son micro.

### Personnaliser

Le bouton **« Personnaliser »** (Y ou triangle à la manette) ouvre une colonne à droite ; le menu change **en direct** à
côté. On y choisit :

- **lequel des deux menus** on veut ;
- un **ensemble tout prêt** : Minimum, Essentiel, Musique, Amis, Tout. Essayer un ensemble ne perd pas le sien : il
  reste à un clic, sous le nom « Le mien », tant que le menu est ouvert ;
- **ce qu'il y a dedans et dans quel ordre**. Chaque menu a sa propre liste ;
- dans « Le volet », la **taille** de chaque chose : Raccourci (une petite tuile), Bouton (une ligne) ou Grand (une
  carte avec ses commandes directement dessus).

Tout s'enregistre tout seul. Par-dessus le hub, le menu a une liste fixe et pas de « Personnaliser ».

### Les commandes

| Pour… | Manette | Clavier / souris |
| --- | --- | --- |
| Choisir | haut / bas | `↑` `↓`, la souris, la molette (« Un seul trait ») |
| Ouvrir, ou faire | A | `Entrée`, un clic |
| Régler sans ouvrir (volume, morceau, note…) | gauche / droite | `←` `→` |
| Le geste tout prêt : pause, couper le micro, couper le son | X | `C` |
| Passer à la page voisine (« Le volet ») | LB / RB | `Page↑` `Page↓` |
| Personnaliser | Y | `E`, ou le bouton |
| Revenir, fermer | B, ou le bouton Xbox / PS | `Échap`, ou un clic à côté |

Dans « Personnaliser » : **A prend** une ligne, haut / bas la **déplacent**, A la **pose** ; X (ou `Suppr`) la retire ;
gauche / droite changent sa taille. À la souris, on la glisse, dans la liste ou directement dans le menu.

## Comment ça marche

```mermaid
flowchart LR
  A["Appui long"] --> B["main/gameOverlay.ts<br/>jeu figé, puis sa photo"]
  B -->|"overlay:opened<br/>(jeu, photo, menu choisi, sa liste)"| C["GameMenu.tsx<br/>la coquille"]
  D["data/<br/>musique, son, amis, succès…"] --> C
  C --> E["volet/ ou trait/"]
  C --> F["customize/"]
  F -->|"gameMenu, gameMenuLayout"| G["settings.json"]
```

1. **Le choix du joueur** est dans `settings.json` : `gameMenu` (`'volet'` ou `'trait'`) et `gameMenuLayout` (une liste
   par menu, et les tailles changées). Le main l'envoie avec le reste à chaque ouverture (`OverlayInfo.menu`).
   `cleanLayout` ([gameMenu.ts](../../src/shared/gameMenu.ts)) le remet toujours en ordre à la lecture : une chose
   inconnue est oubliée, « Reprendre » est en premier, « Quitter » en dernier.
2. **La coquille** (`GameMenu.tsx`) écoute le main, la manette, le clavier et la souris, et montre l'un des deux menus.
   Les deux reçoivent **la même chose** (`MenuViewProps`) et lisent les **mêmes données** (`useMenuData`) : ils ne font
   que l'habiller.
3. **Les données** (`data/`) ne sont écoutées que quand le menu est ouvert. Elles viennent des mêmes endroits que dans le
   hub. Le menu est une autre fenêtre : ce qu'on n'envoie qu'au hub n'y arrive jamais. D'où `sendToHubAndMenu`
   ([toWindows.ts](../../src/main/toWindows.ts)), et `sharedWatch` pour ce que dit Windows de la musique : l'écoute
   tourne tant qu'**une** des deux fenêtres en a besoin.
4. **Les couleurs** suivent la règle des rôles ([Apparence](./apparence.md#les-couleurs)) : chaque chose a son rôle dans
   `ITEM_ROLES` (`menuItems.ts`), jamais une couleur en dur.
5. **Seulement dans la DA principale** : `GameOverlay.tsx` regarde la DA. Les trois DA de test gardent leur panneau à
   droite, `OverlayPanel.tsx` ([Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md)).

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

### Ajouter une chose au menu

1. Son nom dans `MenuItemId` et ses tailles dans `ITEM_FORMS` ([gameMenu.ts](../../src/shared/gameMenu.ts)).
2. Son nom affiché, sa phrase, son icône et son rôle dans
   [menuItems.ts](../../src/renderer/src/gamemenu/menuItems.ts). TypeScript signale tout ce qui manque.
3. Sa page dans `volet/Pages.tsx`, et ce que devient le trait dans `trait/lines.tsx`.
4. Traduire ses textes : `npm run langues` ([Les langues](./langues.md)).

## Pièges et choses à savoir

- **Deux durées à garder ensemble** : `MENU_EXIT_MS` et `MENU_HUB_EXIT_MS` (`main/gameOverlay.ts`) avec `EXIT_SECONDS` et
  `HUB_EXIT_SECONDS` (`motion.ts`). La sortie doit finir AVANT que le main passe à la suite. Avec un ressort, qui traîne
  à la fin, une bande du volet restait au bord de l'écran quand le jeu reprenait.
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
- Pourquoi deux menus, et ce qui a été écarté :
  [décision 0067](../decisions/0067-deux-menus-en-jeu-au-choix.md).
- La musique, en grand ou en petit : [Le lecteur de musique en jeu](./lecteur-en-jeu.md).
- Idées : une photo de l'écran, un minuteur ou un pense-bête, la batterie de la manette, choisir un succès à garder en vue.
