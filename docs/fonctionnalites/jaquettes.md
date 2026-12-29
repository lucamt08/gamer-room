# Jaquettes (SteamGridDB)

**Mots-clés :** image, cover, couverture, boîte, SteamGridDB, clé API, recherche de jaquette, nom officiel,
faute de frappe, abréviation, cover://, cache des images, mauvaise jaquette, jeu mal renommé, nom du dossier

**Fichiers :**
[steamgriddb.ts](../../src/main/steamgriddb.ts) ·
[coverCatchUp.ts](../../src/main/coverCatchUp.ts) ·
[gameNames.ts](../../src/main/gameNames.ts) ·
[covers.ts](../../src/main/covers.ts) ·
[squareCover.ts](../../src/main/squareCover.ts) ·
[CoverPicker.tsx](../../src/renderer/src/components/CoverPicker.tsx) ·
[settings.ts](../../src/main/settings.ts)

## En une phrase

Gamer Room cherche le jeu sur **SteamGridDB** (un site communautaire de jaquettes), télécharge l'image une seule
fois dans le dossier de l'appli, et l'affiche sur la boîte. Si le nom est bizarre, il essaie tout seul d'autres
orthographes.

## Ce que voit le joueur

- **Automatiquement** : après l'ajout d'un jeu, la jaquette arrive toute seule, et le jeu est renommé avec son nom
  officiel (« HorizonForbiddenWest_x64 » devient « Horizon Forbidden West »).
- **À la main** : touche `C` (X / Carré) sur l'étagère, « Jaquette » dans la fiche du jeu, ou « Changer la jaquette » dans ses
  [réglages](./gerer-la-bibliotheque.md). La fenêtre « Changer la jaquette » a deux étapes : choisir le bon jeu dans les
  résultats, puis l'image parmi celles proposées. (Un seul jeu trouvé : ses images sont montrées tout de suite.)
- **Sans clé SteamGridDB** : les jaquettes arrivent quand même, par le
  [serveur des jaquettes](./serveur-des-jaquettes.md). Sans clé ET sans serveur (en panne, pas d'Internet), les
  boîtes restent d'une couleur unie (calculée à partir du nom du jeu).
- **Après « [Ajouter un jeu](./detection-des-jeux-du-pc.md) »**, les jaquettes sont cherchées 4 à la fois
  (`COVER_SEARCHES_AT_ONCE`).
- **Clé ajoutée après les jeux** : dès qu'on enregistre la clé, les jaquettes des jeux qui n'en ont pas arrivent
  toutes seules, sans rien relancer. Que la clé soit mise avant ou après l'ajout des jeux, le résultat est le même.

## Comment ça marche

### La clé API

Un joueur peut mettre **sa propre clé** SteamGridDB (gratuite : steamgriddb.com → Préférences → API) dans Paramètres → Appli →
« Pour les curieux » → « Ma clé SteamGridDB ». Elle est rangée dans `settings.json` sur le PC, **jamais** dans le code ni dans
Git. Elle est **facultative** : sans elle, Gamer Room passe par le [serveur des jaquettes](./serveur-des-jaquettes.md), qui a la clé
de Gamer Room (`canFetchArt()` : clé du joueur OU serveur). Avec elle, le joueur ne dépend que de lui.

### La recherche automatique (`autoCover`)

```mermaid
flowchart TD
    A["Jeu ajouté"] --> B{"Jeu Steam ?"}
    B -- oui --> C["On demande directement<br/>par son numéro Steam (exact)"]
    B -- non --> D["Recherche par le nom"]
    D --> E{"Trouvé ?"}
    E -- non --> F["Autres orthographes<br/>(gameNames.ts)"]
    F --> G["Autres noms possibles :<br/>carte d'identité du .exe,<br/>nom du dossier"]
    E -- "oui, sûr" --> H["1re jaquette appliquée<br/>+ nom officiel"]
    G -- "nom identique" --> H
    E -- "plusieurs possibles" --> I["L'interface demande<br/>au joueur de choisir"]
    G -- "rien" --> J["Boîte de couleur unie"]
```

### Quand le jeu trouvé est-il « sûr » ?

SteamGridDB répond presque toujours quelque chose, même pour un jeu qu'il ne connaît pas. Avant le 22/12/2026, un nom
seulement **ressemblant** suffisait : un jeu inconnu posé sur le Bureau (dossier `Desktop`) devenait « Desktop
Dungeons », avec sa jaquette. Maintenant, ça dépend d'où vient le nom essayé :

| Nom essayé | Ce qu'il faut pour l'accepter |
| --- | --- |
| **Le nom du jeu** | Il peut être en court ou avec une faute (« witcher3 », « horizon forbiden west »). Mais un seul mot qui ressemble ne suffit pas (« Plante » n'est pas « Plantera »), et le **numéro** doit être le même (« GTA5 » n'est pas « GTA: Underground ») : `isCredibleGame`. |
| **Un nom deviné** (écrit dans le `.exe`, ou nom du dossier) | Il doit être **identique** à celui du jeu trouvé. L'édition et les espaces ne comptent pas : `isIdenticalGame`. |
| **Le vrai jeu derrière un launcher** | Le plus ressemblant, comme avant : le nom du launcher, lui, ne veut rien dire. |

- **Bureau, Téléchargements, Documents…** ne servent jamais de nom, ni les dossiers au-dessus
  (`NOT_GAME_FOLDERS`). Un jeu posé dans `C:\Users\isaac` était cherché avec le nom de session du joueur : ça donnait
  « Isaac the Adventurer », et ce nom n'a rien à faire dans une recherche sur Internet.
- **Jeu d'un magasin** (Steam, Epic, Battle.net, Riot, GOG) : son nom est déjà le bon, on n'en essaie pas d'autre. Le
  `.exe` noté pour lui est souvent celui du magasin : un jeu Riot inconnu aurait reçu la jaquette de « Riot Client ».
- **Nom écrit par le joueur** : jamais remplacé par celui d'un autre jeu. Seule son écriture peut être corrigée
  (« RE4 » devient « Resident Evil 4 »).
- **Pas sûr ?** Le nom et la boîte unie restent. Quand on ajoute un seul jeu, l'interface propose la liste.

### Le rattrapage des jaquettes manquantes ([coverCatchUp.ts](../../src/main/coverCatchUp.ts))

La recherche automatique a lieu au moment où le jeu est ajouté. Sur un nouveau PC, on importe souvent ses jeux
**avant** d'avoir mis la clé : leur recherche répond « pas de clé », et avant, rien ne la relançait (ticket #52).
Maintenant, `fillMissingCovers` repasse sur tous les jeux **sans jaquette**, un par un, en arrière-plan :

- quand on **enregistre une nouvelle clé** dans les Paramètres ([ipc.ts](../../src/main/ipc.ts)) ;
- au **démarrage** s'il y a une clé ou le serveur des jaquettes ([index.ts](../../src/main/index.ts)), juste après la
  correction des noms de launchers : ça rattrape aussi une recherche ratée (pas d'internet, serveur en panne…).

Chaque jaquette trouvée est envoyée tout de suite à l'interface (`gameUpdated`). Si plusieurs jeux SteamGridDB
correspondent, on ne demande rien (sinon une fenêtre par jeu !) : la boîte reste unie, et le joueur choisit avec
« Changer la jaquette ». Si la clé est refusée (401) ou si le serveur des jaquettes est en panne, on s'arrête
(`isFatalArtError`) : inutile d'essayer les autres jeux.

### Retrouver le bon nom ([gameNames.ts](../../src/main/gameNames.ts))

Les noms de fichiers ne ressemblent souvent pas au nom du jeu. Ce fichier propose jusqu'à 8 orthographes
« nettoyées » à essayer l'une après l'autre :

- enlever les mots techniques : `x64`, `win64`, `shipping`, `dx12`, `launcher`… ;
- enlever les mots d'édition : *GOTY*, *Deluxe*, *Remastered*, *Definitive*… ;
- remplacer les abréviations : `RE` → Resident Evil, `GTA` → Grand Theft Auto, `TLOU` → The Last of Us… ;
- séparer les mots collés : `HorizonForbiddenWest` → « Horizon Forbidden West » ;
- essayer le chiffre romain : « Grand Theft Auto 5 » → « Grand Theft Auto V ».

Ensuite, les résultats sont triés du plus ressemblant au moins ressemblant. Si un nom est vraiment générique
(« launcher », « game », « start »), il n'est jamais utilisé seul.

### Le cache des images ([covers.ts](../../src/main/covers.ts))

- L'image est téléchargée **une seule fois** dans `%APPDATA%\Gamer Room\covers\`.
- L'interface l'affiche avec une adresse spéciale : `cover://img/<fichier>`.

::: tip Pourquoi une adresse spéciale ?
Pour la sécurité, l'interface n'a pas le droit de lire les fichiers du disque (`file://`). Le protocole
`cover://` ne donne accès **qu'au** dossier des jaquettes. Il envoie aussi une autorisation spéciale
(`Access-Control-Allow-Origin`) dont l'étagère 3D a besoin pour transformer l'image en texture.
Trois exceptions :

- `cover://sgdb/…` relaie les images de SteamGridDB que l'interface doit pouvoir **lire**, pas seulement montrer : une image
  animée (est-ce un extrait de vidéo ? voir [Le carrousel et le fond du hub](./carrousel-et-fond.md)) et le logo d'un jeu, dont une
  des [animations de lancement](./animations-de-lancement.md) découpe les lettres ;
- `cover://clip/…` sert les vidéos et les images des [clips](./clips.md), seulement depuis leur dossier ;
- `cover://jeu/…` sert la
  [photo du jeu figé](./bouton-xbox-ps-et-menu-en-jeu.md#le-principe-le-jeu-se-fige-sa-photo-prend-sa-place). Elle n'est jamais sur
  le disque : seulement en mémoire, une à la fois.
:::

## Pièges et choses à savoir

- **Clé refusée (erreur 401)** : la clé du joueur est fausse ou a été changée sur le site.
- **Jeu sans jaquette après un import** : normal si SteamGridDB ne le connaît pas (*Magic: Legends*), si c'est un
  contenu en plus et pas un jeu (*ARK Valguero*), ou si plusieurs jeux ont un nom proche (*Auto Chess*, *CRSED*) :
  Gamer Room ne devine pas. Le joueur choisit avec « Changer la jaquette ».
- Un jeu qui porte le nom de son **launcher** (« Longshot ») est recherché avec les noms du vrai jeu d'abord.
- Le nom officiel n'est appliqué que si le résultat est **sûr**. Sinon, c'est le joueur qui choisit.
- **Un jeu a déjà une mauvaise jaquette** (reçue avant le 22/12/2026) : elle reste, l'appli ne revient pas sur un jeu qui a
  une jaquette. Choisir la bonne avec « Changer la jaquette ».
- **Les faux jeux du [robot testeur](../robot-testeur.md)** n'ont jamais de jaquette (`GAMER_ROOM_NO_ART`).
- **Jaquettes carrées** : la DA « Pop » a des tuiles carrées. Pour elles, `squareCover.ts` télécharge EN PLUS une
  jaquette carrée du même jeu SteamGridDB, si elle existe (détails : [DA Cinéma et Pop](./da-cinema-et-pop.md)).

## Pour aller plus loin

- [Ajouter un jeu à la main](./ajouter-un-jeu-a-la-main.md) · [L'étagère 3D](./etagere-3d.md)
