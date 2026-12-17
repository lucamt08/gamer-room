# Musique et vocal : radios, YouTube Music, Spotify, Deezer, Apple Music, Discord

**Mots-clés :** musique, radio, Radio Browser, YouTube Music, Spotify, Deezer, Apple Music, iTunes, TIDAL,
Amazon Music, Discord, vocal, appel, lecture, pause, morceau suivant, touches multimédia, ce qui joue,
volume de la musique, baisse automatique, ducking, mélangeur de volume, Microsoft Store, installer, menu Démarrer, Get-StartApps, AppsFolder, Widevine, DRM,
lecteur, mini lecteur, pochette, playlists, aléatoire, se connecter, compte, Comptes, sur le web, open.spotify.com,
music.apple.com, MusicKit, navigateur à part, profil, fenêtre d'appli, tuyau, DevTools Protocol, barre des tâches,
Spotify Connect, PKCE

**Fichiers :**
[mediaApps.ts](../../src/main/mediaApps.ts) ·
[nowPlaying.ts](../../src/main/nowPlaying.ts) ·
[radio.ts](../../src/main/radio.ts) ·
[ytMusic.ts](../../src/main/ytMusic.ts) ·
[musicVolume.ts](../../src/main/musicVolume.ts) ·
[webPlayers.ts](../../src/main/webPlayers.ts) ·
[cdpPipe.ts](../../src/main/cdpPipe.ts) ·
[appleMusicWeb.ts](../../src/main/appleMusicWeb.ts) ·
[coverTint.ts](../../src/main/coverTint.ts) ·
[spotify/](../../src/main/spotify/spotifyAccount.ts) ·
[spotify.ts](../../src/shared/spotify.ts) ·
[audioDevices.ts](../../src/main/audioDevices.ts) ·
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[MediaPanel.tsx](../../src/renderer/src/components/MediaPanel.tsx) ·
[MusicNow.tsx](../../src/renderer/src/components/MusicNow.tsx) ·
[MusicPlaylists.tsx](../../src/renderer/src/components/MusicPlaylists.tsx) ·
[useAppleWeb.ts](../../src/renderer/src/components/useAppleWeb.ts) ·
[useSpotify.ts](../../src/renderer/src/components/useSpotify.ts) ·
[AccountsSettings.tsx](../../src/renderer/src/components/AccountsSettings.tsx) ·
[RadioBrowser.tsx](../../src/renderer/src/components/RadioBrowser.tsx) ·
[YtMusicView.tsx](../../src/renderer/src/components/YtMusicView.tsx) ·
[MusicVolumeSlider.tsx](../../src/renderer/src/components/MusicVolumeSlider.tsx) ·
[AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) ·
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[floorList.ts](../../src/renderer/src/floors/floorList.ts)

## En une phrase

L'étage **Musique** des [étages du hub](./etages-du-hub.md) (stick vers le bas, ou bouton « ☰ Menu » : le
**Lecteur**, le tiroir « Mes applis », les Radios, YouTube Music) ouvre une fenêtre pour écouter de la musique
**sans quitter Gamer Room** : radios et YouTube Music sans rien installer, **Apple Music et Spotify sur leur site**
(on s'y connecte une fois avec son compte), ou les applis Spotify, Deezer, Apple Music et Discord ouvertes dans
Gamer Room (et téléchargées depuis le Microsoft Store si elles manquent).

## Ce que voit le joueur

- Le **Lecteur** (tuile de l'étage Musique ; dans la DA principale, un panneau en haut à droite, teinté par les
  couleurs de la pochette), en trois onglets (LB / RB pour passer de l'un à l'autre) :
  - **En écoute** : ce qui joue, en grand (pochette, titre, artiste, playlist, barre d'avancement), **aléatoire /
    précédent / lecture-pause / suivant**, le curseur Musique, puis les premières playlists (une pochette = la
    lancer). Pas de compte connecté : les boutons « Spotify » et « Apple Music » (sur le web) à la place ;
  - **Playlists** : toutes les playlists, une ligne = la lancer, avec un petit lecteur en bas ;
  - **Sources** : radios, YouTube Music, Spotify et Apple Music sur le web, les applis du PC, Discord, et
    « Comptes connectés › » (Paramètres → Comptes).
- **Apple Music et Spotify sur le web** : le bouton ouvre leur **site officiel** dans le panneau, sans onglets ni
  barre d'adresse, comme une appli. On s'y connecte **une fois** avec son compte habituel (même si on l'est déjà
  dans son navigateur) ; Gamer Room s'en souvient. Fermer le panneau (B, Échap) range la fenêtre derrière le hub :
  **la musique continue**. Elle n'a pas de bouton dans la barre des tâches : on la rouvre depuis le Lecteur.
  - **Apple Music** connecté : Gamer Room affiche ses **playlists** et ce qui joue (pochette comprise), et ses
    boutons (lecture, suivant, aléatoire, lancer une playlist) agissent dans la page ;
  - **Spotify** : ce qui joue (par Windows), les touches multimédia et le curseur Musique ; ses playlists restent
    dans sa fenêtre (voir les pièges).
  - Paramètres → **Comptes** montre où on en est (« Connecté à Apple Music »…).
- **Sans rien installer** :
  - **Radios** : les plus écoutées en France, des genres (Pop, Rock, Rap, Lo-fi, Jeux vidéo…), une recherche par
    nom, et des favoris (★). La radio continue quand on ferme la fenêtre, et pendant qu'on joue.
  - **YouTube Music** : le site, dans la fenêtre. Fermer la fenêtre ne coupe pas la musique ; on retrouve la page
    telle quelle en revenant. Sans compte Google (voir plus bas).
- **Applis de musique** du PC : Spotify, Deezer, Apple Music, TIDAL, Amazon Music. **Discussion vocale** : Discord.
  - Installée : sa vraie fenêtre s'ouvre dans le **panneau** de Gamer Room, comme un launcher.
  - Pas installée (« ↓ Installer ») : c'est sa page du **Microsoft Store** qui s'ouvre dans le panneau.
  - Fermer le panneau (Échap, B) **ferme aussi la fenêtre** de l'appli : rien ne reste ouvert derrière Gamer Room.
    Les applis qui vivent près de l'horloge (Discord, Spotify selon son réglage) y retournent : l'appel continue.
  - Une boîte de dialogue de l'appli (ex. « Connectez-vous » d'Apple Music) s'affiche au milieu de sa fenêtre,
    par-dessus, sans changer le panneau.
- B dans Radios ou YouTube Music revient à l'accueil de la fenêtre ; encore B la ferme.
- **Curseur Musique** (♫), dans cette fenêtre et dans la fenêtre **Son** : le volume de la musique, à part du
  volume général. La musique reste **au niveau du curseur**, dans le hub comme en jeu. Elle ne se baisse toute seule,
  en douceur, que quand la bande-annonce d'un jeu fait du son.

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
9. **Volume de la musique** (`musicVolume.ts`) : cible = curseur Musique × baisse (100 % partout, 12 % pendant une
   bande-annonce qui fait du son, signalée par la fiche du jeu). Le volume glisse vers sa cible : 0,7 s pour descendre, 1,8 s pour remonter. Il est donné
   à la radio et à YouTube Music (volume de leur lecteur), et aux applis de musique par le **Mélangeur de volume**
   de Windows (`setProgramVolumes`, `audioDevices.ts`). Jamais à Discord, au jeu ni au reste.
10. **Lecture / pause / suivant**
 (`sendMediaKey`, `windowManager.ts`) : les touches multimédia d'un clavier (quand rien ne pilote le service).
11. **Apple Music et Spotify sur le web** (`webPlayers.ts`) : Gamer Room démarre **son propre navigateur**, de la
    famille Chrome (celui que le joueur a choisi pour les liens, sinon Edge, toujours là sur Windows), avec un
    **profil à part** rangé dans `%APPDATA%\Gamer Room\lecteur-web\<site>\` (ses cookies : la connexion reste,
    180 jours chez Apple), en **fenêtre d'appli** (`--app`). Un navigateur par site. Le panneau ne prend QUE les
    fenêtres de ce navigateur-là (`openAppPanel`, reconnues à leur numéro de programme), jamais une autre fenêtre
    du joueur. Le bouton de la barre des tâches est retiré (`removeTaskbarButton`, `windowManager.ts`, toutes
    les 1,5 s car Windows le remet parfois).
12. **La télécommande** (`cdpPipe.ts`) : ce navigateur se pilote par le protocole des outils de développement de
    Chrome, passé par un **tuyau** (`--remote-debugging-pipe`), pas par un port réseau : seul Gamer Room peut s'en
    servir. Gamer Room fermé, le tuyau est coupé et le navigateur se ferme tout seul (vérifié) ; quand Gamer Room
    se ferme normalement, il le ferme d'abord proprement (`closeWebPlayers`).
13. **Apple Music piloté dans la page** (`appleMusicWeb.ts`) : le site contient l'outil d'Apple qui joue la
    musique, **MusicKit**. Gamer Room lui demande, dans la page, si le joueur est connecté (toutes les 3 s), ce qui
    joue (chaque seconde, seulement quand le Lecteur est affiché), ses playlists (`/v1/me/library/playlists`), et
    appuie sur ses boutons (`setQueue` pour lancer une playlist). Rien ne sort du PC, aucun jeton n'est gardé.
14. **Le curseur Musique** règle aussi ces navigateurs (tous leurs programmes, `webPlayerPids`) dans le Mélangeur
    de volume : jamais le navigateur du joueur (ses vidéos ne baissent pas).
15. **La couleur de la pochette** (`coverTint.ts`) : la pochette réduite à 24 × 24 pixels, la moyenne des
    couleurs (les pixels vifs comptent plus), puis une version vive (boutons) et une très sombre (le verre du
    lecteur). La DA principale en teinte le Lecteur.
16. **Spotify par son API** (`spotify/`, **inactif pour l'instant**) : connexion officielle (PKCE), playlists,
    musique jouée par l'appli Spotify du PC (Spotify Connect, Premium). Il ne marche qu'avec une appli « Gamer Room »
    inscrite chez Spotify (`SPOTIFY_CLIENT_ID`, `shared/spotify.ts`, vide pour l'instant) : voir la
    [décision 0037](../decisions/0037-musique-sur-le-web-dans-un-navigateur-a-part.md).

## Pièges et choses à savoir

- **Pourquoi pas le site de Spotify / Apple Music DANS Gamer Room**, comme YouTube Music ? Leur musique est
  protégée (DRM « Widevine ») et le navigateur de Gamer Room (Electron) ne l'a pas : leur site s'affiche mais ne
  joue rien. Chrome et Edge l'ont : d'où le navigateur à part. Leurs API demandent en plus un compte payant
  (développeur Apple) ou une inscription limitée à 5 comptes (Spotify), voir la
  [décision 0037](../decisions/0037-musique-sur-le-web-dans-un-navigateur-a-part.md).
- **Pourquoi pas le navigateur du joueur ?** Essayé d'abord : le curseur Musique aurait baissé TOUT son navigateur
  (vidéos, autres onglets), Chrome refuse d'être piloté sur le profil normal du joueur (et c'est très bien : c'est
  ce que cherchent les voleurs de mots de passe), et le panneau avait pris par erreur **la fenêtre de Claude** qui
  avait la main à ce moment-là (une fenêtre « appelée », voir le [Panneau des fenêtres](./panneau-des-fenetres.md)).
  D'où `noSummons` : le panneau des sites n'emprunte jamais une autre fenêtre.
- **La page s'endormait derrière le hub** : Chrome ralentit une page cachée (minuteries à une fois par minute,
  dessin arrêté). « Jouer cette playlist » restait sans réponse 15 s. Le navigateur est démarré avec
  `--disable-backgrounding-occluded-windows`, `--disable-renderer-backgrounding`,
  `--disable-background-timer-throttling` et sans `CalculateNativeWinOcclusion` (même raison que pour le hub).
  Et une commande envoyée à la page n'attend jamais sans fin (8 s au plus).
- **Profil neuf = anglais et bulle « Traduire ? »** : le navigateur reçoit la langue de Windows (`--lang`,
  `--accept-lang`), la traduction est coupée, et Apple Music s'ouvre sur le catalogue du pays de Windows
  (`music.apple.com/fr/home`), sinon c'était le catalogue américain tant qu'on n'est pas connecté.
- **Apple Music piloté par sa page n'est pas « officiel »** (Apple fait payer son outil pour les applis). Si Apple
  change son site, les playlists ou la pochette peuvent manquer ; la fenêtre, elle, marche toujours.
- **Spotify sur le web : pas ses playlists dans le Lecteur.** Son site n'offre pas d'outil comme MusicKit ; on
  pourrait lire sa page ou utiliser les codes cachés de son site, mais Spotify l'interdit. JAMAIS les jetons
  internes de son site.
- **Jamais de port de débogage réseau** (`--remote-debugging-port`) pour ces navigateurs : tout programme du PC
  pourrait les piloter et y lire les comptes connectés. Le tuyau seulement.
- **Radios « HLS »** (flux découpés en morceaux, ex. RTL) : écartées, le lecteur ne joue que les flux simples
  (MP3, AAC, OGG). Les logos en `http` ne s'affichent pas (sécurité de l'interface, `index.html`).
- **YouTube Music sans compte Google** : Google refuse la connexion dans les navigateurs intégrés aux applis
  (« navigateur pas sécurisé », protection contre le vol de mots de passe). On ne contourne pas ce refus : la page
  de connexion n'est jamais ouverte, un message l'explique à la place. Cookies à part (`persist:youtube-music`).
- **Discord** : son interface locale (RPC) est réservée aux applis approuvées par Discord. On montre donc sa
  vraie fenêtre dans le panneau (salons, micro… se font dedans).
- **Pas de baisse dans le hub** : la musique y était à 55 % du curseur (pour entendre les clics d'un jeu à
  l'autre). Isaac la trouvait trop basse à côté du reste, même curseur au maximum : elle reste au niveau du curseur,
  et c'est lui qui règle.
- **Windows retient le volume de chaque appli** dans son Mélangeur de volume : Gamer Room note celui d'avant,
  multiplie dessus, et le remet en se fermant (`restoreProgramVolumes`). Si Gamer Room plante, Spotify peut rester
  plus bas : le remonter dans le Mélangeur de volume de Windows (clic droit sur le haut-parleur).
- **Le navigateur à part (musique sur le web) : son volume d'avant compte TOUJOURS pour 100 %** (`isOwn`,
  `setProgramVolumes`). Windows retient UN seul volume pour tous les `chrome.exe` : après chaque fermeture brutale
  de Gamer Room, le volume baissé restait, était noté comme « celui d'avant », et la baisse suivante se faisait
  par-dessus (55 % de 55 %…). Le 17/12/2026, la musique d'Isaac, et son propre Chrome, étaient tombés à 8 %.
- YouTube Music remet son propre volume à chaque morceau : Gamer Room réapplique le sien au début de chaque morceau
  et toutes les 2,5 s.
- Fenêtre d'un autre programme = **toujours dans le panneau**
 (règle de `CLAUDE.md`), Store compris.

## Pour aller plus loin

- Parler avec ses amis Gamer Room sans Discord : [Amis et partie vocale](./amis-et-partie-vocale.md).
- Le choix du navigateur à part, et l'API Spotify mise de côté :
  [décision 0037](../decisions/0037-musique-sur-le-web-dans-un-navigateur-a-part.md).
- À faire : les playlists de Spotify sur le web, la musique dans le menu en jeu (appui long sur le bouton Xbox /
  PS), le défilement de YouTube Music à la manette, les radios HLS (avec hls.js, déjà utilisé pour les
  bandes-annonces).
