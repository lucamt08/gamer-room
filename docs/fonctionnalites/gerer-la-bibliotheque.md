# Gérer la bibliothèque (réglages d'un jeu, retirer des jeux, doublons)

**Mots-clés :** réglages du jeu, modifier un jeu, renommer, options de lancement, arguments, passer le launcher, plein écran,
retirer, supprimer, « Retirer des jeux », suppression en masse, cases à cocher, Maj+clic, groupes, non installés, sans jaquette,
doublons, même jeu sur Steam et Epic, « Aussi sur », library.json, temps de jeu déjà joué

**Fichiers :**
[library.ts](../../src/main/library.ts) ·
[jsonStore.ts](../../src/main/jsonStore.ts) ·
[GameSettings.tsx](../../src/renderer/src/panels/GameSettings.tsx) (ce qui se règle) ·
[GamePage.tsx](../../src/renderer/src/fullpage/GamePage.tsx) (la page « Réglages du jeu ») ·
[GameEditor.tsx](../../src/renderer/src/components/GameEditor.tsx) (la fenêtre des DA de test) ·
[LibraryManager.tsx](../../src/renderer/src/components/LibraryManager.tsx) (« Retirer des jeux ») ·
[libraryGroups.ts](../../src/shared/libraryGroups.ts) ·
[duplicates.ts](../../src/shared/duplicates.ts) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

La bibliothèque est un simple fichier `library.json`. Chaque jeu a sa page de réglages (« Réglages du jeu »), on peut en retirer
plusieurs d'un coup (« Retirer des jeux »), et quand un même jeu est présent plusieurs fois, l'étagère n'en montre qu'une boîte.

## Ce que voit le joueur

### « Réglages du jeu » (touche `E`, bouton Y / Triangle)

Une [page en plein écran](./pages-en-plein-ecran.md) : la jaquette et le nom à gauche, ce qui se règle à droite. On y va depuis
l'étagère, par **Réglages** dans la fiche du jeu, ou dans la [ligne du jeu](./etages-du-hub.md). Le
[volet](./menu-en-jeu.md) montre les mêmes en pleine partie (« Réglages de ce jeu »). **Chaque changement s'enregistre tout de suite.**

- **« Plein écran »** : le jeu va jusqu'aux bords, sans cadre de fenêtre (à éteindre pour un jeu qui le supporte mal, voir
  [Plein écran sans bordure](./plein-ecran-sans-bordure.md)) ;
- **« Passer le launcher »** : on arrive droit dans le jeu, sans la fenêtre de l'éditeur (seulement si Gamer Room connaît le
  vrai `.exe` du jeu) ;
- **« Son nom »** et **« Changer la jaquette »** ([Jaquettes](./jaquettes.md)) ;
- **« Copier mes sauvegardes »** : tout de suite, dans Documents ([Sauvegardes](./sauvegardes.md)) ;
- **« Pour les curieux »**, refermé au départ : « Options de lancement » (des mots que le jeu comprend, comme `-windowed`),
  « Temps de jeu déjà joué » (en heures ; le compteur continue à partir de là ; pas pour un jeu dont le temps vient de Steam), le
  « Correctif Flawless Widescreen » (voir [Flawless Widescreen](./flawless-widescreen.md)), et où est le programme du jeu ;
- **« Retirer de Gamer Room »**, tout en bas, qui demande d'abord : « Non, on garde » est le choix de départ.

(Les trois DA de test gardent leur fenêtre « Modifier le jeu », avec son bouton « Enregistrer ».)

### « Retirer des jeux » (Paramètres → Jeux)

- **« Cocher un groupe »**, en haut : *Non installés*, *Ajoutés aujourd'hui*, *Ajoutés cette semaine*, *Sans jaquette*,
  *Doublons cachés*, et un groupe par origine (Steam, Epic…). Un clic coche tout le groupe, un 2e clic le décoche.
- La liste de **tous** les jeux (doublons compris), avec une recherche par nom.
- **Maj + clic** sur une case coche toute la plage depuis la case précédente.
- « **Choisir sur l'étagère** » : on coche les jeux directement sur l'étagère 3D (A coche, Y passe à la suite, B termine).
- « **Retirer** » demande une confirmation.

On y arrive aussi par la place libre, dans la ligne « Ce PC » du [menu sous le hub](./etages-du-hub.md).

::: warning Retirer ≠ désinstaller
Les jeux sont seulement **retirés de Gamer Room**. Ils restent installés sur le PC. Mais le temps compté par Gamer Room, la
jaquette et les réglages de ces jeux sont perdus. On peut les remettre avec [« Ajouter un jeu »](./detection-des-jeux-du-pc.md).
:::

## Comment ça marche

### Le fichier de la bibliothèque

[library.ts](../../src/main/library.ts) garde la liste des jeux en mémoire et la réécrit dans
`%APPDATA%\Gamer Room\library.json` à chaque changement. Chaque jeu contient notamment :

| Champ | Exemple | Sens |
| --- | --- | --- |
| `name` | « Hades II » | Nom affiché |
| `exePath`, `args` | `steam.exe`, `-applaunch <numéro Steam>` | Ce qu'on lance |
| `launchKind` | `steam` | Comment il se lance (voir [Lancement](./lancement-d-un-jeu.md)) |
| `realExePath` | `…\Hades2.exe` | Le vrai jeu, s'il passe par un launcher |
| `gameFolder` | `D:\SteamLibrary\…\Hades II` | Son dossier |
| `installed` | `false` | Pas installé (bouton « Installer ») |
| `playtimeSeconds` | `36000` | Temps compté par Gamer Room |
| `coverFile` | `a1b2c3.png` | Sa jaquette dans `covers/` |

La liste complète, avec une explication pour chaque champ, est dans le type `Game` de
[types.ts](../../src/shared/types.ts).

::: tip Écriture « atomique »
[jsonStore.ts](../../src/main/jsonStore.ts) écrit d'abord dans un fichier temporaire, puis le renomme. Si l'appli
plante pendant l'écriture, l'ancien fichier reste intact : on ne perd jamais toute la bibliothèque.
:::

### Les doublons ([duplicates.ts](../../src/shared/duplicates.ts))

- Deux jeux sont **« le même »** si leur nom est identique, sans tenir compte des majuscules, accents, symboles
  ™ ® et de la ponctuation : « Batman™: Arkham Knight » = « Batman Arkham Knight ».
- **On ne supprime jamais rien** : chaque exemplaire reste dans `library.json` (son temps de jeu, sa jaquette…).
- L'étagère n'affiche que le **meilleur exemplaire** : un exemplaire installé d'abord, puis par origine dans
  l'ordre Steam, Epic, Battle.net, GOG, Riot, jeu local.
- Les autres sont indiqués sous le nom du jeu (« Aussi sur Epic Games »).

## Pièges et choses à savoir

- Deux jeux **différents** avec le même nom seraient regroupés. C'est rare, et rien n'est perdu : « Retirer des jeux » les
  montre tous, même les « doublons cachés ».
- « Ajouter un jeu » ne repropose pas un jeu déjà présent sous le même nom, **sauf** un exemplaire
  installé quand ceux de Gamer Room ne le sont pas.
- **Deux fenêtres montrent les mêmes réglages** (la page du hub, et le volet) : `updateGame` et `removeGame` préviennent les
  deux (`sendToHubAndMenu`, [ipc.ts](../../src/main/ipc.ts)). Sans cela, un nom changé pendant la partie restait l'ancien dans le hub.

## Pour aller plus loin

- [Détection des jeux du PC](./detection-des-jeux-du-pc.md) · [Paramètres](./parametres.md)
