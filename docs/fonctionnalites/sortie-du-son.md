# Son : volume et sortie (casque, enceintes…)

**Mots-clés :** son, volume, niveau sonore, couper le son, muet, mute, jauge, curseur, audio, périphérique audio, sortie audio, casque, enceintes, haut-parleurs, écran HDMI,
changer de sortie, périphérique par défaut, COM, IPolicyConfig, IAudioEndpointVolume, MMDevice,
sons de l'interface, bip, clic, tic, valider, retour, refus, lancement, notification, Web Audio

**Fichiers :**
[audioDevices.ts](../../src/main/audioDevices.ts) ·
[AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) ·
[soundIcons.tsx](../../src/renderer/src/components/soundIcons.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[useSound.ts](../../src/renderer/src/gamemenu/data/useSound.ts) (dans le menu en jeu) ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx) (le menu en jeu des DA de test) ·
[uiSounds.ts](../../src/renderer/src/uiSounds.ts) ·
[sound.ts](../../src/renderer/src/sound.ts) ·
[introSound.ts](../../src/renderer/src/intro/introSound.ts)

## En une phrase

On règle le **volume** de Windows et on choisit par où **sort** le son (casque, enceintes, écran…) sans quitter
Gamer Room : depuis le **hub** (case « Son » du [bandeau du haut](./etages-du-hub.md) : stick vers le haut) ou **en jeu** (appui long sur le bouton
Xbox / PS → « Volume » et « Sortie du son »). L'appui long marche aussi **hors jeu**, depuis le hub : le même
menu s'ouvre, sans ce qui parle d'un jeu (voir [Bouton Xbox / PS](./bouton-xbox-ps-et-menu-en-jeu.md)). À sa fermeture, le
hub reprend la main (sinon la manette ne répondait plus).

## Ce que voit le joueur

Sous le volume général, un curseur **Musique** (♫) règle la musique seule (Spotify, radio, YouTube Music…) : voir
[Musique et vocal](./musique-et-vocal.md).

- **Dans le hub** : la case haut-parleur « Son » du bandeau du haut (stick vers le haut depuis le carrousel, entre
  « Amis » et « Paramètres »). Son tiroir se déroule tout seul : la ligne **Volume** (avec le niveau), puis les
  sorties du son, une coche sur celle par où le son sort ; A sur une sortie la choisit tout de suite. A sur
  « Volume » ouvre la petite fenêtre de verre **« Son »** :
  - en haut, la **jauge du volume** (la fenêtre s'ouvre dessus) : gauche / droite à la manette ou aux flèches
    (5 % par cran, on peut maintenir), **A** coupe ou remet le son ; à la souris, on la fait glisser, et le bouton
    haut-parleur à droite coupe / remet le son ;
  - dessous, la liste des sorties branchées ; la coche ✓ montre celle utilisée en ce moment.
  Un clic (ou A à la manette) choisit une sortie et ferme la fenêtre ; un message confirme « Le son sort maintenant
  par : … ».
- **Dans le [menu sous le carrousel](./etages-du-hub.md)**, la ligne « Ce PC » montre aussi les sorties du son (5 au plus), avec
  les barres du volume sur celle par où le son sort : A en choisit une autre, ou ouvre le réglage du volume.
- **En jeu** : le [menu en jeu](./menu-en-jeu.md) a **« Volume »** (gauche / droite règlent le son sans rien ouvrir, X le
  coupe ou le remet ; ouvert, il règle aussi la musique à part) et **« Sortie du son »**, avec le nom de la sortie
  actuelle (X passe à la suivante ; ouvert, on choisit dans la liste). Dans les DA de test, c'est A qui coupe le son.

Les noms sont ceux de Windows (Paramètres → Son), par exemple « Casque (Razer Nari Ultimate - Game) ».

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
Le hub et la fenêtre du menu en jeu utilisent les mêmes fonctions.

## Les sons de l'interface (le « retour » des menus)

Un hub de console, ça s'**entend** : de petits sons répondent à ce qu'on fait. Aucun fichier audio : chaque son est
**fabriqué à la volée** avec la Web Audio API (notes courtes, souffle filtré, cloches), comme le clic du défilement.

| Son | Quand | Fichier |
| --- | --- | --- |
| **Clic** | à chaque jaquette qu'on dépasse en faisant défiler | [sound.ts](../../src/renderer/src/sound.ts) (`playTick`) |
| **Valider** (deux notes qui montent) | une fenêtre ou la fiche d'un jeu s'ouvre | [uiSounds.ts](../../src/renderer/src/uiSounds.ts) |
| **Retour** (une note qui descend) | l'un d'eux se ferme | `uiSounds.ts` |
| **Étage** (« fwip ») | on change de ligne dans le [menu sous le carrousel](./etages-du-hub.md) : il descend quand on descend, monte quand on remonte | `uiSounds.ts` (`playFloor`) |
| **Refus** (« bonk » grave) | un jeu refuse de se lancer (message d'erreur) | `uiSounds.ts` |
| **Lancement** (3 cloches qui montent) | on lance un jeu | `uiSounds.ts` |
| **Retour au hub** (3 cloches qui descendent) | le rideau se lève après une partie | `uiSounds.ts` |
| **Notification** (une cloche) | prévue pour les messages d'amis et les appels ; pas encore branchée | `uiSounds.ts` |
| **Sons du Carnet** (une note par demi-étoile, « pop » du J'aime…) | les gestes du [carnet](./carnet.md) | [carnetSounds.ts](../../src/renderer/src/carnet/carnetSounds.ts) (lit le volume par `uiSoundVolume`) |

- Les deux réglages (case + volume de 1 à 10) sont dans **Paramètres → Général → Son**, sous ceux du clic. Le volume
  est donné **une seule fois** à `setUiSoundVolume` (au démarrage et à l'enregistrement) : les endroits qui jouent un
  son n'ont pas à le connaître. Case décochée = volume 0 = muet.
- Ces sons jouent seulement **dans le hub**. Pendant une partie, il est caché : le son du jeu n'est jamais gêné.
  Ils passent par la sortie du son de Windows, comme tout le reste.
- Si une fenêtre s'ouvre pendant qu'une autre se ferme (la fiche d'un jeu qui ouvre Modifier), un seul son est
  joué (« valider »), sinon on entendrait un double bruit.
- Les briques (`bell`, `snap`, `masterGain`) viennent de [introSound.ts](../../src/renderer/src/intro/introSound.ts) (le son de
  l'écran de démarrage) : un seul endroit pour les « cloches », partagé.

## Pièges et choses à savoir

- **A sur la jauge du hub** : pour la manette, A « clique » sur l'élément choisi ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)).
  Sur la jauge, ce faux clic coupe / remet le son. Un vrai clic de souris (`event.detail > 0`) sert seulement à
  la faire glisser, sinon chaque glissement couperait le son.
- Le volume est relu à chaque ouverture (il a pu changer avec les touches du clavier ou un autre programme).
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

- [Bouton Xbox / PS et menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md) · [Navigation](./navigation.md)
