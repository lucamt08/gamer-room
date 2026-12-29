# Sauvegardes : une copie de chaque partie, au cas où

**Mots-clés :** sauvegarde, sauvegardes, copie, copie de sauvegarde, au cas où, Ludusavi, manifeste, PCGamingWiki,
Cloud, Steam Cloud, Epic, GOG, Documents, OneDrive, Drive, copie automatique, fin de partie, copier tous les jeux,
copies gardées, joueurs retirés, Qui joue ?, revenir à un point retiré

**Fichiers :**
[saves.ts (shared)](../../src/shared/saves.ts) (types et règles communes) ·
[saves.ts](../../src/main/saves/saves.ts) (la copie à la fin d'une partie, « Copier tous les jeux », ce que montrent
les Paramètres) ·
[savePoints.ts](../../src/main/saves/savePoints.ts) (les copies sur le disque) ·
[savePaths.ts](../../src/main/saves/savePaths.ts) (où sont les fichiers d'un jeu sur ce PC) ·
[manifest.ts](../../src/main/saves/manifest.ts) · [manifestEntry.ts](../../src/main/saves/manifestEntry.ts) ·
[manifestWorker.ts](../../src/main/saves/manifestWorker.ts) (la liste de Ludusavi) ·
[renameRetry.ts](../../src/main/saves/renameRetry.ts) ·
[playtimeTracker.ts](../../src/main/playtimeTracker.ts) (fin de partie) ·
[ipc.ts](../../src/main/ipc.ts) · [preload/index.ts](../../src/preload/index.ts) · [ipc.ts (shared)](../../src/shared/ipc.ts) ·
[groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) · [inside.tsx](../../src/renderer/src/panels/settings/inside.tsx) ·
[live.tsx](../../src/renderer/src/panels/settings/live.tsx) (dans la page Paramètres) ·
[SavesSettings.tsx](../../src/renderer/src/components/saves/SavesSettings.tsx) ·
[SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) (la rubrique « Sauvegardes » des DA de test) ·
[SavesHelp.tsx](../../src/renderer/src/components/saves/SavesHelp.tsx) (« Comment ça marche ? ») ·
[savesSettings.css](../../src/renderer/src/components/saves/savesSettings.css) · [settings.ts](../../src/main/settings.ts) ·
[gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx) (les copies d'un jeu, dans le menu sous le hub) ·
[GameSettings.tsx](../../src/renderer/src/panels/GameSettings.tsx) (« Copier mes sauvegardes », dans les réglages d'un jeu) ·
[useGameThings.ts](../../src/renderer/src/gamemenu/data/useGameThings.ts) (« Copier maintenant » du menu en jeu) ·
[testProfile.ts](../../src/main/testProfile.ts) (les copies d'une copie de test restent dans son profil)

## En une phrase

Comme [Ludusavi](https://github.com/mtkennerly/ludusavi), Gamer Room sait où chaque jeu range ses parties, et il en
fait une **copie** dans `Documents\Gamer Room\Sauvegardes` à la fin de chaque partie, **au cas où**. Il ne fait que
LIRE les fichiers du jeu : il n'y écrit, n'y remplace et n'y efface jamais rien.

## Ce que voit le joueur

### Dans le menu sous le hub, un jeu à la fois

Sur la ligne « Ce jeu » ([Le menu sous le hub](./etages-du-hub.md)), **« Sauvegardes »** montre ses copies en pile,
avec l'heure de la dernière. Son tiroir : **« Faire une copie maintenant »** (seulement si quelque chose a changé ; un petit
message dit ce qui s'est passé : « Ta partie de Cyberpunk 2077 est copiée. », « Rien n'a changé depuis ta dernière copie. »),
puis chaque copie, avec sa date. Un jeu dont Gamer Room ne trouve pas les sauvegardes n'a pas cet élément.

La même copie se demande aussi dans les [réglages du jeu](./gerer-la-bibliotheque.md) : « Copier mes sauvegardes ».

### Dans les Paramètres, pour tous les jeux

Dans **Paramètres → Jeux** :

- **Copier mes sauvegardes** (oui / non, `savesAuto`) : une copie à la fin de chaque partie, seulement si les sauvegardes
  ont changé.
- **Copies gardées par jeu** : 5, 10, 20 ou 50 (`savesKept`, 10 au départ). Les plus vieilles s'effacent toutes
  seules, seulement dans le dossier des copies.
- **Tout copier maintenant** : une copie de chaque jeu dont les sauvegardes ont changé ; la ligne dit
  ensuite « 11 jeux copiés », ou « Aucune nouvelle copie · 11 n'avaient pas changé ».

Et sous « Pour les curieux » :

- **Où sont rangées les copies** : le chemin du dossier, et la liste des jeux copiés (combien de copies, la date de
  la dernière, la place prise).
- **Où chaque jeu range ses sauvegardes** : la liste de Ludusavi (combien de jeux de la bibliothèque y sont).
- **Les sauvegardes, comment ça marche ?** : « Une copie de tes sauvegardes, au cas où » et « Ta partie ne risque rien ».

(Dans les [trois DA de test](./da-cinema-et-pop.md), les mêmes réglages ont leur rubrique « Sauvegardes », sous d'autres noms :
« Copie automatique », « Copier tous les jeux maintenant »…)

Et **en jeu**, le [menu en jeu](./menu-en-jeu.md) peut avoir **« Sauvegarde »** : copier tout de suite les parties de ce
jeu, avant un combat risqué par exemple. Elle n'y est pas au départ (« Personnaliser » → « À ajouter »). Elle répond
« Copie faite », « Déjà copiée » (rien n'a changé depuis la dernière) ou « Rien à copier ».

Rien dans l'avant-lancement ni dans le bandeau : il n'y a plus de « points » à choisir, ni de joueurs.

### Pour remettre une copie

Gamer Room ne le fait pas lui-même (c'est voulu, voir la [fiche 0052](../decisions/0052-sauvegardes-copies-seulement.md)).
Le joueur peut le faire à la main, jeu fermé : chaque copie contient un dossier `fichiers\` qui reprend les vrais
chemins du PC (`fichiers\C\Users\…`), il suffit de recopier ce qu'il veut à sa place.

## Comment ça marche

### 1. Où sont les sauvegardes d'un jeu ? La liste de Ludusavi

Chaque jeu range ses parties ailleurs (`%APPDATA%\…`, `Documents\My Games\…`, le dossier de Steam…). Le projet
**Ludusavi** tient une liste de dizaines de milliers de jeux, tirée de **PCGamingWiki** (licence MIT). Gamer Room la
télécharge (au plus une fois par jour, et seulement si elle a changé : « ETag »), la lit dans un **fil à part**
(`manifestWorker.ts`, sinon la manette se figeait) et n'en garde que les jeux de la bibliothèque
(`userData\ludusavi\jeux.json`). `savePaths.ts` remplace ensuite les mots comme `<winAppData>` ou `<base>` (le dossier
du jeu) par les vrais dossiers de CE PC, puis cherche les fichiers.

Prudence, car une erreur dans la liste ne doit jamais faire copier un dossier entier :

- un chemin qui retombe sur un grand dossier (Documents, AppData, le disque…) ou sur le dossier du jeu entier est
  **ignoré** ;
- seuls les fichiers de **partie** sont copiés, jamais ceux de **réglages** (« config » : image, touches). Quand un
  fichier est marqué des deux, c'est le chemin le plus précis qui gagne (Elden Ring rangeait ses réglages avec ses
  parties) ;
- au plus 5 000 fichiers et 2 Go par jeu ; le registre n'est pas (encore) copié.

### 2. Une copie

Une copie = **tous** les fichiers de partie du jeu à un moment, rangés dans
`Documents\Gamer Room\Sauvegardes\<jeu>\compte-1\<date>\` (avec un `point.json` : la date, l'empreinte de chaque
fichier). Dans les Documents et pas dans `%APPDATA%` : on les retrouve, elles survivent à la désinstallation, et
OneDrive les copie aussi en ligne s'il garde les Documents. Le dossier de chaque jeu est retenu dans
`userData\sauvegardes-dossiers.json`.

La copie se fait d'abord dans un dossier `.en-cours-…`, chaque fichier copié est **relu et comparé** (SHA-256), puis
le dossier est renommé à sa place : une copie à moitié faite n'existe jamais. Une copie n'est faite que si les
sauvegardes ont **changé** depuis la dernière (pas de doublons). Toute seule : 5 s après la fin de chaque partie
(`onGameClosed`, `playtimeTracker.ts`), le temps que le jeu finisse d'écrire ; une seule copie à la fois par jeu
(`queued`). Depuis le menu en jeu (`makeOnePoint`), c'est la même copie : le jeu est figé, il n'écrit donc rien pendant
ce temps (sauf un jeu Riot, jamais figé).

Les plus vieilles s'effacent (10 gardées au départ), seulement dans le dossier des copies.

« Faire une copie maintenant » (`makeOnePoint`, `saves.ts`) est **la même copie**, demandée à la main : mêmes vérifications, même
file d'attente par jeu, et rien n'est copié si rien n'a changé. `gameSaves` donne au menu la liste des copies d'un jeu, et dit s'il
sait en faire une (`canCopy` : ses fichiers sont trouvés, et pas trop gros).

### 3. Le Cloud (Steam, Epic, GOG)

Gamer Room **ne touche jamais au Cloud** des magasins : il copie seulement ce qui est sur le PC. Le Cloud reste la
copie « officielle » du jeu ; celle de Gamer Room est une copie de plus, sur le PC.

### 4. Ce qui a été retiré (le 21/12/2026)

La première version (PR #98) savait aussi **remettre** une copie dans le jeu (« Revenir à un point ») et donner à
chaque **joueur** du PC ses propres parties (« Qui joue ? », échangées au lancement). Isaac les a retirées : pour ça,
Gamer Room devait écrire dans les fichiers de sauvegarde des jeux, et une erreur aurait pu coûter une partie.
Pourquoi, et ce qui restait à régler : [fiche 0052](../decisions/0052-sauvegardes-copies-seulement.md).

Ce qui reste de cette époque sur le disque n'est jamais effacé : les copies des autres joueurs (`compte-2`…) ne sont
pas touchées par le ménage des vieilles copies (il ne regarde que `compte-1`), les vieilles copies épinglées restent
toujours, et celles « Avant le retour » au moins leurs 30 jours. Les fichiers `sauvegardes-joueurs.json`,
`sauvegardes-en-place.json` et `sauvegardes-retours.json` de `userData` ne sont plus lus.

## Pièges et choses à savoir

- **Renommer refusé par Windows** (`EPERM`) : un antivirus ou l'indexation lit le dossier qu'on vient d'écrire. D'où
  `renameRetry.ts` (12 essais). Le 20/12, la copie de fin de partie ratait une fois sur deux sans lui.
- **Effacer** : seulement à l'intérieur du dossier des copies (`insideRoot`), et d'abord renommé en `.efface-…` (un
  dossier à moitié effacé n'est jamais pris pour une copie).
- **Une page de Paramètres sans bouton** (« Où sont rangées les copies », une simple liste) : ses lignes ont
  `tabIndex={0}` pour que la manette et les flèches puissent la faire défiler (`Row`, `panels/bricks.tsx`, s'en charge ; dans
  les DA de test, `SettingsPanel.tsx` leur donne le focus en entrant dans la page).
- **Copie de test** (profil `.robot`) : les Documents sont ceux du profil (`testProfile.ts`) : les essais ne touchent
  jamais aux vraies copies.
- **Idée pour plus tard** : retrouver ses copies sur un autre PC (par un Drive, OneDrive…). Rien n'est fait pour
  l'instant ; les copies sont déjà dans les Documents, que OneDrive peut garder en ligne.

## Pour aller plus loin

- [Paramètres](./parametres.md) · [Temps de jeu](./temps-de-jeu.md)
- Décisions : [0048 · Les sauvegardes façon Ludusavi](../decisions/0048-sauvegardes-facon-ludusavi.md) ·
  [0052 · Seulement des copies](../decisions/0052-sauvegardes-copies-seulement.md)
