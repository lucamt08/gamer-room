# Son : volume et sortie (casque, enceintes…)

**Mots-clés :** son, volume, niveau sonore, couper le son, muet, mute, jauge, curseur, audio, périphérique audio, sortie audio, casque, enceintes, haut-parleurs, écran HDMI,
changer de sortie, périphérique par défaut, COM, IPolicyConfig, IAudioEndpointVolume, MMDevice

**Fichiers :**
[audioDevices.ts](../../src/main/audioDevices.ts) ·
[AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) ·
[soundIcons.tsx](../../src/renderer/src/components/soundIcons.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[GameOverlay.tsx](../../src/renderer/src/components/GameOverlay.tsx)

## En une phrase

On règle le **volume** de Windows et on choisit par où **sort** le son (casque, enceintes, écran…) sans quitter
Gamer Room : depuis le **hub** (ligne « Son » du menu rapide, bouton « ☰ Menu » de la barre du haut) ou **en jeu** (appui long sur le bouton
Xbox / PS → « Volume » et « Sortie du son »). L'appui long marche aussi **hors jeu**, depuis le hub : le même
menu s'ouvre avec seulement le son (voir [Bouton Xbox / PS](./bouton-xbox-ps-et-menu-en-jeu.md)). À sa fermeture, le
hub reprend la main (sinon la manette ne répondait plus).

## Ce que voit le joueur

Sous le volume général, un curseur **Musique** (♫) règle la musique seule (Spotify, radio, YouTube Music…) : voir
[Musique et vocal](./musique-et-vocal.md).

- **Dans le hub** : la ligne haut-parleur « Son » du menu rapide, entre « Gérer » et « Paramètres ». Elle ouvre la
  petite fenêtre de verre **« Son »** :
  - en haut, la **jauge du volume** (la fenêtre s'ouvre dessus) : gauche / droite à la manette ou aux flèches
    (5 % par cran, on peut maintenir), **A** coupe ou remet le son ; à la souris, on la fait glisser, et le bouton
    haut-parleur à droite coupe / remet le son ;
  - dessous, la liste des sorties branchées ; la coche ✓ montre celle utilisée en ce moment.
  Un clic (ou A à la manette) choisit une sortie et ferme la fenêtre ; un message confirme « Le son sort maintenant
  par : … ».
- **En jeu** : le [menu en jeu](./bouton-xbox-ps-et-menu-en-jeu.md) a une ligne **« Volume »** avec sa jauge :
  quand elle est choisie, gauche / droite règlent le son et A le coupe ou le remet. Puis un choix **« Sortie du son »**, avec le nom
  de la sortie actuelle en petit dessous. A ouvre la liste à la place du menu : haut / bas pour choisir, A pour
  valider, B pour revenir au menu.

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
