# Le premier démarrage : ce que Gamer Room montre juste après l'installation

**Mots-clés :** premier démarrage, première ouverture, accueil, bienvenue, installation, nouveau joueur, onboarding,
étapes, compte, Plus tard, ton PC, matériel, écran, carte graphique, processeur, mémoire, manette, son, magasins,
launchers, se connecter à Steam, jeux trouvés, cocher les jeux, style, couleurs, fond animé, amis, code à 6 chiffres,
c'est prêt, revoir l'accueil, firstRunDone, firstRunStep, profil neuf, premier-demarrage.cmd

**Fichiers :**
[FirstRun.tsx](../../src/renderer/src/firstRun/FirstRun.tsx) ·
[steps.ts](../../src/renderer/src/firstRun/steps.ts) ·
[WelcomeScreen.tsx](../../src/renderer/src/firstRun/WelcomeScreen.tsx) ·
[AccountStep.tsx](../../src/renderer/src/firstRun/AccountStep.tsx) ·
[ProfileCard.tsx](../../src/renderer/src/firstRun/ProfileCard.tsx) ·
[PcStep.tsx](../../src/renderer/src/firstRun/PcStep.tsx) ·
[StoresStep.tsx](../../src/renderer/src/firstRun/StoresStep.tsx) ·
[foundGames.ts](../../src/renderer/src/firstRun/foundGames.ts) ·
[GamesStep.tsx](../../src/renderer/src/firstRun/GamesStep.tsx) ·
[StyleStep.tsx](../../src/renderer/src/firstRun/StyleStep.tsx) ·
[ColorChoice.tsx](../../src/renderer/src/components/ColorChoice.tsx) ·
[demoColors.ts](../../src/renderer/src/lava/demoColors.ts) ·
[FriendsStep.tsx](../../src/renderer/src/firstRun/FriendsStep.tsx) ·
[ReadyScreen.tsx](../../src/renderer/src/firstRun/ReadyScreen.tsx) ·
[firstRun.css](../../src/renderer/src/firstRun/firstRun.css) ·
[pcHardware.ts](../../src/main/pcHardware.ts) ·
[launchersOnPc.ts](../../src/main/pcGames/launchersOnPc.ts) ·
[epicSources.ts](../../src/main/pcGames/epicSources.ts) ·
[battleNetGames.ts](../../src/main/pcGames/battleNetGames.ts) ·
[settings.ts](../../src/main/settings.ts) ·
[groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) (« Revoir l'accueil ») ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[premier-demarrage.cmd](../../scripts/premier-demarrage.cmd)

## En une phrase

À la toute première ouverture, Gamer Room montre quelques écrans posés sur son fond animé : le compte, ce qu'il a vu
du PC, les magasins, les jeux à ajouter, les couleurs, les amis, puis « C'est prêt » et le hub.

## Ce que voit le joueur

Une barre en haut montre les 6 étapes (« Étape N sur 6 », ✓ pour celles qui sont faites). À la manette, les
légendes en bas disent quoi appuyer : Choisir, Valider, Retour (B ou Échap recule d'un écran).

| Écran | Ce qu'on y fait |
| --- | --- |
| **Accueil** | « Gamer Room », une phrase, et « Clique pour commencer » (à la manette : l'icône du bouton). Presque tout l'écran est un bouton : A, Entrée ou un clic ; dessous, un globe et « Language » pour changer de [langue](./langues.md) (Gamer Room a pris celle de Windows) |
| **Compte** | Créer son [compte Gamer Room](./compte-gamer-room.md), retrouver le sien, ou « Plus tard ». La carte du profil se remplit à droite |
| **Ton PC** | L'écran (nom, taille, Hz), la carte graphique (et le mouvement du fond : normal, lent, fixe), le processeur et la mémoire, la manette (et « le bouton Xbox / PS / Home ouvre Gamer Room »), la sortie du son |
| **Magasins** | Les launchers trouvés (Steam, Epic, Battle.net, Riot), avec combien de jeux on y a vus. Un clic ouvre le launcher dans le [panneau](./panneau-des-fenetres.md) pour s'y connecter. En dessous : Spotify et Apple Music |
| **Jeux** | Tous les jeux trouvés, en jaquettes à cocher (ceux dont on est sûr sont cochés), un filtre par magasin, et les jeux pas installés si on veut. « Ajouter les N jeux » les met dans Gamer Room |
| **Style** | La couleur des boutons, celle du fond animé, et le dessin du fond (lampe à lave, ondes…). Tout change en direct derrière l'écran |
| **Amis** | Son code à 6 chiffres à donner, et le champ pour écrire celui d'un ami (les mêmes codes que [Partie vocale](./amis-et-partie-vocale.md)) |
| **C'est prêt** | Le résumé (jeux, compte, style, amis), le temps de jeu compté hors de Gamer Room, puis « Entrer dans Gamer Room » |

Pour le revoir : **Paramètres → Appli → « Revoir l'accueil »**.

## Comment ça marche

### Quand il s'ouvre ([settings.ts](../../src/main/settings.ts), [App.tsx](../../src/renderer/src/App.tsx))

- Le réglage `firstRunDone` dit s'il a été vu. Il vaut `false` sur un PC tout neuf.
- **Un joueur qui avait déjà Gamer Room ne le voit pas** : si `settings.json` existe déjà sans ce réglage, il compte
  comme vu (sinon chaque mise à jour le montrerait à tout le monde).
- Il n'existe que dans la **DA principale** (`homeStyle === 'classic'`) : les DA de test n'ont pas d'écran prévu pour
  lui. Voir la [fiche 0051](../decisions/0051-premier-demarrage.md).
- `firstRunStep` note l'écran où l'on en est. Se connecter à un compte qui a une autre identité d'amis fait
  **redémarrer** Gamer Room : au retour, le premier démarrage reprend à l'écran suivant.

### Par-dessus le hub ([FirstRun.tsx](../../src/renderer/src/firstRun/FirstRun.tsx))

- Il est posé **dans le hub**, qui est caché derrière lui : seul le vrai fond animé reste visible (classe
  `first-run-open` sur `.app`). C'est pour ça que l'étape Style change le fond en direct.
- Le clavier virtuel, le panneau des fenêtres et les messages restent visibles par-dessus lui (même classe).
- La manette et le clavier passent par `onAction` d'App.tsx : tant qu'il est ouvert, tout va à lui. B recule ; une
  étape peut d'abord reculer d'un cran chez elle (`backRef`, ex. l'étape Compte).
- Chaque écran donne le focus à son élément marqué `data-autofocus` (sinon au premier bouton). Il réessaie à chaque
  image pendant une seconde : l'étape Compte, par exemple, attend la réponse du main avant d'afficher ses boutons.

### L'étape Style ([StyleStep.tsx](../../src/renderer/src/firstRun/StyleStep.tsx))

- Les couleurs ([ColorChoice.tsx](../../src/renderer/src/components/ColorChoice.tsx)) sont **les mêmes choix que dans
  Paramètres → Allure** (voir [Apparence](./apparence.md#les-couleurs)) : ce qu'on apprend ici sert là-bas. Le choix du départ
  est « Normal » et « Couleurs du jeu ».
- **« Couleurs du jeu » se voit sans jeu choisi** : le hub est caché, il n'y a donc pas de jeu dont prendre les couleurs. Le
  vrai fond prend alors celles de la jaquette qui passe dans la pastille
  ([demoColors.ts](../../src/renderer/src/lava/demoColors.ts)). Avec un fond fixe, il ne bouge pas.
- Tout tient dans l'écran sans défiler en 1920 × 1080 : d'où une seule phrase en haut, et pas de description sous chaque
  dessin de fond.

### Ce qu'il lit du PC

- **Le matériel** ([pcHardware.ts](../../src/main/pcHardware.ts)) : la carte graphique vue par Chromium
  (`app.getGPUInfo`, sans les doublons ni la carte « de base » de Microsoft), l'écran où est le hub (pixels réels et
  Hz), le processeur, la mémoire (arrondie au Go du dessus : 31,8 Go → 32 Go), et si le PC est sur batterie.
- **Les launchers** ([launchersOnPc.ts](../../src/main/pcGames/launchersOnPc.ts)) : trouvés comme partout ailleurs, en
  lisant le registre et les fichiers de chaque launcher (jamais un chemin en dur), et ouverts dans le panneau.
- **Les jeux** ([foundGames.ts](../../src/renderer/src/firstRun/foundGames.ts)) : les mêmes recherches que
  « Ajouter un jeu » ([Détection des jeux du PC](./detection-des-jeux-du-pc.md)), faites une seule fois pour les
  deux étapes, et refaites quand on ouvre un magasin (on vient peut-être de s'y connecter).

### Le tester comme un nouveau joueur

Dans l'onglet Terminal, Gamer Room fermé :

```powershell
.\scripts\premier-demarrage.cmd
```

Cette commande lance Gamer Room avec un **profil tout neuf** (`.robot\profil-neuf`, pas dans Git) : pas de jeux, pas
d'amis, pas de compte. Les vraies données ne sont pas touchées. Chaque lancement repart de zéro ; avec `reprendre`,
il garde le profil d'essai (utile après le redémarrage qui suit une connexion). Le compte passe par le VRAI serveur :
« Plus tard » ou une adresse d'essai (Gmail : `nom+essai@gmail.com` arrive dans la même boîte).

## Pièges et choses à savoir

- **Pas de verre flouté** (`backdrop-filter`) dans ces écrans : ils arrivent en fondu, et un verre ne floute plus
  pendant un fondu ([Apparence](./apparence.md)). Couleurs : seulement celles choisies par le joueur (`var(--accent)`…).
- **La page Magasins n'affiche rien tant que les launchers ne sont pas trouvés** : sinon le focus allait sur Spotify,
  puis les cartes des launchers arrivaient au-dessus.
- **Le titre de l'étape Jeux compte les jeux MONTRÉS** (et l'interrupteur, ceux qui ne sont pas installés) : au premier
  essai, il disait « 191 jeux » pour 35 à l'écran.
- **Un écran = un pas** : l'étape Compte garde l'adresse et le pseudo en mémoire, jamais le mot de passe.
- Ajouter une étape : son identifiant dans [steps.ts](../../src/renderer/src/firstRun/steps.ts), puis son écran dans
  [FirstRun.tsx](../../src/renderer/src/firstRun/FirstRun.tsx).

## Pour aller plus loin

- La maquette d'où il vient : `maquettes/premier-demarrage` (sur le PC d'Isaac, pas dans Git).
- [Le compte Gamer Room](./compte-gamer-room.md) · [Paramètres](./parametres.md) ·
  [Fiche 0051 : le premier démarrage](../decisions/0051-premier-demarrage.md)
- À faire : une photo de profil à choisir dans l'étape Compte.
