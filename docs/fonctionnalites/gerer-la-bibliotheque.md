# Gérer la bibliothèque (Modifier, supprimer, doublons)

**Mots-clés :** modifier un jeu, renommer, arguments, supprimer, retirer, suppression en masse, cases à cocher,
Maj+clic, groupes, non installés, sans jaquette, doublons, même jeu sur Steam et Epic, « Aussi sur »,
library.json, temps de jeu de départ

**Fichiers :**
[library.ts](../../src/main/library.ts) ·
[jsonStore.ts](../../src/main/jsonStore.ts) ·
[GameEditor.tsx](../../src/renderer/src/components/GameEditor.tsx) ·
[LibraryManager.tsx](../../src/renderer/src/components/LibraryManager.tsx) ·
[libraryGroups.ts](../../src/shared/libraryGroups.ts) ·
[duplicates.ts](../../src/shared/duplicates.ts) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

La bibliothèque est un simple fichier `library.json`. On peut modifier un jeu (« Modifier »), en supprimer plusieurs
d'un coup (« Gérer »), et quand un même jeu est présent plusieurs fois, l'étagère n'en montre qu'une boîte.

## Ce que voit le joueur

### « Modifier » (touche `E`, bouton Y / Triangle)

- le **nom** du jeu et ses **arguments** de lancement ;
- l'option **plein écran forcé** (à décocher pour un jeu qui le supporte mal) ;
- « **Sauter le launcher** » (seulement si Gamer Room connaît le vrai `.exe` du jeu) ;
- le **temps de jeu de départ** (pour reprendre un compteur d'ailleurs) ;
- le correctif **Flawless Widescreen** (voir [Flawless Widescreen](./flawless-widescreen.md)) ;
- **supprimer** le jeu de Gamer Room.

### « Gérer » (bouton en haut du hub)

- Des **groupes** en haut : *Non installés*, *Ajoutés aujourd'hui / cette semaine*, *Sans jaquette*,
  *Doublons cachés*, et un groupe par origine (Steam, Epic…). Un clic coche tout le groupe, un 2e clic le décoche.
- La liste de **tous** les jeux (doublons compris), avec une recherche par nom.
- **Maj + clic** sur une case coche toute la plage depuis la case précédente.
- « **Choisir sur l'étagère** » : un mode sélection directement sur l'étagère 3D.
- « **Supprimer** » demande une confirmation.

::: warning Supprimer ≠ désinstaller
Les jeux sont seulement **retirés de Gamer Room**. Ils restent installés sur le PC.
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

- Deux jeux **différents** avec le même nom seraient regroupés. C'est rare, et rien n'est perdu (voir « Gérer »).
- Les imports (« + Jeux de ce PC ») ne reproposent pas un jeu déjà présent sous le même nom, **sauf** un exemplaire
  installé quand ceux de Gamer Room ne le sont pas.

## Pour aller plus loin

- [Détection des jeux du PC](./detection-des-jeux-du-pc.md) · [Paramètres](./parametres.md)
