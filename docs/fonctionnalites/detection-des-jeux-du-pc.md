# Détection des jeux du PC

**Mots-clés :** Ajouter un jeu, + Ajouter un jeu, « + Jeux de ce PC » (son ancien nom), importer, scanner, trouver mes jeux,
« Tous tes jeux sont déjà là », bibliothèque Steam, Epic, Battle.net, GOG, Riot, jeux sans launcher, .exe, détective, note, à
vérifier, dossier de jeux

**Fichiers :**
[pcGames.ts](../../src/main/pcGames/pcGames.ts) ·
[pcGameDetect.ts](../../src/main/pcGames/pcGameDetect.ts) ·
[mainExe.ts](../../src/main/pcGames/mainExe.ts) ·
[epicGames.ts](../../src/main/pcGames/epicGames.ts) ·
[epicSources.ts](../../src/main/pcGames/epicSources.ts) ·
[epicInstalls.ts](../../src/main/pcGames/epicInstalls.ts) ·
[battleNetGames.ts](../../src/main/pcGames/battleNetGames.ts) ·
[gogGames.ts](../../src/main/pcGames/gogGames.ts) ·
[riotGames.ts](../../src/main/pcGames/riotGames.ts) ·
[registry.ts](../../src/main/pcGames/registry.ts) ·
[steamLibrary.ts](../../src/main/steamLibrary.ts) ·
[steamAppInfo.ts](../../src/main/steamAppInfo.ts) ·
[steamAppInfoShards.ts](../../src/main/steamAppInfoShards.ts) ·
[duplicates.ts](../../src/shared/duplicates.ts) ·
[PcImport.tsx](../../src/renderer/src/components/PcImport.tsx)

## En une phrase

Quand on ouvre **« Ajouter un jeu »**, Gamer Room demande à chaque launcher la liste de ses jeux
(en lisant ses fichiers sur le disque), puis fouille le PC à la recherche des jeux sans launcher, et propose
tout ce qui n'est pas encore dans la bibliothèque.

## Ce que voit le joueur

1. **« Ajouter un jeu »** s'ouvre de plusieurs endroits : « + Ajouter un jeu », au bout des [bibliothèques](./bibliotheques.md) (à
   la souris) ; Paramètres → Jeux ; la ligne « Bibliothèques » du [menu sous le hub](./etages-du-hub.md) ;
   [« Rechercher »](./recherche-et-clavier-virtuel.md), sous les résultats (« Il manque un jeu ? ») ; et le milieu du hub, tant
   que la bibliothèque est vide (« Chercher les jeux de ce PC »).
2. La fenêtre montre les jeux trouvés, **rangés par launcher** : Steam, Epic Games, Battle.net, GOG,
   Riot Games, puis « Autres jeux détectés ».
3. Les jeux sûrs sont **déjà cochés**. Les jeux « à vérifier » sont décochés, avec la raison de leur détection
   (ex. « moteur Unity · dans un dossier de jeux »).
4. **« + Dossier de jeux… »** ajoute un dossier où chercher (ex. `E:\MesJeux`) : la recherche est relancée. **« + Un programme
   (.exe)… »** sert pour [un jeu que Gamer Room n'a pas trouvé](./ajouter-un-jeu-a-la-main.md).
5. **« Ajouter (12) »** : on se retrouve sur l'étagère, avec les nouveaux jeux, et leurs jaquettes arrivent l'une après l'autre.

Rien de nouveau ? La fenêtre le dit en grand, **« Tous tes jeux sont déjà là »**, avec les deux mêmes issues : « Montrer un programme
(.exe) » et « Chercher dans un dossier ». Une liste vide, sans rien dire, faisait croire à une panne.

## Comment ça marche

### Le chemin complet

```mermaid
sequenceDiagram
    actor J as Joueur
    participant UI as Interface<br/>PcImport.tsx
    participant C as Cerveau<br/>ipc.ts
    participant D as Disque<br/>(launchers)

    J->>UI: « Ajouter un jeu »
    par En même temps
        UI->>C: steamListGames()
        C->>D: lit Steam
    and
        UI->>C: pcListGames()
        C->>D: lit les autres
    end
    C-->>UI: listes des jeux
    UI->>J: affiche, coche les sûrs
    J->>UI: « Ajouter »
    UI->>C: pcAddGames(clés)
    C->>D: refait la recherche
    C->>C: enregistre<br/>library.json
    C-->>UI: jeux ajoutés
    UI->>UI: cherche les jaquettes
```

À noter :

- Dans le cerveau, `steamListGames()` appelle [steamLibrary.ts](../../src/main/steamLibrary.ts) et
  `pcListGames()` / `pcAddGames()` appellent [pcGames.ts](../../src/main/pcGames/pcGames.ts). L'enregistrement
  se fait dans [library.ts](../../src/main/library.ts).
- **Steam est lu à part** ([steamLibrary.ts](../../src/main/steamLibrary.ts)), mais affiché dans la même fenêtre,
  en premier. Les deux recherches partent en même temps : si l'une échoue (Steam pas installé), l'autre
  s'affiche quand même.
- Tous les autres launchers passent par le **chef d'orchestre** [pcGames.ts](../../src/main/pcGames/pcGames.ts)
  (fonction `findAll()`).

### Étape 1 : demander aux launchers (la méthode sûre)

Chaque launcher note quelque part sur le disque la liste de ses jeux. Gamer Room lit ces notes, **sans Internet
et sans se connecter à aucun compte**. Chaque launcher a sa propre façon de ranger ses notes :

| Launcher | Où il note ses jeux installés | Jeux pas installés | Fichier |
| --- | --- | --- | --- |
| **Steam** | Un fichier `appmanifest_<numéro>.acf` par jeu, dans chaque bibliothèque Steam | Le cache de Steam, en binaire (nouveau Steam : 256 petits fichiers dans `appcache\appinfo` ; ancien : un seul, `appinfo.vdf`), + `librarycache`. Les deux sont lus | [steamLibrary.ts](../../src/main/steamLibrary.ts), [steamAppInfo.ts](../../src/main/steamAppInfo.ts), [steamAppInfoShards.ts](../../src/main/steamAppInfoShards.ts) |
| **Epic Games** | Ancien launcher : un fichier `.item` (du JSON) par jeu dans `ProgramData\Epic\…\Manifests`. Nouveau launcher : `installations.jsonl` dans `%LOCALAPPDATA%\com.epicgames.eglv2`. Les deux sont lus | Ancien : `catcache.bin` (du JSON caché en Base64). Nouveau : `cache\prod\catalog-cache.json`. Les deux sont lus | [epicSources.ts](../../src/main/pcGames/epicSources.ts), [epicGames.ts](../../src/main/pcGames/epicGames.ts) |
| **Battle.net** | `product.db`, un fichier binaire au format [protobuf](../glossaire.md#protobuf) | Une liste écrite à la main (`CATALOG`) : jeux gratuits et jeux déjà installés un jour | [battleNetGames.ts](../../src/main/pcGames/battleNetGames.ts) |
| **GOG** | Le [registre Windows](../glossaire.md#registre-windows) (`HKLM\…\GOG.com\Games`) | — | [gogGames.ts](../../src/main/pcGames/gogGames.ts) |
| **Riot Games** | Des fichiers `.yaml` dans `ProgramData\Riot Games\Metadata` + le registre | Tous (les jeux Riot sont gratuits) | [riotGames.ts](../../src/main/pcGames/riotGames.ts) |

Ces jeux sont **sûrs** : ils sont cochés d'office.

::: tip Toujours une solution générale
On ne code jamais de chemin en dur comme `D:\Jeux\Valorant`. On lit **où** le launcher a installé ses jeux dans
ses propres fichiers. C'est pour ça que ça marche sur n'importe quel PC.
:::

### Étape 2 : la détection générale, comme un détective

Pour les jeux **sans launcher** (ou d'un launcher pas encore géré), [pcGameDetect.ts](../../src/main/pcGames/pcGameDetect.ts)
mène l'enquête en 4 temps.

```mermaid
flowchart LR
    A["1. Les suspects<br/>tous les .exe<br/>intéressants"] --> B["2. On écarte<br/>ce qui n'est<br/>sûrement pas un jeu"]
    B --> C["3. La note<br/>« est-ce un jeu ? »"]
    C --> D["4. Le nom<br/>du jeu"]
    D --> E["Proposé<br/>(coché ou à vérifier)"]
```

**1. Les suspects.** On rassemble les `.exe` venant de 3 endroits :

- les `.exe` que **Windows** a reconnus comme des jeux (la Game Bar les note dans le registre ; la même liste sert aussi à
  [sauter le launcher](./lancement-d-un-jeu.md#sauter-le-launcher) d'un jeu Steam) ;
- le `.exe` principal de chaque sous-dossier des **dossiers de jeux** : `Games`, `Jeux`… à la racine de chaque
  disque, plus ceux ajoutés à la main. Le « `.exe` principal » est choisi par [mainExe.ts](../../src/main/pcGames/mainExe.ts) :
  le moins profond, et à égalité le plus gros, en ignorant installateurs, anti-triche, outils… ;
- les **raccourcis** du bureau et du menu Démarrer.

**2. On écarte** d'office : les dossiers de Windows, les jeux Steam / Epic / Battle.net / GOG / Riot (déjà
trouvés à l'étape 1), les jeux déjà dans Gamer Room, les installateurs, les launchers eux-mêmes, les applis du
Microsoft Store, et les logiciels d'éditeurs connus (Microsoft, Google, NVIDIA, Discord…).

**3. La note « est-ce un jeu ? ».** Chaque indice rapporte des points :

| Indice | Points |
| --- | --- |
| Moteur de jeu reconnu (Unity, Unreal, Godot, GameMaker, RPG Maker, Ren'Py) | +3 |
| Reconnu comme jeu par Windows | +3 |
| Dans un dossier de jeux | +2 |
| Fichiers DLSS / FSR (technologies d'image des cartes graphiques) | +2 |
| Fichiers Steam (`steam_api.dll`) | +2 |
| Gros `.exe` (plus de 30 Mo) | +1 |

| Note totale | Résultat |
| --- | --- |
| **4 ou plus** | Proposé et **coché** (sûrement un jeu) |
| **2 ou 3** | Proposé **décoché**, marqué « à vérifier » |
| **0 ou 1** | Pas proposé |

*Exemple :* `D:\Games\MonJeu\MonJeu.exe` avec `UnityPlayer.dll` à côté → moteur Unity (+3) + dossier de jeux
(+2) = **5** → coché.

**4. Le nom.** On lit la « carte d'identité » du `.exe` (le nom du produit inscrit dedans par l'éditeur), sinon
on prend le nom du dossier. Si plusieurs `.exe` viennent du même jeu, on ne garde que le mieux noté.

### Étape 3 : enlever les doublons

Un même jeu peut être trouvé deux fois (ex. chez Epic **et** chez GOG). `withoutDuplicates()` n'en garde qu'un :
de préférence un exemplaire installé, sinon le premier trouvé (les launchers passent avant la détection générale).

Ensuite, `isAlreadyAdded()` retire les jeux **déjà dans Gamer Room** : même launcher + même identifiant, même
`.exe`, ou même nom (« VALORANT » = « Valorant », voir [duplicates.ts](../../src/shared/duplicates.ts)).
C'est pour ça qu'on peut relancer la recherche après avoir installé un nouveau jeu sans créer de doublon.

### Étape 4 : l'ajout

Quand le joueur clique sur « Ajouter », l'interface n'envoie que les **clés** des jeux cochés (ex. `pc:d:\games\monjeu\monjeu.exe`),
jamais les chemins. `addPcGames()` **refait toute la recherche** et retrouve les jeux par leur clé. Ensuite,
selon le launcher :

| Cas | Comment le jeu sera lancé |
| --- | --- |
| Epic, Battle.net, Riot (installé) | Par son launcher ([lancement par le magasin](../glossaire.md#lancement-par-le-magasin)) |
| Epic, Battle.net, Riot (pas installé) | Boîte grise avec un bouton « Installer », qui ouvre la [carte « Installer »](./installations.md) de Gamer Room |
| GOG, jeux sans launcher | Directement par son `.exe` |

Les jeux sont enregistrés dans `library.json` ([library.ts](../../src/main/library.ts)), puis la taille de
leur dossier est calculée en arrière-plan et les jaquettes sont cherchées chez SteamGridDB.

## Pièges et choses à savoir

- **Jamais sûr à 100 %.** La détection générale peut se tromper (un logiciel pris pour un jeu, un jeu raté).
  C'est pour ça que les jeux sont **proposés**, jamais ajoutés tout seuls.
- **Pourquoi refaire la recherche à l'ajout ?** Par sécurité : l'interface ne doit jamais pouvoir dire au cerveau
  « ajoute ce chemin-là ». Conséquence : l'ajout prend autant de temps que la recherche.
- **La recherche bloque le cerveau pendant qu'elle tourne** (elle lit le registre et beaucoup de dossiers en
  attendant chaque réponse). Ce n'est pas grave pour une action ponctuelle lancée par le joueur, mais il ne faut
  **jamais** l'appeler dans un suivi qui tourne en boucle (voir `CLAUDE.md`, « Processus principal = souris et
  clavier »).
- **Un launcher qui change l'endroit où il note ses jeux.** C'est arrivé avec le nouveau launcher d'Epic
  (décembre 2026) : il a **vidé** le dossier `Manifests` et note tout ailleurs. Gamer Room ne lisait que l'ancien
  endroit : tous les jeux Epic sont passés « Non installé » d'un coup, alors que rien n'avait été désinstallé. Deux
  protections depuis :
  1. [epicSources.ts](../../src/main/pcGames/epicSources.ts) lit **tous les endroits connus** et réunit ce qu'il y
     trouve. Un endroit absent ou vide ne « vide » jamais la liste. Epic change encore ? On y ajoute une lecture.
  2. **Filet de sécurité** ([epicInstalls.ts](../../src/main/pcGames/epicInstalls.ts), `stillOnDisk`) : un jeu
     qu'Epic ne liste plus mais dont le **dossier et le .exe sont toujours sur le disque** reste « installé » (une
     ligne dans le journal le signale). Un jeu vraiment désinstallé n'a plus son dossier : lui repasse bien en
     « Non installé ».

  Le nouveau fichier ne donne pas le **nom** du jeu ni s'il s'agit d'un jeu ou d'un logiciel : c'est le catalogue
  qui le dit. Il indique aussi `FortniteBootstrapper.exe` au lieu de `FortniteLauncher.exe` : un petit programme
  qui démarre le vrai jeu, jamais retenu comme « le jeu » (`STARTER_EXE`). Les fichiers du **compte** du nouveau
  launcher (dossier `auth`) ne sont jamais lus.

  Ce fichier (`installations.jsonl`) garde aussi toute l'**histoire** : une ligne de plus à chaque étape d'un jeu. Seule sa
  **dernière** ligne dit vrai, et sans dossier d'installation, il a été désinstallé.
- **Steam aussi a changé de rangement** (décembre 2026). Les infos de tous les jeux (nom, taille, programme à lancer)
  étaient dans un seul fichier, `appcache\appinfo.vdf`. Steam l'a supprimé et les répartit dans **256 petits
  fichiers** (`appcache\appinfo\appinfo_00.vdf` à `appinfo_ff.vdf`). Gamer Room ne trouvait plus rien, et rien ne le
  montrait à l'écran : les jeux **pas installés** n'étaient plus proposés (18 jeux trouvés au lieu de 73 chez Isaac),
  leur taille n'était plus estimée, et le launcher d'un éditeur n'était plus sauté dès le premier lancement. Depuis :
  1. les **deux rangements** sont lus, car tous les PC n'ont pas la même version de Steam. Les deux sont là ? Le plus
     récent sert (un vieux fichier peut traîner après une mise à jour) ;
  2. rien ne dit dans lequel des 256 fichiers est un jeu : on les lit tous (environ 40 ms), puis seulement ceux qui ont
     changé ;
  3. un fichier **illisible** (Steam est peut-être en train de l'écrire) ne vide jamais la liste : on garde ce qu'on en
     savait, et une ligne dans le journal le signale.

  Le format exact est expliqué en haut de [steamAppInfoShards.ts](../../src/main/steamAppInfoShards.ts).
- **Epic, jeux pas installés** : la liste vient d'un cache qu'Epic met à jour quand on ouvre son launcher. Un jeu
  acheté récemment n'apparaît qu'après avoir ouvert Epic au moins une fois.
- **Battle.net** ne garde pas sur le PC la liste des jeux achetés : seulement les jeux installés. D'où la liste
  `CATALOG`, écrite à la main. Un jeu en cours de **téléchargement** est déjà dans `product.db`, avec son .exe parfois déjà
  là : il n'est compté « installé » que quand Battle.net le dit prêt.
- **GOG** : la détection existe, mais n'a pas encore été testée sur un vrai PC avec des jeux GOG.
- **Microsoft Store / Xbox** : ces jeux sont ignorés (leurs dossiers sont protégés par Windows).
- **Ouvrir un lien de launcher** (`com.epicgames.launcher://…`) : avec `rundll32.exe url.dll,FileProtocolHandler`
  ou `shell.openExternal`, **jamais avec `explorer.exe`**. Lancé par un programme, explorer ignore le lien et ouvre
  le dossier Documents à la place.

## Pour aller plus loin

- **Ajouter un nouveau launcher** : la marche à suivre est dans [CLAUDE.md](../../CLAUDE.md), section
  « Ajouter un launcher ».
- **Ce qui se passe ensuite** : le suivi installé / pas installé (`steamInstalls.ts`, `epicInstalls.ts`…) met à
  jour les boîtes toutes les 5 à 10 s. Voir [Installer un jeu et suivre les téléchargements](./installations.md).
- [Vue d'ensemble](../vue-d-ensemble.md) · [Glossaire](../glossaire.md)
