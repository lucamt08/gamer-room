# Ajouter un jeu à la main

**Mots-clés :** ajout manuel, glisser-déposer, drag and drop, choisir un .exe, raccourci .lnk, launcher ou jeu,
relais, vrai .exe, administrateur, nom du jeu

**Fichiers :**
[library.ts](../../src/main/library.ts) ·
[launcherDetect.ts](../../src/main/launcherDetect.ts) ·
[launchLearning.ts](../../src/main/launchLearning.ts) ·
[compatFlags.ts](../../src/main/compatFlags.ts) ·
[exeInfo.ts](../../src/main/exeInfo.ts) ·
[App.tsx](../../src/renderer/src/App.tsx)

## En une phrase

On donne à Gamer Room un `.exe` (ou un raccourci `.lnk`) ; il devine si c'est le jeu lui-même ou un launcher,
retire l'option « administrateur » qui bloquerait le lancement, puis cherche la jaquette et le vrai nom du jeu.

## Ce que voit le joueur

- Il **glisse** un `.exe` ou un raccourci sur la fenêtre de Gamer Room, ou il clique sur « + Ajouter » en haut
  (ou touche `A` au clavier) et choisit le fichier. Pas de bouton de manette : choisir un fichier demande une souris.
- La boîte apparaît sur l'étagère, d'abord avec une couleur unie, puis avec sa jaquette quelques secondes plus tard.

## Comment ça marche

```mermaid
flowchart TD
    A["Fichier choisi ou glissé"] --> B{".lnk ?"}
    B -- oui --> C["On lit la cible du raccourci<br/>(le .exe et ses arguments)"]
    B -- non --> D
    C --> D["Vérifications<br/>(le fichier existe, c'est un .exe)"]
    D --> E["Jeu, launcher ou relais ?<br/>launcherDetect.ts"]
    E --> F["Option « administrateur » retirée<br/>compatFlags.ts"]
    F --> G["Enregistré dans library.json"]
    G --> H["Jaquette + vrai nom<br/>(voir Jaquettes)"]
```

1. **Le raccourci** : Electron sait lire un `.lnk` (`shell.readShortcutLink`) : on récupère le `.exe` visé, ses
   arguments et son dossier de travail.
2. **Le nom proposé** : le nom du fichier nettoyé (`my_super-game.exe` → « my super game »), en attendant mieux.
3. **Jeu, launcher ou relais ?** [launcherDetect.ts](../../src/main/launcherDetect.ts) devine ce que lance ce `.exe` :

   | Type (`launchKind`) | Exemple | Ce que c'est |
   | --- | --- | --- |
   | `game` | `GhostOfTsushima.exe` | Le jeu lui-même |
   | `launcher` | `REDprelauncher.exe` (Cyberpunk) | Un programme avec une fenêtre où l'on clique sur « Jouer » |
   | `relay` | `b1.exe` (Black Myth Wukong) | Un petit `.exe` sans fenêtre qui démarre aussitôt le vrai jeu |

   Les indices : des mots comme *launcher*, *bootstrap*, *loader* dans le nom ou la carte d'identité du `.exe`,
   des fichiers typiques des launchers à côté (Qt, Chromium, Electron), ou un tout petit `.exe` avec un `.exe`
   bien plus gros dans un sous-dossier. Quand il trouve le vrai jeu, il le note dans `realExePath`.
4. **L'option administrateur** : si « Exécuter ce programme en tant qu'administrateur » est cochée sur le `.exe`,
   Windows refuserait que Gamer Room le lance. [compatFlags.ts](../../src/main/compatFlags.ts) retire seulement
   cette option (dans le registre de l'utilisateur), en gardant les autres.
5. **La carte d'identité du `.exe`** ([exeInfo.ts](../../src/main/exeInfo.ts)) : nom du produit et éditeur, lus
   directement dans le fichier (ce que montre clic droit → Propriétés → Détails).
6. **Jaquette et nom** : voir [Jaquettes](./jaquettes.md).

## Gamer Room apprend au premier lancement

La détection à l'ajout n'est qu'une première idée. Au **premier lancement**, Gamer Room regarde quel programme
ouvre vraiment la fenêtre du jeu ([launchLearning.ts](../../src/main/launchLearning.ts)) :

- si ce n'est pas le `.exe` ajouté, il le retient dans `realExePath` ;
- si le jeu porte encore le nom de son launcher (« Longshot », « b1 »…), il cherche son vrai nom et sa jaquette.

## Pièges et choses à savoir

- **Raccourcis vers une adresse** (`steam://…`) : pas pris en charge pour l'instant. Pour Steam, il vaut mieux
  passer par « + Jeux de ce PC ».
- Le `.exe` d'un **anti-triche** (BattlEye, EasyAntiCheat) n'est jamais retenu comme « vrai jeu » (voir
  [Lancement d'un jeu](./lancement-d-un-jeu.md)).
- On peut corriger le nom, les arguments ou le choix « sauter le launcher » dans **Modifier** (voir
  [Gérer la bibliothèque](./gerer-la-bibliotheque.md)).

## Pour aller plus loin

- [Détection des jeux du PC](./detection-des-jeux-du-pc.md) : l'ajout automatique, recommandé.
- [Lancement d'un jeu](./lancement-d-un-jeu.md)
