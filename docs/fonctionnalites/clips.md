# Les clips : garder les 30 dernières secondes d'une partie

**Mots-clés :** clip, clips, 30 dernières secondes, enregistrer, filmer, capture d'écran, vidéo, bouton Partager,
menu en jeu, garder mes meilleurs moments, publier, publication, Mes clips, brouillon, fil, WebM, MediaRecorder, fenêtre
cachée, partition, display-capture, son du PC, loopback, gel, freeze, vignette, cover://clip, Range, durée Infinity

**Fichiers :**
[clips.ts (shared)](../../src/shared/clips.ts) (types communs) ·
[clips.ts (main)](../../src/main/clips/clips.ts) (quand filmer) ·
[clipWindow.ts](../../src/main/clips/clipWindow.ts) (la fenêtre cachée) ·
[clipStore.ts](../../src/main/clips/clipStore.ts) (les fichiers) ·
[clipRecorder.ts](../../src/renderer/src/clips/clipRecorder.ts) (le moteur qui filme) ·
[main.tsx](../../src/renderer/src/main.tsx) (la page `#clips`) ·
[covers.ts](../../src/main/covers.ts) (l'adresse `cover://clip/…`) ·
[gameOverlay.ts](../../src/main/gameOverlay.ts) · [useClip.ts](../../src/renderer/src/gamemenu/data/useClip.ts) (dans le menu en jeu) ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (la ligne du menu en jeu des DA de test) ·
[carnet.ts (main)](../../src/main/carnet/carnet.ts) (publier) ·
[ClipScreen.tsx](../../src/renderer/src/carnet/ClipScreen.tsx) ·
[ClipPlayer.tsx](../../src/renderer/src/carnet/ClipPlayer.tsx) ·
[Post.tsx](../../src/renderer/src/carnet/Post.tsx) (le clip dans le fil) ·
[feed.ts](../../src/renderer/src/carnet/feed.ts) ·
[gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx) · [gameDrawings.tsx](../../src/renderer/src/floors/gameDrawings.tsx)
(les clips du jeu, dans le menu sous le hub) ·
[groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) (l'interrupteur, dans les Paramètres) ·
[GeneralSettings.tsx](../../src/renderer/src/components/GeneralSettings.tsx) (le même, dans les DA de test) ·
[index.html](../../src/renderer/index.html) (la permission de lire `cover:` en vidéo) ·
[testBridge.ts](../../src/main/testBridge.ts) (`POST /clips`)

## En une phrase

Pendant une partie, Gamer Room peut **filmer le jeu** et garder la dernière minute en mémoire : dans le menu en jeu,
« Clip des 30 dernières secondes » en fait une vidéo, qu'on peut **publier dans son carnet** d'un seul geste (comme le
bouton « Partager » d'une console).

## Ce que voit le joueur

1. **En jeu**, appui long sur le bouton Xbox / PS : le [menu en jeu](./menu-en-jeu.md) a une ligne **« Clip »**
   (« Clip des 30 dernières secondes » dans les DA de test), avec quelques mots qui disent où on en est :
   - « Éteints : valider pour les allumer » : la première fois, valider **allume** les clips (Gamer Room se met
     à filmer la partie) ;
   - « Ça filme… encore quelques secondes » : pas encore assez d'images (il en faut 3 secondes) ;
   - « 30 dernières secondes » : prêt.
2. **Valider** enregistre le clip (30 secondes, ou moins si la partie vient de commencer). Le menu montre alors
   l'image du clip et demande quoi en faire (dans « Un seul trait », en plus court : « Publier », « Garder pour moi »,
   « Effacer ») :
   - **Publier dans mon carnet** (choisi d'avance : un seul appui suffit) ;
   - **Garder sans publier** (aussi le bouton Retour) : il attend dans le carnet ;
   - **Effacer ce clip**.
3. **Dans le [carnet](./carnet.md)**, écran **Fil** : nos clips pas encore publiés sont dans la colonne de droite
   (« un geste pour les publier »), et les clips publiés (les nôtres et ceux des amis) sont mêlés au fil, image en
   grand. Un clip ne part jamais en public : seulement chez les amis.
   Dans le [menu sous le hub](./etages-du-hub.md), la ligne du jeu choisi montre aussi ses clips : le dernier joue dans
   sa petite photo quand on est dessus (sans le son). A entre dans son tiroir, puis A sur un clip mène au carnet.
4. **Un clip en grand** : la vidéo joue toute seule, en boucle. À côté : de qui il est, de quel jeu, ses quelques
   mots. **Haut / bas passent au clip voisin**, comme on fait défiler des vidéos sur un téléphone.
   - notre clip pas publié : « Publier dans mon carnet », avec quelques mots si on veut (200 caractères au plus) ;
   - notre clip publié : combien d'amis l'ont aimé, changer les quelques mots, le retirer du carnet, l'effacer ;
   - le clip d'un ami : « J'aime », réagir (« GG »…), et mettre le jeu dans notre pile.
5. **L'interrupteur** est aussi dans Paramètres → Jeux : **« Garder mes meilleurs moments »**, et dans les
   [réglages à la volée](./parametres.md#a-la-volee-dans-le-volet) du menu sur le côté. (DA de test : Paramètres → Général →
   « Clips des 30 dernières secondes ».) Il est **éteint au départ** : filmer demande un peu de travail à la carte graphique.

::: warning Ce que reçoivent les amis
Les amis reçoivent **l'image** du clip et ses quelques mots, **pas la vidéo** : elle est bien trop lourde pour les
messages des amis (20 à 40 Mo, pour des messages de 64 Ko au plus). La vidéo reste sur le PC de celui qui l'a
filmée. Voir la [décision 0044](../decisions/0044-clips-des-30-dernieres-secondes.md).
:::

## Comment ça marche

### Qui filme : une fenêtre cachée

Le processus principal ne sait pas filmer. Seule une **page** (Chromium) sait capturer un écran et en faire une
vidéo. Gamer Room ouvre donc une fenêtre **cachée**, sans image, qui charge l'interface avec `#clips` à la fin de
l'adresse ([clipWindow.ts](../../src/main/clips/clipWindow.ts)), comme la fenêtre cachée de la
[partie vocale](./amis-et-partie-vocale.md).

- Elle a sa propre « partition » (`clips`) : c'est la **seule** fenêtre de Gamer Room qui a le droit de capturer
  l'écran. Le hub, le rideau, le menu en jeu ne l'ont pas.
- Elle n'existe que **pendant une partie** : créée quand le jeu a sa fenêtre, détruite quand il s'arrête.
- Elle filme **l'écran où se trouve le jeu** (pas forcément l'écran principal), avec **le son du PC** (ce qu'on
  entend : le jeu, mais aussi la musique ou un appel vocal qui passe par les enceintes).

### Le déroulé ([clips.ts](../../src/main/clips/clips.ts))

```mermaid
sequenceDiagram
    participant M as clips.ts (main)
    participant F as Fenêtre cachée #clips
    participant O as Menu en jeu
    participant C as Carnet

    Note over M: Partie commencée, réglage allumé
    M->>F: start (quel écran filmer)
    F-->>M: recording
    Note over F: garde la dernière minute en mémoire
    O->>M: le menu s'ouvre
    M->>F: freeze (le clip finira ICI)
    O->>M: « Clip des 30 dernières secondes »
    M->>F: save
    F-->>M: la vidéo, son passage à jouer, son image
    Note over M: rangée dans userData/clips/
    O->>C: « Publier dans mon carnet »
    O->>M: le menu se referme
    M->>F: resume (on refilme)
```

- Toutes les 2 s pendant la partie, `clips.ts` regarde s'il faut **commencer** (le réglage est allumé et le jeu a une
  fenêtre) ou **arrêter** (le réglage vient d'être coupé).
- **Rien n'est écrit sur le disque** tant qu'on ne demande pas un clip : la dernière minute reste en mémoire.
- **Le menu en jeu gèle le film** (`freezeClips`, dans `gameOverlay.ts`) : le clip finit juste avant le menu, pas sur
  lui. C'est aussi à ce moment qu'est prise l'image du clip (la dernière image du jeu).
- La partie finit : la fenêtre est fermée, plus rien n'est filmé.

### Garder « les 30 dernières secondes » ([clipRecorder.ts](../../src/renderer/src/clips/clipRecorder.ts))

Le problème : une vidéo en cours d'enregistrement **ne se coupe pas par le début** (son tout premier morceau contient
ce qu'il faut pour la lire). On ne peut donc pas filmer sans fin et jeter « tout sauf la fin ».

La solution : **deux enregistreurs** sur la même image, décalés de 30 s, qui repartent chacun de zéro toutes les 60 s.

```
enregistreur 1 : |■■■■■■■■■■■■| repart |■■■■■■■■■■■■| repart …
enregistreur 2 :       |■■■■■■■■■■■■| repart |■■■■■■■■■■■■| …
                 0 s   30 s  60 s    90 s
```

À tout moment, le plus ancien des deux a filmé **entre 30 et 60 secondes** : c'est lui qu'on garde. Le fichier
contient donc un peu plus que le clip ; on note quel passage jouer (`start` → `end`, en secondes), et le lecteur ne
joue que ça.

L'image filmée fait 1280 × 720, à 30 images par seconde : assez pour un clip net, léger pour la carte graphique.

### Où sont rangés les clips ([clipStore.ts](../../src/main/clips/clipStore.ts))

Dans `%APPDATA%\Gamer Room\clips\` : `<numéro>.webm` (la vidéo) et `<numéro>.jpg` (son image, 640 px). À côté,
`%APPDATA%\Gamer Room\clips.json` tient la liste : quel jeu, quand, quel passage jouer, et une **vignette** de 320 px,
celle qu'on envoie aux amis.

- **40 clips au plus** : au-delà, les plus anciens **pas publiés** sont effacés. Un clip publié n'est jamais effacé
  tout seul.
- L'interface lit ces fichiers par l'adresse `cover://clip/<fichier>` ([covers.ts](../../src/main/covers.ts)), comme
  les [jaquettes](./jaquettes.md).

### Publier ([carnet.ts](../../src/main/carnet/carnet.ts))

Publier ajoute une **publication** à notre carnet (`CarnetPost` dans `shared/carnet.ts`) : le numéro du clip, le jeu,
quelques mots, la durée et la vignette. Elle voyage avec le reste du carnet (voir
[Carnet de jeux](./carnet.md)), 20 publications au plus. Le journal garde la ligne « Clip publié ».

Un « J'aime » sur un clip est un « J'aime » comme les autres : sa clé est `clip <numéro>` (`postCheerKey`).

## Pièges et choses à savoir

- ⚠️ **Le son du PC est enregistré tel quel** : si une musique ou un appel vocal sort par les enceintes pendant la
  partie, on l'entend dans le clip.
- ⚠️ **Une vidéo enregistrée par Chromium ne dit pas sa durée** (« Infinity ») tant qu'on ne l'a pas lue jusqu'au
  bout. Le lecteur ([ClipPlayer.tsx](../../src/renderer/src/carnet/ClipPlayer.tsx)) saute d'abord tout à la fin (là,
  Chromium trouve la durée), puis au début du clip. Pendant ce temps la vidéo est cachée : on voit l'image du clip.
- ⚠️ **`video.volume` reste toujours entre 0 et 1** (sinon erreur, et toute l'interface s'efface : même piège que la
  bande-annonce, voir [Panneau de détails](./panneau-de-details.md)).
- **Une vidéo se lit par morceaux** : le lecteur demande « les octets de tant à tant » (en-tête `Range`), et
  `covers.ts` ne lui envoie que ça. Sans ça, impossible de sauter au milieu du fichier, or un clip **commence** au
  milieu de son fichier.
- **Chromium ne laisse capturer l'écran qu'« à la demande de quelqu'un »** : juste avant `start`, le main lance dans
  la fenêtre cachée un petit script vide « comme un geste du joueur ». C'est bien le joueur qui a allumé les clips.
- **Ce qui arrive d'un ami est vérifié** (`sanitizePost`) : l'image n'est acceptée que si c'est un JPEG écrit en
  « data: » de 16 000 caractères au plus, les textes sont coupés. Rien d'autre ne s'affiche jamais.
- **Jeu en plein écran exclusif** : pas essayé. Windows peut refuser de laisser filmer un écran pris par un jeu.
- **L'interface a le droit de lire `cover:` comme vidéo** : la règle de sécurité de la page
  ([index.html](../../src/renderer/index.html), `media-src`) l'autorise. Sans elle, le lecteur du carnet restait noir.
- Vérifié le 19/12/2026 dans une copie de test (sans vrai jeu, par `POST /clips` du
  [robot testeur](../robot-testeur.md)) : filmer, geler, enregistrer, lire et publier un clip. Isaac a enregistré un
  clip d'un vrai jeu le soir même. **Pas essayé** : l'échange entre deux vrais PC, les DA de test.

## Pour aller plus loin

- Idées : envoyer la **vidéo** aux amis (il faudrait un autre chemin que les messages : voir la décision), choisir
  la durée, couper le son du micro ou de la musique, un raccourci clavier pour enregistrer sans ouvrir le menu.
- Pourquoi ces choix : [décision 0044](../decisions/0044-clips-des-30-dernieres-secondes.md).
- [Carnet de jeux](./carnet.md) : le fil, les publications, les « J'aime ».
- [Le menu en jeu, et le volet du hub](./menu-en-jeu.md) : le menu où se trouve la ligne.
