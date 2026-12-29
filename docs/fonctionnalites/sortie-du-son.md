# Son : volume et sortie (casque, enceintes…)

**Mots-clés :** son, page Son, volume, niveau sonore, Tout le PC, La musique, Les bandes-annonces, couper le son, remettre le
son, muet, mute, jauge, curseur, audio, périphérique audio, sortie audio, Le son sort par, casque, enceintes, haut-parleurs,
écran HDMI, changer de sortie, périphérique par défaut, COM, IPolicyConfig, IAudioEndpointVolume, MMDevice, sons de
l'interface, petits bruits, bip, clic, tic, valider, retour, refus, lancement, notification, Web Audio

**Fichiers :**
[audioDevices.ts](../../src/main/audioDevices.ts) (parler au son de Windows) ·
**les écrans** : [SoundPage.tsx](../../src/renderer/src/fullpage/SoundPage.tsx) (la page « Son » du hub) ·
[Sound.tsx](../../src/renderer/src/panels/Sound.tsx) (la même, dans le menu sur le côté) ·
[Noises.tsx](../../src/renderer/src/panels/Noises.tsx) (les petits bruits, dans les deux) ·
[useSound.ts](../../src/renderer/src/gamemenu/data/useSound.ts) (le volume, la musique et les sorties, pour les deux) ·
**les DA de test** : [AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) (leur fenêtre « Son ») ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (leur menu en jeu) ·
[soundIcons.tsx](../../src/renderer/src/components/soundIcons.tsx) ·
**les sons de l'interface** : [uiSounds.ts](../../src/renderer/src/uiSounds.ts) ·
[sound.ts](../../src/renderer/src/sound.ts) ·
[introSound.ts](../../src/renderer/src/intro/introSound.ts)

## En une phrase

On règle le **volume** de Windows et on choisit par où **sort** le son (casque, enceintes, écran…) sans quitter Gamer Room : dans
la page **« Son »** du hub (un des mots du [bandeau du haut](./etages-du-hub.md)), ou **à la volée** dans le
[menu sur le côté](./menu-en-jeu.md) (☰, `M`, ou un appui long sur le bouton Xbox / PS), même en pleine partie.

## Ce que voit le joueur

### La page « Son »

Tout ce qui s'entend est au même endroit, déjà déplié : on tire, ou on clique.

- **« Tout le PC »** : une grande ligne à tirer, avec son chiffre. C'est le volume de Windows. À côté, « Couper le son », qui
  devient « Remettre le son ».
- **« La musique »** : son volume, à part de celui du PC (voir [Musique et vocal](./musique-et-vocal.md)), et **« Les
  bandes-annonces »** : celui des vidéos des jeux.
- **« Le son sort par »** : une tuile par sortie branchée. Une coche montre celle qui sert ; un clic (ou A) en choisit une autre,
  tout de suite.
- **« Les petits bruits de Gamer Room »** : allumés ou non, et leur volume (voir [plus bas](#les-sons-de-l-interface)).

Pour tirer une ligne : gauche / droite à la manette ou aux flèches (on peut maintenir), ou la souris. Elle avance de 5 % en 5 %
(de 1 à 10 pour les petits bruits). **X** (ou la touche `C`) coupe le son, et le remet, d'où qu'on soit dans la page.

Les noms des sorties sont ceux de Windows, coupés en deux : « Casque », et dessous « Razer Nari Ultimate - Game ». Le petit
dessin (casque, télé, enceinte) est deviné d'après ce nom : Windows ne dit pas ce que c'est.

### À la volée, dans le menu sur le côté

| | **Le volet** (toujours lui dans le hub) | **Un seul trait** |
| --- | --- | --- |
| Régler le volume, sans rien ouvrir | gauche / droite, ou la molette, sur « Son » | gauche / droite sur « Son » : le trait **est** le volume |
| Couper le son, le remettre | X sur « Son » | X sur « Son » |
| Changer de sortie | ouvrir « Son », puis « Le son sort par » | « Sortie du son » : X passe à la suivante, ou on choisit parmi les dessins |

Dans « Le volet », « Son » s'ouvre sur les mêmes choses que la page du hub, en plus étroit. Dans les DA de test, le menu en jeu a
« Volume » (gauche / droite ; **A** coupe ou remet le son) et « Sortie du son ».

### Ailleurs dans le hub

La ligne **« Ce PC »** du [menu sous le hub](./etages-du-hub.md) (à ajouter par « Personnaliser ») donne aussi le volume, et par
où le son sort ; A dessus ouvre la page « Son ».

### Dans les DA de test : la fenêtre « Son »

Leurs tuiles « Sortie du son » ouvrent une petite fenêtre de verre :

- en haut, la **jauge du volume** (la fenêtre s'ouvre dessus) : gauche / droite à la manette ou aux flèches, **A** coupe ou
  remet le son ; à la souris, on la fait glisser, et le bouton haut-parleur, à droite, coupe ou remet le son ;
- puis le curseur « Musique », et la liste des sorties branchées ; la coche ✓ montre celle qui sert.

Un clic (ou A) choisit une sortie et ferme la fenêtre ; un message confirme : « Le son sort maintenant par : … ».

## Comment ça marche

### Parler au son de Windows ([audioDevices.ts](../../src/main/audioDevices.ts))

Windows range ses sorties du son dans des objets **[COM](../glossaire.md#com)** : chacun a une liste numérotée de
fonctions (sa « vtable »). Avec [koffi](../glossaire.md#koffi-ffi), on lit cette liste et on appelle la fonction voulue
par son numéro (`callMethod`).

- **Volume** : l'objet officiel `AudioEndpointVolume` de la sortie actuelle (le même que le curseur de Windows),
  de 0 à 100 %, et la coupure du son. Monter le son le remet (comme les touches du clavier).
- **Lister** : l'objet officiel `MMDeviceEnumerator` donne les sorties **actives** (branchées et activées), leur nom
  lisible et celle par défaut.
- **Changer** : l'objet `PolicyConfig`. Il n'est **pas documenté** par Microsoft, mais c'est celui qu'utilisent tous
  les outils du genre (et le panneau Son de Windows) depuis Windows 7 : Windows le garde d'une version à l'autre.

Ces appels prennent quelques millisecondes : on les fait directement dans le processus principal.

### Le chemin d'un clic

Interface (`window.api.audioOutputs()`, `setAudioOutput(id)`, `audioVolume()`, `setAudioVolume(niveau)`,
`setAudioMuted(oui/non)`) → [preload](../../src/preload/index.ts) → canaux `audio:…` ([ipc.ts](../../src/main/ipc.ts)) → [audioDevices.ts](../../src/main/audioDevices.ts).

Dans la DA principale, la page du hub et le menu sur le côté passent tous les deux par `useSound`
([useSound.ts](../../src/renderer/src/gamemenu/data/useSound.ts)). Il garde les dernières valeurs connues : l'écran s'affiche
tout de suite avec les bons chiffres. Et il n'attend pas Windows : la jauge bouge d'abord, le son suit.

## Les sons de l'interface

Un hub de console, ça s'**entend** : de petits sons répondent à ce qu'on fait. Aucun fichier audio : chaque son est
**fabriqué à la volée** avec la Web Audio API (notes courtes, souffle filtré, cloches), comme le clic du défilement.

| Son | Quand | Fichier |
| --- | --- | --- |
| **Clic** | à chaque jaquette qu'on dépasse en faisant défiler, et quand le choix bouge dans le bandeau ou la ligne « Ce jeu » | [sound.ts](../../src/renderer/src/sound.ts) (`playTick`) |
| **Valider** (deux notes qui montent) | une [page](./pages-en-plein-ecran.md), une fenêtre ou la fiche d'un jeu s'ouvre | [uiSounds.ts](../../src/renderer/src/uiSounds.ts) |
| **Retour** (une note qui descend) | l'une d'elles se ferme | `uiSounds.ts` |
| **Étage** (« fwip ») | on change de ligne dans le [menu sous le hub](./etages-du-hub.md) : il descend quand on descend, monte quand on remonte. Aussi en allant au bandeau, à l'[avant-lancement](./avant-lancement.md), au Carnet ou au Magasin | `uiSounds.ts` (`playFloor`) |
| **Refus** (« bonk » grave) | un jeu refuse de se lancer (message d'erreur) ; plus de page de ce côté | `uiSounds.ts` |
| **Lancement** (3 cloches qui montent) | on lance un jeu | `uiSounds.ts` |
| **Retour au hub** (3 cloches qui descendent) | le rideau se lève après une partie | `uiSounds.ts` |
| **Notification** (une cloche) | prévue pour les messages d'amis ; pas encore branchée. Un appel a déjà sa sonnerie, à part ([chime.ts](../../src/renderer/src/party/chime.ts)) | `uiSounds.ts` |
| **Sons du Carnet** (une note par demi-étoile, « pop » du J'aime…) | les gestes du [carnet](./carnet.md) | [carnetSounds.ts](../../src/renderer/src/carnet/carnetSounds.ts) (lit le volume par `uiSoundVolume`) |

- **Les réglages** sont dans la page « Son », et dans **Paramètres → Son** (ce sont les mêmes lignes) : **« Quand je me
  déplace dans les menus »** pour tous ces sons, **« Quand les jeux défilent »** pour le clic, chacun avec son volume, de 1
  à 10. On l'entend dès qu'on le change. Dans les DA de test : Paramètres → Général → « Son ».
- Le volume est donné **une seule fois** à `setUiSoundVolume` (au démarrage, puis à chaque changement) : les endroits qui
  jouent un son n'ont pas à le connaître. Éteint = volume 0 = muet.
- Ces sons jouent seulement **dans le hub**. Pendant une partie, il est caché : le son du jeu n'est jamais gêné.
  Ils passent par la sortie du son de Windows, comme tout le reste.
- Si une page ou une fenêtre s'ouvre pendant qu'une autre se ferme (la fiche d'un jeu qui ouvre ses réglages), un seul
  son est joué (« valider »), sinon on entendrait un double bruit.
- Les DA de test « Cinéma » et « Pop » ont [leurs propres sons](./da-cinema-et-pop.md) sur l'accueil.
- Les briques (`bell`, `snap`, `masterGain`) viennent de [introSound.ts](../../src/renderer/src/intro/introSound.ts) (le son de
  l'écran de démarrage) : un seul endroit pour les « cloches », partagé.

## Pièges et choses à savoir

- **A sur la jauge de la fenêtre « Son »** (DA de test) : pour la manette, A « clique » sur l'élément choisi
  ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)). Sur la jauge, ce faux clic coupe / remet le son. Un vrai clic de
  souris (`event.detail > 0`) sert seulement à la faire glisser, sinon chaque glissement couperait le son.
- Le volume est relu à chaque ouverture (il a pu changer avec les touches du clavier ou un autre programme), et après un
  changement de sortie : **chaque sortie a son volume à elle** dans Windows, celui du casque n'est pas celui de la télé.
- **Seulement la sortie « principale »** (rôles *Console* et *Multimédia* de Windows), comme les Paramètres de
  Windows. La sortie **« communications »** (utilisée par Discord, Teams…) n'est pas touchée : un joueur qui a un
  casque « Chat » pour Discord et un « Game » pour le jeu garde son réglage.
- **Les jeux déjà lancés** suivent en général le changement tout seuls (Windows les prévient). Quelques vieux jeux
  restent sur l'ancienne sortie jusqu'à leur redémarrage : Gamer Room n'y peut rien.
- **Steam Streaming Speakers** et autres sorties « virtuelles » apparaissent dans la liste : ce sont de vraies
  sorties pour Windows.
- Le fichier n'est pas dans [windowManager.ts](../../src/main/windowManager.ts) : celui-là, c'est les processus et
  les fenêtres. Le son est une autre responsabilité (un fichier = une responsabilité).

## Pour aller plus loin

- [Les pages en plein écran](./pages-en-plein-ecran.md) · [Le menu en jeu, et le volet du hub](./menu-en-jeu.md) ·
  [Musique et vocal](./musique-et-vocal.md) · [Navigation](./navigation.md)
- Pourquoi une page, et plus une case qui se déroule en haut du hub :
  [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
