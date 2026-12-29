# Carnet de jeux : noter ses jeux, en parler avec ses amis (et avec tout le monde)

**Mots-clés :** carnet, carnet de jeux, Letterboxd, réseau social, note, étoiles, demi-étoile, avis, critique, coup de
cœur, cœur, jeux de chevet, favoris, top 4, journal, à jouer, pile, pile de la honte, wishlist, envies, en cours,
terminé, fini à 100 %, abandonné, humeurs, spoiler, secrets, J'aime, réaction, réactions rapides, GG, Pareil, conseil,
conseiller un jeu, Merci, Activité, fil, fil d'actualité, rail, visage, goûts en commun, compatibilité, désaccord,
trophées, pioche au hasard, Tu en as pensé quoi, partage, Nostr, morceaux, version du carnet, carnet public, Tout le
monde, message durable, pierre tombale, relais, masquer, ajouter en ami, voir le carnet d'un ami, clip, publication, du
nouveau, point sur l'onglet Carnet, sons du carnet, police Sitka, AI slop

**Fichiers :**
[carnet.ts](../../src/shared/carnet.ts) (types et règles communes) ·
[carnetStore.ts](../../src/main/carnet/carnetStore.ts) ·
[friendCarnets.ts](../../src/main/carnet/friendCarnets.ts) ·
[publicCarnet.ts](../../src/main/carnet/publicCarnet.ts) (publier notre carnet public) ·
[publicReader.ts](../../src/main/carnet/publicReader.ts) (lire celui des autres) ·
[givenIndex.ts](../../src/main/carnet/givenIndex.ts) (qui a aimé quoi, toutes sources mêlées) ·
[carnet.ts (main)](../../src/main/carnet/carnet.ts) ·
[friends.ts](../../src/main/social/friends.ts) (la version du carnet dans la présence, les messages `carnet-…`) ·
[nostrLink.ts](../../src/main/social/nostrLink.ts) (les messages durables, « Ne pas fâcher les relais ») ·
[ipc.ts](../../src/main/ipc.ts) · [preload/index.ts](../../src/preload/index.ts) · [ipc.ts (shared)](../../src/shared/ipc.ts) ·
[CarnetPage.tsx](../../src/renderer/src/pages/CarnetPage.tsx) (la page en plein écran, DA principale) ·
[CarnetPanel.tsx](../../src/renderer/src/carnet/CarnetPanel.tsx) (la fenêtre, autres DA) ·
[useCarnetBook.ts](../../src/renderer/src/carnet/useCarnetBook.ts) (ce qui s'y passe) ·
[CarnetSheets.tsx](../../src/renderer/src/carnet/CarnetSheets.tsx) (ce qu'on y voit) ·
[FeedView.tsx](../../src/renderer/src/carnet/FeedView.tsx) (le Fil) ·
[feed.ts](../../src/renderer/src/carnet/feed.ts) (fabriquer le fil, compter les nouveautés) ·
[Post.tsx](../../src/renderer/src/carnet/Post.tsx) (une publication) ·
[Reactions.tsx](../../src/renderer/src/carnet/Reactions.tsx) (J'aime, réactions) ·
[ProfileView.tsx](../../src/renderer/src/carnet/ProfileView.tsx) ·
[Phrases.tsx](../../src/renderer/src/carnet/Phrases.tsx) (les chiffres en phrases) ·
[PileView.tsx](../../src/renderer/src/carnet/PileView.tsx) (À jouer) ·
[ActivityView.tsx](../../src/renderer/src/carnet/ActivityView.tsx) ·
[GameView.tsx](../../src/renderer/src/carnet/GameView.tsx) (la fiche d'un jeu) ·
[ComposeSheet.tsx](../../src/renderer/src/carnet/ComposeSheet.tsx) (« Ton avis ») ·
[PickerSheet.tsx](../../src/renderer/src/carnet/PickerSheet.tsx) (« Noter un jeu ») ·
[RecoSheet.tsx](../../src/renderer/src/carnet/RecoSheet.tsx) (« Conseiller un jeu ») ·
[SmallSheets.tsx](../../src/renderer/src/carnet/SmallSheets.tsx) (petits calques, réglages du carnet) ·
[PublicBits.tsx](../../src/renderer/src/carnet/PublicBits.tsx) (« Rendre ton carnet public ? ») ·
[ClipScreen.tsx](../../src/renderer/src/carnet/ClipScreen.tsx) ·
[ClipPlayer.tsx](../../src/renderer/src/carnet/ClipPlayer.tsx) ·
[Face.tsx](../../src/renderer/src/carnet/Face.tsx) (les visages) ·
[Cover.tsx](../../src/renderer/src/carnet/Cover.tsx) · [glow.ts](../../src/renderer/src/carnet/glow.ts) (la lueur du jeu) ·
[Stars.tsx](../../src/renderer/src/carnet/Stars.tsx) · [carnetIcons.tsx](../../src/renderer/src/carnet/carnetIcons.tsx) ·
[fx.ts](../../src/renderer/src/carnet/fx.ts) (les petits effets) ·
[carnetSounds.ts](../../src/renderer/src/carnet/carnetSounds.ts) (les petits sons) ·
[useStarsFocused.ts](../../src/renderer/src/carnet/useStarsFocused.ts) ·
[carnetBadges.ts](../../src/renderer/src/carnet/carnetBadges.ts) ·
[carnetView.ts](../../src/renderer/src/carnet/carnetView.ts) ·
[useCarnet.ts](../../src/renderer/src/carnet/useCarnet.ts) ·
[carnet.css](../../src/renderer/src/carnet/carnet.css) ·
[PageTabs.tsx](../../src/renderer/src/pages/PageTabs.tsx) (le point « du nouveau ») ·
[App.tsx](../../src/renderer/src/App.tsx) (ouvrir le carnet d'un ami, et en revenir : `carnetBack`) ·
[AppConsole.tsx](../../src/renderer/src/AppConsole.tsx) (la fenêtre du carnet, autres DA) ·
[gameLine.tsx](../../src/renderer/src/floors/gameLine.tsx) (« Mon avis » et « Clips », dans le menu sous le hub) ·
[FriendsRow.tsx](../../src/renderer/src/floors/FriendsRow.tsx) (l'image du dernier jeu du carnet d'un ami) ·
[FriendCard.tsx](../../src/renderer/src/panels/friends/FriendCard.tsx) (« Voir son carnet ») ·
[sections.ts](../../src/renderer/src/home/sections.ts) (la section « Carnet » des autres DA) ·
[dockItems.ts](../../src/renderer/src/pop/dockItems.ts) (Pop) ·
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) (ta note et celle des amis dans la fiche) ·
[uiSounds.ts](../../src/renderer/src/uiSounds.ts) (le volume des sons) ·
[da-classic.css](../../src/renderer/src/theme/da-classic.css) · [da-windows.css](../../src/renderer/src/theme/da-windows.css)

## En une phrase

Un petit **Letterboxd des jeux vidéo**, construit comme un **réseau social** : on note ses jeux (de ½ à 5 étoiles), on
écrit ce qu'on en a pensé, on voit le **fil** de ce que font ses amis, on réagit (« GG », « Pareil ! »), on leur
**conseille** des jeux, et, si on le veut, on rend son carnet **public** pour que tous les joueurs de Gamer Room le
lisent. Sans serveur à nous.

Refait le 20/12/2026 d'après la maquette d'Isaac (`maquettes/carnet/`) : la première version « ne faisait pas réseau
social » et ressemblait à de l'« AI slop » (gros boutons, plein de petites infos écrites partout).

## Ce que voit le joueur

### Où ça se trouve

- **DA principale** : une **page en plein écran**, à gauche des jeux : gâchette **LT** (`Ctrl+←`, ou « Carnet » dans
  la barre du haut), voir [Les pages du hub](./pages-du-hub.md). « Carnet » porte un **point** de la couleur de la
  palette quand il y a du nouveau depuis notre dernière visite.
- **[Menu sous le hub](./etages-du-hub.md)** : sur la ligne du jeu choisi, **« Mon avis »** montre ce qu'on en a écrit et
  ses étoiles, avec les avis des amis dans son tiroir (A mène à la fiche du jeu dans le carnet) ; pas encore noté : « Avis »,
  avec le meilleur avis d'un ami. Jamais un avis qui dévoile l'histoire.
- **Le carnet d'un ami** : dans la page [Amis](./amis-et-partie-vocale.md), **« Voir son carnet »** ouvre directement son profil.
  B (ou « Retour ») le quitte et ramène à cet ami, là d'où l'on venait. Ouvert depuis le menu sur le côté, il ramène aux jeux.
- **DA de test** : une **fenêtre**, ouverte par la section **Carnet** de l'accueil (`home/sections.ts`) ou par le
  bouton « Carnet de jeux » de la barre d'icônes de Pop. Même contenu que la page.
- **La fiche d'un jeu** (Infos) : un badge « ta note » et la moyenne des notes des amis.

### Le rail, à gauche (LB / RB, ou Page↑ / Page↓)

Quatre écrans, comme les onglets d'une appli de réseau social, et le bouton **« Noter un jeu »** (aussi : clic du
stick gauche, `Ctrl+F`).

- **Fil** (celui sur lequel le carnet s'ouvre : c'est ce qui change d'une visite à l'autre). Tout en haut, deux
  onglets : **Amis** et **Tout le monde** (voir « Le carnet public » plus bas). Puis :
  - nos **amis** en rangée de **visages** (un morceau de la jaquette de leur jeu de chevet préféré, `Face.tsx`) ; un
    anneau de la couleur de la palette autour de ceux qui ont du nouveau. Choisir un visage ouvre **son profil**. Pas
    encore d'ami : « Ajouter un ami » mène à la page [Amis](./amis-et-partie-vocale.md) ;
  - les **publications**, de la plus récente à la plus ancienne. Elles ne se ressemblent pas toutes (`Post.tsx`) : un
    long avis en grand, sur la grande image du jeu ; un avis court en citation ; une simple note en une ligne ;
    plusieurs notes d'affilée en rangée de jaquettes ; un clip ; un conseil d'un ami (« Merci ! »). **« Tu es à
    jour »** marque où commence ce qu'on a déjà vu ;
  - à droite : **« Tu en as pensé quoi ? »** (les jeux joués ces 45 derniers jours sans note, à noter d'un geste sur
    les étoiles), nos clips pas encore publiés, et nos amis (en ligne, à quoi ils jouent).
- **Profil** : notre visage, notre pseudo, nos 4 **jeux de chevet**, puis des onglets : **Jeux**, **Journal** (tout
  ce qu'on a noté, commencé, terminé, jour par jour), **Avis**, **Stats** (nos chiffres **racontés en phrases** :
  « Tu notes large : 3,9 étoiles en moyenne », `Phrases.tsx`, puis nos trophées gagnés, en tampons, et le prochain à
  portée). Un badge « Public » si notre carnet l'est.
- **À jouer** : les jeux en cours et notre pile, avec **« Pioche au hasard »**. Sous chaque jeu : l'ami qui nous l'a
  conseillé (« Conseillé par Luca »), ou à défaut les amis qui l'ont adoré.
- **Activité** : ce que les autres ont fait de NOS avis, de nos clips et de nos conseils (« Luca aime ton avis sur
  Hades », « Léa a suivi ton conseil et a commencé Celeste »). Le chiffre à côté compte ce qui est arrivé depuis notre
  dernière visite ; il s'efface un instant après l'ouverture de l'écran.

### Ce qui s'ouvre par-dessus (B revient d'un cran)

- **La fiche d'un jeu** (`GameView.tsx`) : sa grande image, fondue dans le fond, et sa jaquette ; notre note
  (demi-étoiles comprises), le coup de cœur ♥, « Où j'en suis » (À jouer, En cours, Terminé, Fini à 100 %, Abandonné),
  jeu de chevet, **« Conseiller à un ami »** ; notre avis ; ce qu'en pensent nos amis (leurs visages avec leur note,
  puis leurs avis) ; et **« Les autres joueurs »** : les carnets publics qui ont noté ce jeu (leur moyenne, leurs
  visages, leurs avis).
- **Le profil d'un ami**, ou d'un **inconnu au carnet public** : en haut, ce que vous pensez des mêmes jeux, en
  phrases (« Vous êtes d'accord souvent », votre plus gros désaccord) ; puis Jeux, Avis, À jouer. Pour un inconnu :
  **« Ajouter en ami »** (ou « Accepter en ami » s'il nous l'a demandé, « Demande envoyée » sinon) et **« Masquer »**
  (on ne voit plus rien de lui, nulle part).
- **Un clip en grand** ([Les clips](./clips.md)) : haut / bas passent au clip voisin.

### Les calques (au-dessus de tout)

- **« Ton avis »** (`ComposeSheet.tsx`) : comme on écrit un message sur un réseau social. La note et le coup de cœur
  en grand, la zone de texte (1000 caractères ; A dessus à la manette : le [clavier virtuel](./recherche-et-clavier-virtuel.md)),
  puis en petit « Où tu en es », jusqu'à 6 **humeurs** (Chef-d'œuvre, Cosy, Rage de manette…), « Spoilers ? » (l'avis
  est alors caché derrière un voile chez les autres) et **« Publier »**.
- **« Noter un jeu »** : la bibliothèque, les derniers joués d'abord, avec un champ pour chercher.
- **« Conseiller un jeu »** (`RecoSheet.tsx`) : on choisit à qui (sous chaque visage : s'il y a déjà joué), un petit
  mot si on veut (« Tu vas adorer », « Joue-le avec moi »…), puis « Envoyer » : le calque s'envole vers le haut.
- **Les réglages du carnet** (le bouton « … ») : « Mes amis voient mon carnet », « Tout le monde voit mon carnet », et
  « Réafficher les personnes masquées ».

### Les gestes

- **J'aime** (le cœur) sur un avis, une simple note ou un clip : le cœur éclate en petits points (`fx.ts`).
- **Réagir** : la rangée des gestes est remplacée par les **réactions rapides** : « Pareil ! », « Faut que j'essaie »,
  « GG », « Mdr », « Pas d'accord ». La même encore : retirée. Les réactions posées s'affichent en bulles, avec les
  visages de ceux qui les ont dites.
- **+ À jouer** : le jeu d'un autre va dans notre pile.
- Chaque geste a son **petit son** (`carnetSounds.ts`, fabriqué avec `home/synth.ts`, aucun fichier audio) : une note
  par demi-étoile (5 étoiles = la plus haute, avec un anneau de lumière), un « pop » pour J'aime… Ils suivent le réglage
  **« Quand je me déplace dans les menus »** (page [Son](./sortie-du-son.md), ou Paramètres → Son ; « Sons de l'interface »
  dans les DA de test) : coupés là-bas, coupés ici.

### Le style (« pas d'AI slop »)

Les 7 pistes choisies par Isaac dans la maquette : des **visages** au lieu de lettres sur un rond de couleur ; des
**formats** de publication différents ; des **lignes grises** (le verbe « a noté » est tu quand il se voit déjà, dit
quand il apprend quelque chose : « a terminé ») ; les **stats en phrases** ; la **couleur du jeu** (une lueur douce
sous chaque jaquette, prise dans l'image, `glow.ts`) ; des **icônes dessinées** à la main (`carnetIcons.tsx`) ; et la
police **« Revue »** (Sitka, livrée avec Windows) pour les titres et les avis.

## Le carnet public (« Tout le monde »)

Choix fait le 20/12/2026 : [décision 0047](../decisions/0047-carnet-public-sur-nostr.md).

- **Pourquoi** : entre amis, le carnet voyage par messages **éphémères** (voir plus bas) : il faut que les deux PC
  soient allumés en même temps, et on ne voit que ses amis. Un carnet public, lui, reste sur les relais Nostr : ses
  amis le reçoivent même s'ils ne sont jamais connectés en même temps que lui, et tout le monde peut le lire.
- **Éteint au départ.** On l'allume dans les réglages du carnet (« Tout le monde voit mon carnet »), ou depuis l'onglet
  « Tout le monde » (« Rendre public »). Un calque explique avant ce qui sera visible : pseudo, jeux de chevet, notes,
  avis, J'aime et réactions sur les avis publics. Pas les conseils, ni les « Merci ! », ni les clips.
- **Rendre public oblige à partager** avec ses amis ; **arrêter de partager arrête aussi le public**.
- **« Tout le monde »** (dans le Fil) : les derniers avis publics de gens qui ne sont pas nos amis (3 au plus par
  personne). Si notre carnet n'est pas public, l'onglet propose d'abord de le rendre public.
- **Réagir à un inconnu demande d'être public** (sinon personne ne verrait notre réaction) : le calque « Rendre ton
  carnet public ? » s'ouvre.
- Nos J'aime et réactions ne partent en public que sur les avis de **gens publics** : jamais sur l'avis d'un ami qui
  ne montre son carnet qu'à ses amis.
- **Masquer** quelqu'un : on ne voit plus rien de lui, ni dans le fil, ni sur la fiche d'un jeu, ni dans l'Activité.
- Le carnet plus public : chaque fiche est remplacée chez les relais par une **pierre tombale** (`{"gone":true}`),
  qui l'efface.

## Comment ça marche

1. **Notre carnet** (`carnetStore.ts`, `%APPDATA%\Gamer Room\carnet.json`) : une fiche par jeu, le journal (2000
   lignes au plus, une seule par jeu et par jour), les jeux de chevet, nos J'aime et nos réactions, nos **conseils**
   et nos « Merci ! » (300 de chaque au plus), nos **publications** (les clips montrés, 200 au plus), les cases de
   partage et de public, les personnes masquées (500 au plus). Il a une **version** : le moment de son dernier
   changement visible par les amis.
2. **Un jeu est reconnu à son nom** (`carnetKey` = le nom « normalisé » de `gameKey` : sans accents, majuscules ni
   ponctuation). C'est le seul repère commun entre deux PC : le même jeu peut venir de Steam chez l'un et d'Epic chez
   l'autre. Le temps de jeu retenu est celui du moment où l'on a noté (« Noté après 68 h »).
3. **La jaquette** est trouvée par le main (`carnet.ts`) : celle de notre bibliothèque si on a le jeu, sinon celle de
   Steam. Un jeu sans jaquette affiche son nom sur une petite affiche.
4. **Le carnet des amis** (`friendCarnets.ts`, copies dans `carnet-amis.json`,
   [décision 0041](../decisions/0041-carnet-partage-par-les-amis.md)) voyage par les mêmes messages chiffrés que la
   [présence des amis](./amis-et-partie-vocale.md) :
   - dans sa présence (toutes les minutes), chaque ami dit la **version** de son carnet (`cv` ; -1 = il ne le partage
     pas) ;
   - si elle est plus récente que notre copie, on lui demande son carnet (`carnet-get`, pas plus d'une fois toutes
     les 30 s) ;
   - il l'envoie en **morceaux** (`carnet-data`, environ 22 000 caractères chacun, 350 ms d'écart) : un message
     chiffré ne peut pas dépasser 64 Ko ;
   - quand tous les morceaux sont là, sa copie est **remplacée en entier** ; un morceau manquant depuis 60 s : on
     abandonne et on redemandera ;
   - il coupe le partage : il envoie `carnet-off`, et on oublie sa copie. Un ami retiré : sa copie aussi.
   Chacun reçoit la même chose, **sauf les conseils et les « Merci ! »** : un ami ne reçoit que ceux qui lui sont
   adressés. Tout ce qui arrive est vérifié (`sanitizeEntry`, `sanitizeReaction`, `sanitizeReco`…).
5. **J'aime et réactions** ne s'envoient pas à part : ils font partie du carnet de celui qui aime (« j'aime l'avis
   de X sur tel jeu »). `givenIndex.ts` mêle tout ce qu'on sait (nous, les copies des amis, les messages publics) sans
   rien compter deux fois : pour une même personne et un même avis, le plus récent compte.
6. **Notre carnet public** (`publicCarnet.ts`, suivi dans `carnet-public.json`) : chaque fiche part sur les relais
   comme un **message durable** signé (sorte 31418, une par jeu ; le profil : 31419 ; un J'aime ou une réaction :
   31420). Un relais ne garde que le **dernier** message de chaque fiche : renvoyer une fiche la remplace, et une
   pierre tombale l'efface. Après chaque changement, on compare ce qu'on devrait avoir publié à ce qu'on a publié, et
   seul ce qui a changé repart. Une fois par jour, on demande à chaque relais ce qu'il a de nous et on lui renvoie ce
   qui manque (la « réparation » : un relais gratuit peut faire le ménage).
7. **Le carnet public des autres** (`publicReader.ts`, copie dans `carnet-public-cache.json`) : nos amis toutes les
   10 min (seulement ce qui a changé) ; les réactions sur nos avis et ceux de nos amis ; et, à la demande, « Tout le
   monde », la fiche d'un jeu, le profil de quelqu'un. N'importe qui peut écrire sur Nostr : tout est vérifié
   (signature, `sanitizeEntry`, `sanitizePublicProfile`) et borné (300 personnes, 1500 fiches chacune, 20 000
   caractères par message). Une personne sans profil public n'est jamais montrée.
8. **Le carnet d'un ami mêle les deux** : sa copie, et son carnet public s'il est plus récent. Un ami public arrive
   donc même si on n'a jamais été en ligne en même temps que lui.
9. **Le fil** (`feed.ts`) est fabriqué par l'interface à partir de l'état du carnet. Le nombre de **nouveautés**
   (ce que les amis ont noté ou publié, et ce qui est arrivé dans l'Activité, depuis notre dernière visite) sert au
   point de « Carnet » dans la barre du haut, et à la section Carnet des DA de test.
10. **Les petits messages** (« Luca a noté Hades ★★★★½. », « Luca aime ton avis sur Celeste. ») ne s'affichent que si
    le hub est à l'écran et a la main, et jamais à la toute première réception d'un carnet (sinon des dizaines d'un
    coup). Ceux d'inconnus (« quelqu'un aime ton avis ») : seulement si notre carnet est public, 2 au plus d'un coup.
11. **L'interface** (`useCarnet.ts`) garde le dernier état reçu du main et est prévenue à chaque changement
    (`carnetState`).
12. **Deux habillages, un seul contenu** : la page (`pages/CarnetPage.tsx`) et la fenêtre (`CarnetPanel.tsx`) se
    partagent ce qui s'y passe (`useCarnetBook.ts` : l'écran du rail, la pile d'écrans ouverts, les calques, les
    gestes, les touches) et ce qu'on y voit (`CarnetSheets.tsx`). Un changement se vérifie dans les deux.
13. **Tout est dessiné pour un écran de 1080 lignes**, puis agrandi ou réduit d'un bloc (`zoom`) à la place qu'on a.
    La taille est mesurée par `ResizeObserver`, jamais par `getBoundingClientRect` (la page est rétrécie quand une
    fenêtre ou le bandeau s'ouvre).
14. **Ouvert tout droit sur un jeu ou sur un ami** (`CarnetOpen`), « Retour » **sort** du carnet (`direct`, `onExit`), au
    lieu de laisser dans le Fil, qu'on n'a pas demandé. Pour un ami ouvert depuis la page « Amis », `App.tsx` a retenu
    cette page (`carnetBack`) et la rouvre ; changer de page entre-temps l'oublie.

## Pièges et choses à savoir

- **Ne pas fâcher les relais** (`nostrLink.ts`) : `relay.damus.io` refuse plus d'environ 8 messages par minute, puis
  **bloque** celui qui insiste (« banned », vu le 20/12/2026 en essayant le carnet public). D'où : un relais qui dit
  « trop vite » (ou « bloqué ») est laissé tranquille **15 min** ; les messages durables ont un débit par relais (30
  par minute, 4 pour un relais qui a déjà dit « trop vite ») ; un relais sauté est « en retard » et la réparation le
  rattrape dans l'heure. Ceux qui lisent demandent à tous les relais : un seul qui a le message suffit.
- **Les cadres de sélection étaient coupés** (Isaac, 20/12/2026 : le clip, une jaquette de la colonne de droite,
  l'onglet « Amis ») : une zone qui défile (`.ck-scroll`, `.ck-aside`) coupe aussi ce qui dépasse sur ses côtés. Elles
  ont une marge intérieure (`--ck-ring-room`, 24 px) rendue par une marge négative : rien ne bouge à l'écran, mais le
  cadre (7 px autour) a la place d'être dessiné. Et dans Pop, les cartes qui ne grossissent pas au choix sont
  listées dans `da-windows.css`.
- **Les onglets « Amis / Tout le monde » sont descendus un peu** (44 px en haut du fil) : sinon le fondu du haut de
  la zone qui défile les effaçait à moitié.
- **Le public est un choix fort** : n'importe qui peut lire, copier, garder ce qui a été publié, même après la pierre
  tombale (un relais peut l'avoir gardé, quelqu'un peut l'avoir lu avant). Le calque le dit avant d'allumer.
- **N'importe qui peut prendre le pseudo de quelqu'un** sur Nostr : seule la clé (invisible) prouve qui écrit. Un
  inconnu qui s'appelle « Luca » n'est pas notre ami Luca : seuls nos amis ont l'anneau et les droits d'un ami.
- **Les deux PC doivent être allumés en même temps** pour la copie entre amis (messages éphémères) — sauf si l'ami est
  public. D'où la copie gardée sur le disque.
- **Il faut que l'ami ait cette version de Gamer Room** : sinon son carnet n'arrive pas, et un ami d'une version
  d'avant les clips n'envoie pas de publications.
- **Deux jeux au nom très différent sont deux jeux différents** (« The Witcher 3 » et « The Witcher 3: Wild Hunt —
  Remastered ») : pas de rapprochement « à peu près », pour ne jamais mélanger deux jeux.
- **Un clip pas publié ne quitte jamais le PC**, et la vidéo d'un clip publié non plus (seulement son image).
- **La fiche s'enregistre en la quittant**, seulement si on y a touché (`dirty`), ou tout de suite avec « Publier ».
  Une fiche vidée de tout est retirée du carnet.
- **Les touches de la manette** passent toutes par `useCarnetBook.ts` (`handleAction`) : B revient d'un cran (calque,
  puis écran posé, puis rail) ; tout en haut, Haut monte dans le bandeau. Attention en testant au clavier : un Haut de
  trop allume le bandeau, qui prend ensuite les touches (Échap l'éteint).
- **La série** (« 3 semaines d'affilée dans ton carnet ») n'est plus affichée depuis la refonte : `weekStreak` et
  `recentWeeks` restent dans `shared/carnet.ts`.
- Vérifié le 20/12/2026, dans une copie de test (`GAMER_ROOM_PROFILE`) avec de faux relais faits maison et 6 faux
  joueurs : « Tout le monde », la fiche d'un jeu, le profil d'un inconnu, Masquer, Ajouter en ami, rendre public puis
  ne plus l'être (les pierres tombales), un ami public sans copie, et un relais qui dit « trop vite ». Les 4 DA, au
  clavier, sans aucun cadre coupé. Sur les **vrais relais** (avec une identité jetable qui s'efface en 1 h) : les 5
  acceptent nos messages durables et ne gardent que le dernier de chaque fiche. **Pas encore essayé entre deux vrais
  PC.**

## Pour aller plus loin

- Noter le jeu **sans quitter la partie** : « Ta note », dans [Le menu en jeu](./menu-en-jeu.md).
- Idées : des **listes** à soi (« Mes jeux de pluie »), proposer de noter le jeu à la fin d'une partie, répondre à un avis,
  une année en résumé (« Ton année 2026 »).
- Le choix du partage par les amis : [décision 0041](../decisions/0041-carnet-partage-par-les-amis.md) ; celui du
  carnet public : [décision 0047](../decisions/0047-carnet-public-sur-nostr.md).
- Les clips, et pourquoi la vidéo ne part pas chez les amis : [Les clips](./clips.md),
  [décision 0044](../decisions/0044-clips-des-30-dernieres-secondes.md).
- Les amis, la présence et Nostr : [Amis et partie vocale](./amis-et-partie-vocale.md).
