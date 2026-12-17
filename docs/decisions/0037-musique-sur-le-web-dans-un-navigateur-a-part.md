# 0037. Spotify et Apple Music sur leur site, dans un navigateur à part piloté par Gamer Room

- **Date :** 17/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac voulait que Spotify et Apple Music soient « vraiment intégrés » : une page de connexion qui s'ouvre, « hop,
je suis connecté », ses playlists dans Gamer Room, et la musique qui joue.

Trois obstacles :

- **La musique de ces sites est protégée** (DRM « Widevine »). Le navigateur de Gamer Room (Electron) n'a pas ce
  module : leur site s'y affiche, mais rien ne joue. YouTube Music, lui, marche dans Gamer Room.
- **L'API de Spotify** (la façon officielle de lire les playlists et de piloter la musique) demande une appli
  inscrite chez Spotify. Une appli neuve est en « mode développement » : **5 comptes au plus**, chacun ajouté à la
  main par son propriétaire ; au-delà, Spotify ne l'accorde plus qu'aux entreprises (depuis le 15/05/2025). Isaac ne
  voulait pas que chaque joueur crée sa propre appli chez Spotify : « comme si je me connectais à mon compte Spotify
  normalement ».
- **L'API d'Apple Music** (MusicKit) demande un compte développeur Apple payant.

## Décision

Pour l'instant, Spotify et Apple Music s'ouvrent **sur leur site officiel**, dans un **navigateur que Gamer Room
démarre lui-même** (de la famille Chrome : celui du joueur, sinon Edge), avec **son propre profil** dans le dossier
de Gamer Room, en fenêtre d'appli (sans onglets), montré dans le panneau. Le joueur s'y connecte une fois.

Gamer Room pilote ce navigateur par un **tuyau** (le protocole des outils de développement de Chrome,
`--remote-debugging-pipe`) :

- le curseur Musique règle son volume dans le Mélangeur de Windows ;
- pour Apple Music, Gamer Room demande à l'outil d'Apple **déjà présent dans la page** (MusicKit) ce qui joue,
  les playlists du joueur, et appuie sur ses boutons.

Le code de l'API Spotify (connexion PKCE, playlists, musique jouée par l'appli Spotify du PC) est **gardé mais
inactif** : il marchera le jour où une appli « Gamer Room » sera inscrite chez Spotify (`SPOTIFY_CLIENT_ID`,
`src/shared/spotify.ts`).

## Alternatives écartées

- **Le site dans Gamer Room (Electron)** : pas de Widevine, rien ne joue. Une version spéciale d'Electron (castLabs)
  existe, mais il faut la faire valider : trop lourd pour l'instant.
- **Le navigateur du joueur** (essayé d'abord) : le curseur Musique aurait baissé TOUT son navigateur (vidéos,
  autres onglets) ; Chrome refuse d'être piloté sur le profil normal (protection contre le vol de mots de passe) ;
  et le panneau avait pris par erreur une autre fenêtre du joueur (celle de Claude) pour la page attendue.
- **Une appli Spotify par joueur** (chacun crée la sienne et colle son identifiant) : refusé par Isaac, trop
  compliqué pour un joueur.
- **Une seule appli Spotify « Gamer Room » pour tous** : possible, mais 5 comptes au plus (ajoutés à la main par
  Isaac). Mise de côté pour l'instant ; le code est prêt.
- **L'identifiant d'une autre appli** (celui de Spotify officiel, d'un autre projet) : interdit par Spotify.
- **Les jetons internes du site de Spotify** (pour lire ses playlists sans API) : interdit par Spotify. Jamais.
- **Un port de débogage réseau** (`--remote-debugging-port`) au lieu du tuyau : n'importe quel programme du PC
  pourrait piloter ce navigateur et y lire les comptes connectés.

## Conséquences

- ✅ Rien à créer ni à payer ; chaque joueur se connecte avec son compte, sur la vraie page d'Apple / de Spotify.
- ✅ La musique continue derrière le hub et pendant les jeux ; le curseur Musique ne touche qu'elle.
- ✅ Apple Music : playlists, pochette, aléatoire dans le Lecteur.
- ⚠️ Il faut se connecter UNE fois dans Gamer Room, même si on l'est déjà dans son navigateur (autre profil).
- ⚠️ Gamer Room fermé, ce navigateur se ferme aussi : la musique s'arrête.
- ⚠️ Apple Music lu dans sa page n'est pas « officiel » : si Apple change son site, les infos peuvent manquer.
- ⚠️ Spotify sur le web : pas ses playlists dans le Lecteur (seulement dans sa fenêtre).
- ⚠️ Ce navigateur doit rester éveillé derrière le hub (options qui empêchent Chrome d'endormir la page) : sinon
  il ne répond plus aux boutons de Gamer Room.

## Liens

- Fichiers concernés : `src/main/webPlayers.ts`, `src/main/cdpPipe.ts`, `src/main/appleMusicWeb.ts`,
  `src/main/musicVolume.ts`, `src/main/spotify/`, `src/shared/spotify.ts`
- Page de la doc : [Musique et vocal](../fonctionnalites/musique-et-vocal.md)
