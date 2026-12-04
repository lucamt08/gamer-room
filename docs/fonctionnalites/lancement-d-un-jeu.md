# Lancement d'un jeu

**Mots-clés :** Jouer, lancer, démarrer, écran de chargement, launcher, Steam, Epic, Battle.net, Riot, Valorant,
trouver la fenêtre du jeu, vrai .exe, sauter le launcher, REDlauncher, anti-triche, BattlEye, EasyAntiCheat,
fin de partie, retour au hub, fermeture forcée, bouclier, installateur, .NET, Larian, LariLauncher, deviner le jeu

**Fichiers :**
[gameLauncher.ts](../../src/main/gameLauncher.ts) ·
[launch.ts](../../src/shared/launch.ts) ·
[launchLearning.ts](../../src/main/launchLearning.ts) ·
[steamLauncherSkip.ts](../../src/main/steamLauncherSkip.ts) ·
[knownLaunchers.ts](../../src/main/knownLaunchers.ts) ·
[battleNetLaunch.ts](../../src/main/pcGames/battleNetLaunch.ts) ·
[riotLaunch.ts](../../src/main/pcGames/riotLaunch.ts) ·
[LoadingScreen.tsx](../../src/renderer/src/components/LoadingScreen.tsx) ·
[windowManager.ts](../../src/main/windowManager.ts)

## En une phrase

Au clic sur « Jouer », le rideau couvre l'écran avec l'écran de chargement, Gamer Room démarre le jeu (directement
ou par son launcher), cherche la fenêtre du **vrai** jeu, la passe en plein écran sans bordure, puis lève le rideau
sur le jeu. Quand le jeu se ferme, il fait le chemin inverse.

## Ce que voit le joueur

1. « Jouer » → la lave s'embrase, la jaquette frémit puis s'envole, la lave se disperse jusqu'au noir ; une fente
   s'ouvre alors sur l'écran de chargement, avec la jaquette du jeu floutée en fond (détails :
   [Le rideau](./rideau.md#l-animation-de-lancement-du-hub-au-rideau-sur-du-noir)).
2. Le jeu apparaît en fondu, en plein écran. Jamais le bureau, jamais un launcher qui clignote.
3. S'il faut cliquer dans un launcher (se connecter, « Jouer »…) : le bouton **« Afficher le launcher »**
   (bouton A, ou Entrée).
4. À la fermeture du jeu : « Retour à Gamer Room… », puis l'étagère.

## Comment ça marche

### Le déroulé complet

```mermaid
sequenceDiagram
    actor J as Joueur
    participant H as Hub
    participant R as Rideau
    participant L as gameLauncher.ts
    participant W as Windows

    J->>H: « Jouer »
    H->>L: launchGame()
    L->>R: couvre l'écran (fondu)
    L->>H: se cache derrière
    L->>R: bouclier : « toujours au-dessus »
    Note over L: Préparation éventuelle :<br/>Flawless Widescreen, ouvrir Battle.net
    L->>W: démarre le .exe (jeu, launcher ou Steam)
    loop toutes les 0,5 s
        L->>W: quelles fenêtres sont ouvertes ?
    end
    Note over L: Fenêtre du vrai jeu trouvée
    L->>W: plein écran sans bordure
    L->>R: se lève sur le jeu (fondu)
    loop toutes les secondes
        L->>W: le jeu tourne-t-il encore ?
    end
    Note over L: Jeu fermé
    L->>R: « Retour à Gamer Room… »
    L->>H: réapparaît derrière le rideau
    L->>R: se lève sur l'étagère
```

### Les façons de lancer un jeu (`launchKind`)

| Type | Exemple | Ce que lance Gamer Room | Comment il reconnaît le jeu |
| --- | --- | --- | --- |
| `game` | Un jeu sans launcher | Le `.exe` du jeu | La fenêtre du programme lancé (ou de ses enfants) |
| `relay` | Black Myth Wukong (`b1.exe`) | Le petit `.exe` relais | Une fenêtre d'un de ses programmes enfants |
| `launcher` | Cyberpunk sur GOG (REDprelauncher) | Le vrai jeu directement si on le connaît, sinon le launcher | Le vrai `.exe` (`realExePath`) |
| `steam` | Tout jeu Steam | `steam.exe -applaunch <numéro>` | Un programme du **dossier** du jeu |
| `store` | Epic, Battle.net, Riot | La commande du launcher | Un programme du **dossier** du jeu |

### Reconnaître la fenêtre du vrai jeu

Du plus sûr au moins sûr ([`findWindows`](../../src/main/gameLauncher.ts)) :

1. elle appartient au **vrai `.exe`** du jeu (`realExePath`), connu à l'ajout ou appris au premier lancement ;
2. jeu de magasin : elle appartient à un programme **du dossier du jeu**, qui n'est pas un launcher ;
3. sinon : la plus grande fenêtre du programme lancé ou de ses enfants ;
4. dernier recours : une **nouvelle** fenêtre au premier plan.

Ensuite, on attend que la même fenêtre reste en plein écran 5 s : certains jeux affichent d'abord un petit
écran d'accueil, ou remettent leur bordure juste après le démarrage.

On cherche la fenêtre pendant **30 s** pour un jeu normal, et **5 min** quand il passe par Steam ou un launcher
(le temps de cliquer sur « Jouer », d'une mise à jour…). L'écran de chargement reste au moins 1,5 s, pour éviter
un clignotement.

### Sauter le launcher

Certains jeux ouvrent le launcher de leur éditeur avant de démarrer (The Witcher 3 et Cyberpunk → REDlauncher).
Gamer Room peut lancer **directement** le vrai jeu :

- jeu ajouté par son launcher, dont on connaît le vrai `.exe` ;
- jeu Steam : Steam note dans son cache le programme qu'il lance. Si c'est un launcher, on cherche le vrai jeu dans
  son dossier ([steamLauncherSkip.ts](../../src/main/steamLauncherSkip.ts)). **Seulement si Steam est déjà ouvert**
  (sinon : pas de temps de jeu, pas de succès, et beaucoup de jeux Steam refusent de démarrer).

**On ne devine le vrai jeu que si on en est sûr** (`findSureMainExe`, [mainExe.ts](../../src/main/pcGames/mainExe.ts)) :
un seul `.exe` possible, aucun autre du même nom dans le dossier. Sinon, premier lancement **par le launcher** (montré
dans le [panneau](./panneau-des-fenetres.md)), et Gamer Room **apprend** le vrai jeu en voyant sa fenêtre : les fois
suivantes, il le lance directement.

::: tip Pourquoi ne pas deviner ?
Divinity: Original Sin 2 range dans son dossier l'installateur de .NET (`DotNetCore\…runtime….exe`) **et** deux
éditions du jeu (`Classic\EoCApp.exe`, `DefEd\bin\EoCApp.exe`). La devinette lançait l'installateur de .NET à la place
du jeu. Passer une fois par le launcher ne peut pas se tromper. Voir [la décision](../decisions/0010-apprendre-le-vrai-jeu-plutot-que-deviner.md).
:::

Si le jeu refuse de démarrer sans son launcher, Gamer Room repasse par le launcher et s'en souvient. Le joueur peut
aussi forcer son choix dans « Modifier ».

Un launcher est reconnu à son nom (liste de [knownLaunchers.ts](../../src/main/knownLaunchers.ts), ou « launch » dans
le nom du `.exe`), ou au **titre de sa fenêtre** (« LariLauncher », dessinée par `SupportTool.exe` chez Larian).

### Les launchers qui ne lancent pas le jeu tout seuls

- **Battle.net** ([battleNetLaunch.ts](../../src/main/pcGames/battleNetLaunch.ts)) : la commande de lancement ne
  marche que si Battle.net est déjà ouvert et connecté. Sinon, Gamer Room l'ouvre d'abord, attend sa fenêtre et
  6 s de connexion, envoie la commande, et la renvoie une fois si le jeu n'a pas démarré après 20 s.
- **Riot** ([riotLaunch.ts](../../src/main/pcGames/riotLaunch.ts)) : Riot a désactivé le lancement automatique.
  Gamer Room demande au Riot Client de lancer le jeu par sa « porte » locale, celle qu'utilise son propre bouton
  « Jouer » (voir [la décision](../decisions/0005-riot-par-le-lockfile.md)).

### Fermer le jeu

- **Normalement** : le joueur quitte le jeu ; Gamer Room voit qu'il ne tourne plus et revient au hub.
- **Depuis le menu en jeu** : voir [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md).
- **De force** : le raccourci `Ctrl+Alt+F4` (voir [Paramètres](./parametres.md)).

## Pièges et choses à savoir

::: warning Anti-triche
BattlEye (`<jeu>_BE.exe`), EasyAntiCheat (`EACLauncher.exe`, `start_protected_game.exe`)… démarrent la protection
puis le vrai jeu. Ils ne sont **jamais** pris pour le jeu (pas de plein écran, jamais retenus comme vrai `.exe`), leur
fenêtre reste derrière l'écran de chargement, et on ne les saute **jamais** : sans eux, le jeu en ligne est refusé.
Exemple : ARK prenait la fenêtre « BattlEye Launcher » pour le jeu.
:::

::: warning Installateurs
Beaucoup de jeux rangent des installateurs dans leur dossier (.NET, Visual C++, DirectX…). Ils ne sont **jamais** le
jeu (`isInstallerExe`, [knownLaunchers.ts](../../src/main/knownLaunchers.ts)) : ni devinés, ni appris comme vrai
`.exe`, ni pris pour sa fenêtre. Un installateur retenu par erreur par une ancienne version est oublié tout seul.
:::

- **Le salon de League of Legends** est un launcher, pas le jeu : pas de plein écran forcé dessus.
- **Certains launchers lisent la manette eux-mêmes** (ex. le launcher Larian) : Windows donne la manette à tous les
  programmes en même temps, Gamer Room ne peut pas l'empêcher. A y agit aussi (chez Larian : ouvre le site du jeu).
  Ça n'arrive qu'au premier lancement, ensuite le launcher est sauté.
- **Annuler** un lancement ferme aussi les fenêtres ouvertes pendant ce lancement (le launcher d'un éditeur, lancé
  par Steam : pas un « enfant » de Gamer Room). Jamais Steam, Epic… ni ce qui tournait avant.
- Les fenêtres de **Steam** appartiennent à `steamwebhelper.exe`, celles d'**Epic** à `EpicWebHelper.exe` : c'est
  pour ça qu'ils sont dans la liste des launchers connus ([knownLaunchers.ts](../../src/main/knownLaunchers.ts)).
- Pendant le lancement, un launcher qui passe devant est remis derrière **une fois par fenêtre** : si le joueur va
  lui-même dessus, on le laisse faire.
- L'option Windows **« Exécuter en tant qu'administrateur »** est retirée juste avant un lancement direct : sinon
  Windows refuse.

## Pour aller plus loin

- [Quand le lancement attend le joueur](./lancement-bloque.md) : connexion, mise à jour, question.
- [Plein écran sans bordure](./plein-ecran-sans-bordure.md) · [Le rideau](./rideau.md)
