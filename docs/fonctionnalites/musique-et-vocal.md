# Musique et vocal : radios, YouTube Music, Spotify, Deezer, Apple Music, Discord

**Mots-clés :** musique, radio, Radio Browser, YouTube Music, Spotify, Deezer, Apple Music, iTunes, TIDAL,
Amazon Music, Discord, vocal, appel, lecture, pause, morceau suivant, touches multimédia, ce qui joue,
volume de la musique, baisse automatique, ducking, mélangeur de volume, Microsoft Store, installer, menu Démarrer, Get-StartApps, AppsFolder, Widevine, DRM

**Fichiers :**
[mediaApps.ts](../../src/main/mediaApps.ts) ·
[nowPlaying.ts](../../src/main/nowPlaying.ts) ·
[radio.ts](../../src/main/radio.ts) ·
[ytMusic.ts](../../src/main/ytMusic.ts) ·
[musicVolume.ts](../../src/main/musicVolume.ts) ·
[audioDevices.ts](../../src/main/audioDevices.ts) ·
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[MediaPanel.tsx](../../src/renderer/src/components/MediaPanel.tsx) ·
[RadioBrowser.tsx](../../src/renderer/src/components/RadioBrowser.tsx) ·
[YtMusicView.tsx](../../src/renderer/src/components/YtMusicView.tsx) ·
[MusicVolumeSlider.tsx](../../src/renderer/src/components/MusicVolumeSlider.tsx) ·
[AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) ·
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[floorList.ts](../../src/renderer/src/floors/floorList.ts)

## En une phrase

La tuile **Musique** des [étages du hub](./etages-du-hub.md) (Raccourcis : bouton « ☰ Menu » de la barre du haut, ou bouton Menu de la manette ; et tout l'étage « Musique et vocal ») ouvre une fenêtre pour écouter de la
musique **sans quitter Gamer Room** : radios et YouTube Music sans rien installer, ou les applis Spotify, Deezer,
Apple Music et Discord ouvertes dans Gamer Room (et téléchargées depuis le Microsoft Store si elles manquent).

## Ce que voit le joueur

- En haut : le titre et l'artiste de ce qui joue (n'importe quel lecteur), avec **précédent / lecture-pause / suivant**.
- **Sans rien installer** :
  - **Radios** : les plus écoutées en France, des genres (Pop, Rock, Rap, Lo-fi, Jeux vidéo…), une recherche par
    nom, et des favoris (★). La radio continue quand on ferme la fenêtre, et pendant qu'on joue.
  - **YouTube Music** : le site, dans la fenêtre. Fermer la fenêtre ne coupe pas la musique ; on retrouve la page
    telle quelle en revenant. Sans compte Google (voir plus bas).
- **Applis de musique** : Spotify, Deezer, Apple Music, TIDAL, Amazon Music. **Discussion vocale** : Discord.
  - Installée : sa vraie fenêtre s'ouvre dans le **panneau** de Gamer Room, comme un launcher.
  - Pas installée (« ↓ Installer ») : c'est sa page du **Microsoft Store** qui s'ouvre dans le panneau.
  - Fermer le panneau (Échap, B) **ferme aussi la fenêtre** de l'appli : rien ne reste ouvert derrière Gamer Room.
    Les applis qui vivent près de l'horloge (Discord, Spotify selon son réglage) y retournent : l'appel continue.
  - Une boîte de dialogue de l'appli (ex. « Connectez-vous » d'Apple Music) s'affiche au milieu de sa fenêtre,
    par-dessus, sans changer le panneau.
- B dans Radios ou YouTube Music revient à l'accueil de la fenêtre ; encore B la ferme.
- **Curseur Musique** (♫), dans cette fenêtre et dans la fenêtre **Son** : le volume de la musique, à part du
  volume général. La musique **se baisse toute seule, en douceur** : un peu dans le hub (pour entendre les clics
  d'un jeu à l'autre), beaucoup quand la bande-annonce d'un jeu fait du son. En jeu, elle revient à son volume.

## Comment ça marche

1. **Trouver les applis** (`mediaApps.ts`) : la liste des applis du menu Démarrer de Windows (PowerShell
   `Get-StartApps`), qui contient les applis classiques ET celles du Store. Pas de chemin en dur.
2. **Ouvrir une appli** : comme un clic dans le menu Démarrer, `explorer.exe shell:AppsFolder\<AppID>`.
3. **La montrer** (`openAppPanel`, `launcherEmbed.ts`) : le panneau prend ses fenêtres (reconnues à leur .exe).
4. **Installer** : lien `ms-windows-store://search/?query=<nom>`. La fenêtre du Store appartient à
   `ApplicationFrameHost.exe` (le cadre des applis du Store), titre « Microsoft Store ».
5. **Radios** (`radio.ts`) : la liste vient de l'annuaire libre **Radio Browser** (sans compte ni clé). Le son est
   joué par une petite fenêtre **cachée** de Gamer Room (juste un `<audio>`), indépendante du hub.
6. **YouTube Music** (`ytMusic.ts`) : une page web posée dans le hub (comme le lecteur d'articles des
   Nouveautés), qui n'est **jamais détruite** en fermant : seulement retirée du hub, elle continue de jouer.
7. **Une seule musique à la fois** : une radio met YouTube Music en pause ; YouTube Music arrête la radio.
8. **Ce qui joue** (`nowPlaying.ts`) : l'info de Windows (la petite fenêtre au-dessus du volume), lue par un
   PowerShell chaque seconde, **seulement pendant que la fenêtre est ouverte**.
9. **Volume de la musique** (`musicVolume.ts`) : cible = curseur Musique × baisse (100 % en jeu ou quand une
   appli est ouverte dans le panneau, 55 % dans le hub, 12 % pendant une bande-annonce qui fait du son, signalée
   par la fiche du jeu). Le volume glisse vers sa cible : 0,7 s pour descendre, 1,8 s pour remonter. Il est donné
   à la radio et à YouTube Music (volume de leur lecteur), et aux applis de musique par le **Mélangeur de volume**
   de Windows (`setProgramVolumes`, `audioDevices.ts`). Jamais à Discord, au jeu ni au reste.
10. **Lecture / pause / suivant**
 (`sendMediaKey`, `windowManager.ts`) : les touches multimédia d'un clavier.

## Pièges et choses à savoir

- **Spotify, Deezer, Apple Music sans leur appli : impossible** pour l'instant. Leur musique est protégée (DRM
  « Widevine ») et le navigateur de Gamer Room (Electron) ne l'a pas : leur site s'affiche mais ne joue rien.
  Il faudrait une version spéciale d'Electron (castLabs), validée. Leurs API demandent en plus un compte payant
  (Spotify Premium, développeur Apple) ou n'acceptent plus de nouvelles applis (Deezer).
- **Radios « HLS »** (flux découpés en morceaux, ex. RTL) : écartées, le lecteur ne joue que les flux simples
  (MP3, AAC, OGG). Les logos en `http` ne s'affichent pas (sécurité de l'interface, `index.html`).
- **YouTube Music sans compte Google** : Google refuse la connexion dans les navigateurs intégrés aux applis
  (« navigateur pas sécurisé », protection contre le vol de mots de passe). On ne contourne pas ce refus : la page
  de connexion n'est jamais ouverte, un message l'explique à la place. Cookies à part (`persist:youtube-music`).
- **Discord** : son interface locale (RPC) est réservée aux applis approuvées par Discord. On montre donc sa
  vraie fenêtre dans le panneau (salons, micro… se font dedans).
- **Windows retient le volume de chaque appli** dans son Mélangeur de volume : Gamer Room note celui d'avant,
  multiplie dessus, et le remet en se fermant (`restoreProgramVolumes`). Si Gamer Room plante, Spotify peut rester
  plus bas : le remonter dans le Mélangeur de volume de Windows (clic droit sur le haut-parleur).
- YouTube Music remet son propre volume à chaque morceau : Gamer Room réapplique le sien au début de chaque morceau
  et toutes les 2,5 s.
- Fenêtre d'un autre programme = **toujours dans le panneau**
 (règle de `CLAUDE.md`), Store compris.

## Pour aller plus loin

- Parler avec ses amis Gamer Room sans Discord : [Amis et partie vocale](./amis-et-partie-vocale.md).
- À faire : la pochette d'album, la musique dans le menu en jeu (appui long sur le bouton Xbox / PS), le défilement
  de YouTube Music à la manette, les radios HLS (avec hls.js, déjà utilisé pour les bandes-annonces).
