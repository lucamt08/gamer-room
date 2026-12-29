# Musique et vocal : radios, YouTube Music, Spotify, Deezer, Apple Music, Discord

**Mots-clés :** musique, service de musique, Choisir mon service, Service, Ma musique, La radio, Un titre précis, Toutes les
radios, radio, Radio Browser, YouTube Music, Spotify, Deezer, Apple Music, iTunes, TIDAL, Amazon Music, Discord, vocal, appel,
lecture, pause, morceau suivant, touches multimédia, ce qui joue, une seule musique à la fois, volume de la musique, baisse
automatique, ducking, mélangeur de volume, Microsoft Store, installer, menu Démarrer, Get-StartApps, AppsFolder, Widevine, DRM,
pochette, playlists, se connecter, compte, Comptes, sur le web, open.spotify.com, music.apple.com, MusicKit, navigateur à part,
profil, fenêtre d'appli, tuyau, DevTools Protocol, barre des tâches, Spotify Connect, PKCE, Lecteur audio, rechercher une
musique, catalogue, arrière-plan

**Fichiers :**
**choisir sa musique** : [Service.tsx](../../src/renderer/src/panels/Service.tsx) (les trois portes, les services) ·
[ServicePage.tsx](../../src/renderer/src/fullpage/ServicePage.tsx) (la même chose, en plein écran) ·
[RadioBrowser.tsx](../../src/renderer/src/components/RadioBrowser.tsx) (toutes les radios) ·
[YtMusicView.tsx](../../src/renderer/src/components/YtMusicView.tsx) ·
[MusicRow.tsx](../../src/renderer/src/floors/MusicRow.tsx) (la ligne Musique du menu sous le hub) ·
**ce qu'en sait l'interface** : [useMusic.ts](../../src/renderer/src/gamemenu/data/useMusic.ts) (ce qui joue, les boutons) ·
[useRadio.ts](../../src/renderer/src/gamemenu/data/useRadio.ts) ·
[useAppleWeb.ts](../../src/renderer/src/components/useAppleWeb.ts) ·
[useSpotify.ts](../../src/renderer/src/components/useSpotify.ts) ·
[useMusicSearch.ts](../../src/renderer/src/components/useMusicSearch.ts) ·
**côté Windows** (processus principal) : [mediaApps.ts](../../src/main/mediaApps.ts) (les applis) ·
[nowPlaying.ts](../../src/main/nowPlaying.ts) (ce qui joue) ·
[toWindows.ts](../../src/main/toWindows.ts) (le dire au hub et au menu en jeu) ·
[radio.ts](../../src/main/radio.ts) ·
[ytMusic.ts](../../src/main/ytMusic.ts) ·
[musicVolume.ts](../../src/main/musicVolume.ts) ·
[audioDevices.ts](../../src/main/audioDevices.ts) ·
[webPlayers.ts](../../src/main/webPlayers.ts) (le navigateur à part) ·
[cdpPipe.ts](../../src/main/cdpPipe.ts) (sa télécommande) ·
[appleMusicWeb.ts](../../src/main/appleMusicWeb.ts) · [appleMusicLists.ts](../../src/main/appleMusicLists.ts) · [appleMusicPage.ts](../../src/main/appleMusicPage.ts) (pour le lecteur) ·
[coverTint.ts](../../src/main/coverTint.ts) ·
[spotify/](../../src/main/spotify/spotifyAccount.ts) · [spotifyPlayer.ts](../../src/main/spotify/spotifyPlayer.ts) ·
[spotify.ts](../../src/shared/spotify.ts) ·
[launcherEmbed.ts](../../src/main/launcherEmbed.ts) ·
[windowManager.ts](../../src/main/windowManager.ts) ·
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) (dit quand une bande-annonce fait du son) ·
**la fenêtre « Lecteur audio » des trois DA de test** : [MediaPanel.tsx](../../src/renderer/src/components/MediaPanel.tsx) ·
[MusicNow.tsx](../../src/renderer/src/components/MusicNow.tsx) (et `currentTrack`, dont le lecteur se sert aussi) ·
[MusicPlaylists.tsx](../../src/renderer/src/components/MusicPlaylists.tsx) ·
[MusicSearch.tsx](../../src/renderer/src/components/MusicSearch.tsx) ·
[musicIcons.tsx](../../src/renderer/src/components/musicIcons.tsx) ·
[MusicVolumeSlider.tsx](../../src/renderer/src/components/MusicVolumeSlider.tsx) ·
[AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) ·
[AccountsSettings.tsx](../../src/renderer/src/components/AccountsSettings.tsx) (leur rubrique « Comptes »)

## En une phrase

**D'où vient la musique** qu'on écoute sans quitter Gamer Room : des radios et YouTube Music sans compte et sans rien installer,
**Apple Music et Spotify sur leur site** (on s'y connecte une fois), ou les applis du PC (Deezer, TIDAL, Amazon Music… et
Discord, pour parler), ouvertes dans Gamer Room et téléchargées depuis le Microsoft Store si elles manquent.

## Ce que voit le joueur

Ce qui joue, ses boutons, les playlists et leurs morceaux : c'est [le lecteur](./lecteur-en-jeu.md), le même dans la page
« Musique » du hub et dans le menu en jeu. Ici, le reste : **choisir son service**, s'y connecter, et ce que chacun permet.

### Choisir son service

Tant que rien n'est relié et que rien ne joue, « Musique » (en haut du hub, ou dans le [menu sur le côté](./menu-en-jeu.md))
demande **« Tu veux écouter… »**, avec trois portes :

| Porte | Ce qu'il y a derrière | Un compte ? |
| --- | --- | --- |
| **Ma musique** | Spotify, Apple Music, Deezer, TIDAL, Amazon Music | le sien, celui qu'on a déjà |
| **La radio** | elle démarre **tout de suite** : la dernière écoutée, sinon une favorite, sinon la plus écoutée du pays | non |
| **Un titre précis** | YouTube Music : on cherche, on écoute | non |

Dessous, **« Toutes les radios »** : en chercher une, par son nom ou par genre.

Dans « Ma musique », chaque service dit **ce qu'il permet**, avant qu'on le choisisse : on ne découvre pas après coup qu'il faut
retourner dans sa fenêtre pour changer de playlist.

| Service | Ce qui s'ouvre | Ce qui se commande ensuite dans Gamer Room |
| --- | --- | --- |
| **Apple Music** | son site | tout : ses playlists et leurs morceaux, la recherche, le cœur, avancer dans le morceau |
| **Spotify** | son site | ce qui joue : pause, morceau suivant ou précédent, volume. Pour changer de playlist : sa fenêtre |
| **Deezer, TIDAL, Amazon Music** | leur appli, sur le PC | la même chose que pour Spotify |
| **YouTube Music** | son site, dans la page « Un titre précis » | ce qui joue, et le volume. Chercher un titre : dans sa page |

Au bout de chaque ligne, un mot dit ce qui va se passer : « Se connecter », « Ouvrir », ou « Installer » (l'appli n'est pas sur ce
PC : c'est sa page du Microsoft Store qui s'ouvre). Une coche : ce service est relié, et la ligne mène au lecteur. Dès qu'on est
connecté, ou que ça joue, la page **devient le lecteur** : on l'y trouve en refermant la fenêtre du service.

- **En changer plus tard** : « Service », dans le lecteur ; « Tu écoutes sur Apple Music », dans la ligne Musique du
  [menu sous le hub](./etages-du-hub.md) ; ou Paramètres → Son (ou Compte) → « Ma musique ».
- **Depuis une partie** : ce sont les mêmes portes, dans le menu en jeu. La radio démarre **sans quitter le jeu**. Pour un service
  ou YouTube Music, il faut une vraie fenêtre : le hub revient d'abord, le jeu attend en pause, et elle s'ouvre toute seule.
- **De la musique joue déjà ailleurs** (l'appli Spotify, un onglet du navigateur…) : rien à choisir. Windows sait ce qui joue, et
  le lecteur le montre, avec pause, suivant et précédent.
- **Une seule musique à la fois** : une radio, YouTube Music ou Apple Music, lancés dans Gamer Room, font taire les deux autres.

### Apple Music et Spotify : leur site, dans Gamer Room

- La première fois, leur **site officiel** s'ouvre dans le panneau, sans onglets ni barre d'adresse, comme une appli. On s'y
  connecte **une fois** avec son compte habituel (même si on l'est déjà dans son navigateur) ; Gamer Room s'en souvient. (Le
  [premier démarrage](./premier-demarrage.md) le propose aussi.)
- Fermer le panneau (B, Échap) range la fenêtre derrière le hub : **la musique continue**. Elle n'a pas de bouton dans la barre
  des tâches : on la rouvre depuis « Ma musique » (« Montrer sa fenêtre » pour Apple Music, sa ligne pour Spotify).
- Ces sites se ferment avec Gamer Room. La fois d'après, on choisit de nouveau le sien, rien à retaper : **Apple Music démarre
  sans se montrer** (« Apple Music démarre… », puis le lecteur s'ouvre avec ses playlists) ; la page de Spotify s'ouvre déjà
  connectée.
- Avec Apple Music, « Morceau précédent » revient d'abord au début du morceau (après 4 s d'écoute), comme partout : deux fois de
  suite, c'est le morceau d'avant.

### Radios et YouTube Music : sans rien installer

- **« Toutes les radios »** : les plus écoutées du pays du joueur, ses favorites (★), des genres (Pop, Rock, Rap, Électro, Lo-fi,
  Jazz, Classique, Jeux vidéo), une recherche par nom. La radio continue quand on change de page, et pendant qu'on joue. Les
  favorites sont aussi les premières de la famille « Radios » du lecteur.
- **YouTube Music** : le site, posé dans la page « Un titre précis ». En sortir ne coupe pas la musique ; on retrouve la page telle
  quelle en revenant. Sans compte Google (voir plus bas).

### Les applis du PC

- Installée : sa vraie fenêtre s'ouvre dans le **[panneau](./panneau-des-fenetres.md)** de Gamer Room, comme un launcher.
- Pas installée (« Installer ») : c'est sa page du **Microsoft Store** qui s'ouvre dans le panneau.
- Fermer le panneau (Échap, B) **ferme aussi la fenêtre** de l'appli : rien ne reste ouvert derrière Gamer Room. Les applis qui
  vivent près de l'horloge (Discord, Spotify selon son réglage) y retournent : l'appel continue.
- Une boîte de dialogue de l'appli (ex. « Connectez-vous ») s'affiche au milieu de sa fenêtre, par-dessus, sans changer le
  panneau.

**Discord** n'est pas de la musique : il est avec les amis, **en bas de la page [« Amis »](./amis-et-partie-vocale.md)**, sous
« Avec une autre appli ». Il n'y est que s'il est installé sur ce PC, et il n'est pas dans le menu sur le côté.

### Le volume de la musique

**« La musique »** est un volume à part du volume général : dans la page [Son](./sortie-du-son.md), dans le menu sur le côté, et
dans la grande vue du lecteur. La musique reste **à ce niveau**, dans le hub comme en jeu. Elle ne se baisse toute seule, en
douceur, que quand la bande-annonce d'un jeu fait du son.

### Dans les DA de test : la fenêtre « Lecteur audio »

Les trois [DA de test](./da-cinema-et-pop.md) gardent une fenêtre, ouverte par la tuile « Lecteur audio » de leur section Musique
(« Radios » et « YouTube Music » l'ouvrent sur leur page ; chaque appli du PC a sa tuile).

Tout en haut, **« Rechercher un titre, un artiste… »** : dès qu'on écrit, les résultats d'Apple Music (tout son catalogue, pas
seulement la bibliothèque du joueur) prennent la place du reste, rangés en **Titres**, **Albums** et **Playlists**. Un clic (ou A)
lance le résultat ; après un titre, la musique continue avec les titres trouvés suivants. À la manette : A sur le champ ouvre le
clavier virtuel (son « OK » descend dans les résultats), B efface la recherche (encore B ferme la fenêtre).

En dessous, trois onglets (LB / RB pour passer de l'un à l'autre) :

- **En écoute** : ce qui joue, en grand (la pochette, posée sur la même image très floutée), ses boutons, le curseur Musique, puis
  les premières playlists (aucun compte relié : les boutons « Spotify » et « Apple Music »). À l'ouverture, la manette est déjà sur
  « Lecture / Pause » ;
- **Playlists** : toutes les playlists, une ligne = la lancer, avec un petit lecteur en bas ;
- **Sources** : radios, YouTube Music, Spotify et Apple Music sur le web, les applis de musique du PC (celles de Spotify et d'Apple
  Music aussi), Discord, et « Comptes connectés › » (Paramètres → Comptes, qui montre où on en est : « Connecté à Apple
  Music »…).

**Apple Music, déjà connecté, n'y montre RIEN** : le site démarre caché derrière le hub, et on le pilote depuis la fenêtre. Il ne
s'affiche (dans le panneau) que s'il faut se connecter. Il démarre aussi tout seul dès qu'on écrit une recherche. B dans Radios ou
YouTube Music revient à l'accueil de la fenêtre ; encore B la ferme.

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
7. **Une seule musique à la fois** : une radio met YouTube Music et Apple Music en pause ; YouTube Music arrête la radio et met
   Apple Music en pause ([index.ts](../../src/main/index.ts)) ; une playlist ou un titre lancés sur Apple Music arrêtent la radio
   et mettent YouTube Music en pause (`playAlone`, [ipc.ts](../../src/main/ipc.ts)). Spotify sur le web et les applis (Deezer…) n'y
   sont pas : pour eux, Gamer Room n'a que la touche « lecture / pause » de Windows, qui peut aussi bien relancer qu'arrêter.
8. **Ce qui joue** (`nowPlaying.ts`) : l'info de Windows (la petite fenêtre au-dessus du volume), lue par un
   PowerShell chaque seconde, **seulement pendant qu'on la regarde** : tant que le hub est à l'écran (dans la DA principale, son
   bandeau montre ce qui joue), ou que le menu en jeu est ouvert. Ce sont deux fenêtres différentes, qui peuvent la demander en
   même temps : `sharedWatch` (`toWindows.ts`) lit tant qu'une des deux en a besoin, et répond aux deux.
9. **Volume de la musique** (`musicVolume.ts`) : cible = curseur Musique × baisse (100 % partout, 12 % pendant une
   bande-annonce qui fait du son, signalée par la fiche du jeu). Le volume glisse vers sa cible : 0,7 s pour descendre,
   1,8 s pour remonter. Il est donné à la radio et à YouTube Music (volume de leur lecteur), et aux applis de musique par le
   **Mélangeur de volume** de Windows (`setProgramVolumes`, `audioDevices.ts`). Jamais à Discord, au jeu ni au reste.
10. **Lecture / pause / suivant** (`sendMediaKey`, `windowManager.ts`) : les touches multimédia d'un clavier (quand rien
    ne pilote le service).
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
    joue (chaque seconde, seulement tant qu'un écran le montre), ses playlists (`/v1/me/library/playlists`), et
    appuie sur ses boutons (`setQueue` pour lancer une playlist). Rien ne sort du PC, aucun jeton n'est gardé.
    - **Recherche** (`searchAppleWeb`) : le catalogue d'Apple, dans la page, `/v1/catalog/<pays>/search`
      (pays du compte), titres, albums et playlists (8 de chaque). L'interface attend une pause de 0,38 s dans la
      frappe, à partir de 2 lettres, et ignore une réponse arrivée après une recherche plus récente
      (`useMusicSearch.ts`). Ce qui est cherché n'est **jamais écrit dans le journal**.
    - **Lancer un résultat** (`playAppleWebItem`) : un titre = `setQueue({ songs: [lui, puis les suivants] })`
      (25 au plus) ; un album ou une playlist = `setQueue({ album })` / `{ playlist }`. Les numéros sont vérifiés
      (lettres, chiffres, point, tiret) avant d'entrer dans la page.
    - **Ce qui joue** a son numéro (`itemId`) : les barres animées vont sur le BON titre, même quand plusieurs
      résultats ont le même nom (trois « Energy » s'allumaient ensemble).
    - **Pour le lecteur** (`appleMusicLists.ts`, `appleMusicPage.ts`) : les playlists par famille, tous les morceaux,
      jouer à partir d'un morceau, avancer dedans, le cœur. Voir [Le lecteur de musique](./lecteur-en-jeu.md).
    - **Démarrage en arrière-plan** (`startAppleWeb`, `startWebPlayerHidden`, `webPlayers.ts`) : le hub passe
      « toujours au-dessus », le navigateur démarre derrière lui, puis `keepBehindHub` le renvoie derrière s'il
      prend la main (toutes les 0,1 s, 20 s au plus, ou 6 s après sa fenêtre vue). Gamer Room attend ensuite de
      savoir si le joueur est connecté (15 s au plus) : connecté → ses playlists ; pas connecté → le panneau
      s'ouvre pour se connecter. « Ma musique » passe par là, comme la fenêtre « Lecteur audio » des DA de test ;
      « Montrer sa fenêtre » ouvre le site lui-même (`openWebPlayer`).
14. **Le curseur Musique** règle aussi ces navigateurs (tous leurs programmes, `webPlayerPids`) dans le Mélangeur
    de volume : jamais le navigateur du joueur (ses vidéos ne baissent pas).
15. **La couleur de la pochette** (`coverTint.ts`) : la pochette réduite à 24 × 24 pixels, la moyenne des
    couleurs (les pixels vifs comptent plus), puis une version vive et une très sombre. Elles teintaient l'ancien petit
    lecteur de la DA principale ; plus aucun écran ne s'en sert (le lecteur d'aujourd'hui a son propre fond animé).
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
- **La page d'Apple Music passait devant le hub** ~6 s après le clic « Apple Music » : au moment où le hub
  arrêtait d'être « toujours au-dessus », Windows remettait le navigateur devant lui. Maintenant, ses fenêtres sont
  d'abord envoyées tout en bas (`wm.sendToBack`), et SEULEMENT ensuite le hub redevient normal. Vérifié en
  filmant l'écran 17 s : aucune image de la page.
- **Apple Music piloté par sa page n'est pas « officiel »** (Apple fait payer son outil pour les applis). Si Apple
  change son site, les playlists ou la pochette peuvent manquer ; la fenêtre, elle, marche toujours.
- **Spotify sur le web : pas ses playlists dans le lecteur.** Son site n'offre pas d'outil comme MusicKit ; on
  pourrait lire sa page ou utiliser les codes cachés de son site, mais Spotify l'interdit. JAMAIS les jetons
  internes de son site.
- **Jamais de port de débogage réseau** (`--remote-debugging-port`) pour ces navigateurs : tout programme du PC
  pourrait les piloter et y lire les comptes connectés. Le tuyau seulement.
- **Radios « HLS »** (flux découpés en morceaux, ex. RTL) : écartées, le lecteur ne joue que les flux simples
  (MP3, AAC, OGG). Les logos en `http` ne s'affichent pas (sécurité de l'interface, `index.html`) : une note de musique prend leur place.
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
- Fenêtre d'un autre programme = **toujours dans le panneau** (règle de `CLAUDE.md`), Store compris.
- **Les icônes de la fenêtre « Lecteur audio » sont dessinées** (`musicIcons.tsx`, couleur du texte) : les symboles ⏮ ⏭ ▶ d'avant
  sortaient petits et irréguliers selon la police, et sur certains PC Windows les dessine en couleur (emoji).

## Pour aller plus loin

- Parler avec ses amis Gamer Room sans Discord : [Amis et partie vocale](./amis-et-partie-vocale.md).
- Le choix du navigateur à part, et l'API Spotify mise de côté :
  [décision 0037](../decisions/0037-musique-sur-le-web-dans-un-navigateur-a-part.md).
- Apple Music en arrière-plan et la recherche par MusicKit :
  [décision 0040](../decisions/0040-apple-music-en-arriere-plan-et-recherche.md).
- Les playlists, leurs morceaux, la musique pendant une partie : [Le lecteur de musique](./lecteur-en-jeu.md).
- Pourquoi on choisit son service d'où l'on veut, même en pleine partie :
  [décision 0075](../decisions/0075-un-volet-et-des-pages.md).
- À faire : les playlists de Spotify sur le web, le défilement de YouTube Music à la manette, les radios HLS (avec hls.js,
  déjà utilisé pour les bandes-annonces).
