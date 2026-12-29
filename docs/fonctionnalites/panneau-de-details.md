# Panneau de détails (fiche du jeu, succès)

**Mots-clés :** infos, informations, fiche, description, développeur, éditeur, genres, Metacritic, succès,
trophées, achievements, rareté, Wikipédia, Wikidata, page Steam, hors ligne, cache 7 jours, bande-annonce,
trailer, vidéo, extrait, volume, son, timeline, avis, évaluations, joueurs en ligne, actualités, news, PEGI, âge,
langue, HLS, hls.js, jaquette qui monte, pirouette (retirée), la boîte devient la jaquette, deux jaquettes, élément
partagé, perspective, homographie, matrix3d

**Fichiers :**
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) ·
[coverHandoff.ts](../../src/renderer/src/components/coverHandoff.ts) ·
[coverHandoff.css](../../src/renderer/src/components/coverHandoff.css) ·
[quadWarp.ts](../../src/renderer/src/components/quadWarp.ts) ·
[handoffMeasure.ts](../../src/renderer/src/shelf3d/handoffMeasure.ts) ·
[TrailerBackground.tsx](../../src/renderer/src/components/TrailerBackground.tsx) ·
[TrailerVolume.tsx](../../src/renderer/src/components/TrailerVolume.tsx) ·
[TrailerTimeline.tsx](../../src/renderer/src/components/TrailerTimeline.tsx) ·
[gameInfo.ts](../../src/main/gameInfo.ts) ·
[steamStore.ts](../../src/main/steamStore.ts) ·
[steamExtras.ts](../../src/main/steamExtras.ts) ·
[appLanguage.ts](../../src/main/appLanguage.ts) ·
[wikiInfo.ts](../../src/main/wikiInfo.ts) ·
[httpJson.ts](../../src/main/httpJson.ts) ·
[steamAchievements.ts](../../src/main/steamAchievements.ts) ·
[steamVdf.ts](../../src/main/steamVdf.ts)

## En une phrase

« Infos » (dans l'[avant-lancement](./avant-lancement.md)), `I` ou View ouvre la **fiche du jeu** :
la bande-annonce Steam en fond, à gauche le jeu et ses boutons, à droite sa description (venant de Steam, ou de
Wikipédia s'il n'est pas sur Steam), les avis, les joueurs en ligne, l'âge conseillé, les actualités et, pour les
jeux Steam, ses **succès**. (Le résumé qui s'affiche avant de lancer un jeu, à la manette, au clavier ou d'un clic sur
le jeu du centre, c'est [l'avant-lancement](./avant-lancement.md). Ce clic ouvrait la fiche avant le 21/12/2026.)

## Ce que voit le joueur

- Ouverture : touche `I`, bouton View / Share de la manette, « Infos » dans [l'avant-lancement](./avant-lancement.md), ou
  « Fiche du jeu » sur la ligne « Ce jeu » ([Le menu sous le hub](./etages-du-hub.md)) : elle s'ouvre alors **par-dessus**
  le menu, et on retrouve le menu où on l'avait laissé en la fermant. La jaquette **monte** à sa place, puis le reste arrive
  en cascade.
- Fermeture (B, `Échap`) : la jaquette redescend un peu en s'effaçant, le reste s'estompe.
- **En fond** : la **bande-annonce** du jeu, avec le son (mode « cinéma » : la lave est cachée pour bien voir la
  vidéo). Sans bande-annonce : l'image du jeu sur la lave, comme avant.
- **À gauche** : la jaquette, « Jouer », puis « Réglages » (les [réglages du jeu](./gerer-la-bibliotheque.md)) et « Jaquette »
  dessous ([boutons sans boîte](./apparence.md#les-boutons-sans-boite)), et la **barre de volume** de la bande-annonce.
- **À droite** :
  - pour tous les jeux : d'où il vient (Steam, Epic…), temps de jeu, dernière partie, taille ;
  - le bouton **« Voir l'extrait »** et l'interrupteur **« Bande-annonce »** ;
  - des pastilles : **âge conseillé** (logo PEGI et ses raisons : violence, langage…), **avis Steam** (« Très
    positives », en vert / jaune / rouge), **joueurs en ligne** maintenant ; **ta note** et la **moyenne de tes amis**
    si le jeu est dans un [carnet](./carnet.md) ;
  - la **fiche** : description, développeur, éditeur, date de sortie, genres, modes de jeu, note Metacritic… ;
  - les **actualités** récentes du jeu (lien vers l'article) ;
  - pour les jeux Steam : les **succès** débloqués ou non, avec leur rareté (« 3,2 % des joueurs »).
- **« Voir l'extrait »** : les infos glissent et s'effacent, la vidéo prend tout l'écran. En bas : une barre de
  lecture (pause, temps, avancer / reculer) et le volume. La flèche en haut ramène les infos.
- **Interrupteur « Bande-annonce »** : coupé, plus aucune vidéo dans les fiches (image et lave à la place). Le choix
  vaut pour toutes les fiches et est gardé dans les paramètres (`showTrailers`). Le volume aussi (`trailerVolume`) : c'est le
  même que Paramètres → Son → « Bandes-annonces ».
- **Manette / flèches** : dans la fiche, les directions se déplacent entre les boutons, la barre de volume
  (gauche / droite = volume), « Voir l'extrait », l'interrupteur et les infos. Elles **ne changent plus de jeu** : on
  change de jeu depuis l'étagère. En mode « Voir l'extrait » : A = pause, gauche / droite = reculer / avancer de 5 s,
  haut / bas = volume, B = retour aux infos. Échap ou B : fermer la fiche.

## Comment ça marche

### Où on cherche la fiche ([gameInfo.ts](../../src/main/gameInfo.ts))

On cherche dans cet ordre et on s'arrête dès qu'on trouve :

```mermaid
flowchart TD
    A{"Jeu Steam ?"} -- oui --> B["Page Steam du jeu<br/>+ succès lus sur le PC"]
    A -- non --> C{"Le même nom<br/>existe sur Steam ?"}
    C -- oui --> D["Page Steam trouvée par le nom<br/>(sans les succès)"]
    C -- non --> E["Wikipédia + Wikidata"]
    B -. "retiré du magasin" .-> E
```

- **Page Steam** ([steamStore.ts](../../src/main/steamStore.ts)) : adresses publiques de Steam, sans clé ni compte.
  On n'envoie que le numéro ou le nom du jeu. Elle donne aussi les **bandes-annonces**.
- **Wikipédia / Wikidata** ([wikiInfo.ts](../../src/main/wikiInfo.ts)) : pour VALORANT, Fortnite, League of
  Legends… Wikidata (la base de données derrière Wikipédia) donne les infos rangées (développeur, genres,
  note…), Wikipédia donne le premier paragraphe de l'article. Pas de bande-annonce pour ces jeux.

Un jeu **pas sur Steam** (Epic, GOG…) qui existe aussi sur Steam sous le même nom reçoit donc la bande-annonce, les
avis, l'âge et les actualités de la version Steam. Les joueurs en ligne sont alors suivis de « sur Steam ».

### Les infos en plus ([steamExtras.ts](../../src/main/steamExtras.ts))

Demandées à part, pour que la fiche s'affiche sans les attendre :

| Info | D'où | Gardée |
| --- | --- | --- |
| Avis et âge (PEGI, ou ESRB… selon le pays du joueur) | `IStoreBrowseService/GetItems` de Steam | 6 h |
| Actualités | `ISteamNews/GetNewsForApp` | 6 h |
| Joueurs en ligne | `GetNumberOfCurrentPlayers` | 5 min (en mémoire) |

### La langue ([appLanguage.ts](../../src/main/appLanguage.ts))

Toutes les demandes à Steam prennent leur langue à **un seul endroit**, celle que le joueur a choisie (voir
[Les langues](./langues.md)). Steam renvoie alors la description, les avis **et la bande-annonce** dans cette langue
quand elle existe (vérifié avec The Witcher 3 et Cyberpunk 2077). Wikipédia aussi, sinon en anglais. Une fiche est
gardée **par langue** : en changer la redemande. Les actualités, elles, restent dans la langue de l'éditeur (Steam ne
les traduit pas).

### La boîte devient la jaquette ([coverHandoff.ts](../../src/renderer/src/components/coverHandoff.ts))

Règle : **une seule jaquette à l'écran**, à chaque image. En ouvrant la fiche (Infos, View), la
boîte de l'étagère vole jusqu'à la place de la jaquette de la fiche et **devient** cette jaquette ; en refermant, elle
y retourne. Comment :

1. **Dans la même image**, la boîte est cachée sur l'étagère (`ShelfScene.setHandoffHidden`) et sa **photo**
   exacte apparaît à sa place (`snapshotSelected` : l'étagère se redessine avec cette boîte seule, la recopie, puis
   se redessine normalement, sans que rien ne se voie). La photo garde la lueur et l'ombre de la carte ;
   [handoffMeasure.ts](../../src/renderer/src/shelf3d/handoffMeasure.ts) lui applique ce qui coupe ou estompe
   l'étagère à l'écran (sa découpe, le fondu de ses bords, le hub assombri ou rapetissé).
2. **Sous la photo**, une copie de la jaquette de la fiche, déformée pour avoir **exactement la perspective de la
   boîte** (elle est un peu tournée) : [quadWarp.ts](../../src/renderer/src/components/quadWarp.ts) calcule la
   [homographie](../glossaire.md#homographie) qui pose ses 4 coins sur ceux de la boîte (une `matrix3d` CSS). Les
   deux images sont l'une sur l'autre au trait près.
3. **Le vol** : les 4 coins vont en ligne droite de ceux de la boîte à ceux de la jaquette de la fiche, avec un
   ressort sans rebond (~0,75 s, il part de l'arrêt et se pose doucement). La photo s'efface en route (il ne reste
   que la copie, qui s'aplatit), l'ombre de la jaquette arrive en route. À l'arrivée, la vraie jaquette apparaît et
   la copie s'en va, dans la même image. La vraie jaquette n'a alors pas d'animation d'arrivée (classe `is-handed`).
4. **Fermeture** : le même chemin à l'envers, depuis la jaquette de la copie de la fiche (`morph.ts`). La photo de
   la boîte est reprise **à chaque image** (`setLiveSnapshot`) : la boîte flotte, la photo la suit, avec
   sa lueur. À l'arrivée, la boîte réapparaît dans la
   même image que la photo s'en va (son éclat attend son passage suivant, le reflet de la souris revient en fondu).

Changement d'avis en plein vol (B juste après View) : le ressort repart de là où il en est, avec sa vitesse. Pas de
vol (la jaquette monte à sa place comme avant, `gd-cover-in`) si la boîte du centre n'est pas ce jeu, dans le mur de
jaquettes, ou avec les animations réduites. **Jouer** dans la fiche la referme : la jaquette retourne sur la boîte,
qui part vers l'écran de chargement (« Installer » et « Reprendre » laissent la fiche ouverte).

Historique (décision [0034](../decisions/0034-la-boite-devient-la-jaquette.md)) : la pirouette (retirée, le raccord
entre la copie et la boîte 3D se voyait), puis la jaquette qui montait à sa place pendant que la boîte restait sur
l'étagère (deux jaquettes), puis une copie à plat en fondu (deux logos décalés pendant le fondu : la boîte est vue
en perspective).

### La bande-annonce ([TrailerBackground.tsx](../../src/renderer/src/components/TrailerBackground.tsx))

- Steam ne donne plus de fichier `.mp4` : seulement de la vidéo en morceaux ([HLS](../glossaire.md#hls-video-en-morceaux)).
  Chromium ne sait pas la lire tout seul, d'où la bibliothèque **hls.js**.
- Elle démarre **en meilleure qualité** : la vitesse de connexion mesurée la fois d'avant est retenue
  (`localStorage`). Connexion lente : hls.js baisse la qualité tout seul. Pas d'Internet ou erreur : pas de vidéo,
  la fiche reprend l'image et la lave.
- Le **son dès le départ** : la fenêtre du hub autorise la lecture sans clic (`autoplayPolicy` dans `hub.ts`). Le
  volume monte en douceur.
- La page autorise les vidéos de `*.steamstatic.com` (ligne `Content-Security-Policy` de `index.html`).

## Pièges et choses à savoir

- **Recherche Steam par nom** : elle ne répond que si on donne un pays (`cc`). On n'accepte qu'un nom
  **identique** (même règle que pour les doublons), pour ne pas afficher la fiche d'un autre jeu.
- **Wikidata** range beaucoup de noms dans la langue `mul` (« plusieurs langues »). Son numéro Steam est parfois
  faux : on ne s'y fie pas.
- **Wikipédia limite** les programmes à 10 demandes par minute s'ils ne donnent pas de moyen de contact (200 sinon).
  C'est pour ça que `httpJson.ts` envoie l'adresse du projet sur GitHub dans le `User-Agent`. Rien sur l'utilisateur.
- Un jeu Steam **jamais lancé** sur ce PC peut ne pas avoir de fichier de succès : Steam les crée au premier lancement.
- **Fermeture en mode cinéma** : l'animation de fermeture travaille sur une **copie** de la fiche, et une copie de
  vidéo est vide (écran noir). On photographie donc l'image en cours de la vidéo juste avant de fermer
  (`grabTrailerFrame`), et le fond noir s'efface en même temps qu'elle.
- **À la fermeture, tout s'efface en partant de l'opacité qu'il a** (`closeFlight`, `GameDetails.tsx`), jamais de 1 :
  l'image de fond de la fiche est très pâle, et repartir de 1 faisait un **éclair de couleur** sur tout l'écran avant de
  s'effacer (vu en refermant la fiche ouverte depuis le menu sous le hub, corrigé le 24/12/2026).
- **hls.js sans « worker »** : `enableWorker: false`, car la sécurité de la page (CSP) interdit les workers.
- L'ancienne adresse des avis (`appreviews`) renvoie maintenant vers l'accueil du magasin : d'où `GetItems`.
- **Volume toujours entre 0 et 1** : Chromium refuse tout autre volume avec une erreur, et une erreur dans un
  composant React efface TOUTE l'interface (écran noir, plus rien ne répond). C'est arrivé : la montée du son
  comparait l'heure de départ (`performance.now()`) à l'heure donnée par `requestAnimationFrame`, qui est celle du
  début de l'image, parfois un peu AVANT le départ. La montée devenait négative (−0,00009), le volume aussi.
  Ça dépendait d'une fraction de milliseconde : la fiche d'un jeu plantait une fois sur deux, au hasard. Le volume
  est maintenant borné entre 0 et 1.
- La « bande-annonce » est la **première vidéo** de la page Steam : pour certains jeux, c'est une vidéo de mise à
  jour plutôt qu'un vrai trailer. Choix assumé : pas de tri.

## Pour aller plus loin

- [L'avant-lancement](./avant-lancement.md) : le résumé du jeu avant de jouer (A, puis A).
- [Temps de jeu](./temps-de-jeu.md) : d'où vient le chiffre affiché.
- [Gérer la bibliothèque](./gerer-la-bibliotheque.md) : les réglages d'un jeu.
- [Paramètres](./parametres.md) : les autres réglages.
