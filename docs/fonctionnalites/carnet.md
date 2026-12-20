# Carnet de jeux : noter ses jeux, écrire ses avis et voir ceux de ses amis

**Mots-clés :** carnet, carnet de jeux, Letterboxd, note, étoiles, demi-étoile, avis, critique, coup de cœur, cœur,
jeux de chevet, favoris, top 4, journal, à jouer, pile, pile de la honte, wishlist, envies, en cours, terminé, fini à
100 %, abandonné, humeurs, spoiler, secrets, J'aime, fil des amis, goûts en commun, compatibilité, désaccord,
trophées, badges, pioche un jeu, hasard, à noter, partage, Nostr, morceaux, version du carnet, fil, fil d'actualité,
clip, publication, publier, série, semaines d'affilée, du nouveau, point sur l'onglet Carnet

**Fichiers :**
[carnet.ts](../../src/shared/carnet.ts) (types et règles communes) ·
[carnetStore.ts](../../src/main/carnet/carnetStore.ts) ·
[friendCarnets.ts](../../src/main/carnet/friendCarnets.ts) ·
[carnet.ts (main)](../../src/main/carnet/carnet.ts) ·
[friends.ts](../../src/main/social/friends.ts) (la version du carnet dans la présence, les messages `carnet-…`) ·
[ipc.ts](../../src/main/ipc.ts) · [preload/index.ts](../../src/preload/index.ts) · [ipc.ts (shared)](../../src/shared/ipc.ts) ·
[CarnetPage.tsx](../../src/renderer/src/pages/CarnetPage.tsx) (la page en plein écran, DA principale) ·
[CarnetPanel.tsx](../../src/renderer/src/carnet/CarnetPanel.tsx) (la fenêtre, autres DA) ·
[useCarnetBook.ts](../../src/renderer/src/carnet/useCarnetBook.ts) ·
[CarnetSheets.tsx](../../src/renderer/src/carnet/CarnetSheets.tsx) ·
[ProfileTab.tsx](../../src/renderer/src/carnet/ProfileTab.tsx) ·
[ProfileView.tsx](../../src/renderer/src/carnet/ProfileView.tsx) ·
[DiaryTab.tsx](../../src/renderer/src/carnet/DiaryTab.tsx) ·
[FriendsTab.tsx](../../src/renderer/src/carnet/FriendsTab.tsx) (l'onglet « Fil ») ·
[feed.ts](../../src/renderer/src/carnet/feed.ts) (fabriquer le fil, compter les nouveautés) ·
[FeedCard.tsx](../../src/renderer/src/carnet/FeedCard.tsx) ·
[ClipCard.tsx](../../src/renderer/src/carnet/ClipCard.tsx) ·
[ClipScreen.tsx](../../src/renderer/src/carnet/ClipScreen.tsx) ·
[ClipPlayer.tsx](../../src/renderer/src/carnet/ClipPlayer.tsx) ·
[PageTabs.tsx](../../src/renderer/src/pages/PageTabs.tsx) (le point « du nouveau ») ·
[FriendProfile.tsx](../../src/renderer/src/carnet/FriendProfile.tsx) ·
[PileTab.tsx](../../src/renderer/src/carnet/PileTab.tsx) ·
[GamePicker.tsx](../../src/renderer/src/carnet/GamePicker.tsx) ·
[EntryEditor.tsx](../../src/renderer/src/carnet/EntryEditor.tsx) ·
[Stars.tsx](../../src/renderer/src/carnet/Stars.tsx) ·
[carnetBadges.ts](../../src/renderer/src/carnet/carnetBadges.ts) ·
[carnetView.ts](../../src/renderer/src/carnet/carnetView.ts) ·
[useCarnet.ts](../../src/renderer/src/carnet/useCarnet.ts) ·
[carnet.css](../../src/renderer/src/carnet/carnet.css) ·
[App.tsx](../../src/renderer/src/App.tsx) · [AppConsole.tsx](../../src/renderer/src/AppConsole.tsx) (la fenêtre du carnet) ·
[sections.ts](../../src/renderer/src/home/sections.ts) (la section « Carnet ») ·
[floorList.ts](../../src/renderer/src/floors/floorList.ts) (la tuile « Mon avis ») ·
[bandList.ts](../../src/renderer/src/floors/bandList.ts) (« Leurs avis » dans le tiroir Amis) ·
[dockItems.ts](../../src/renderer/src/pop/dockItems.ts) (Pop) ·
[GameDetails.tsx](../../src/renderer/src/components/GameDetails.tsx) (ta note et celle des amis dans la fiche) ·
[da-classic.css](../../src/renderer/src/theme/da-classic.css) · [da-windows.css](../../src/renderer/src/theme/da-windows.css)

## En une phrase

Un petit **Letterboxd des jeux vidéo** dans Gamer Room : on note ses jeux (de ½ à 5 étoiles), on écrit ce qu'on en a
pensé, on garde un journal de ce qu'on a joué, et on voit ce que notent ses amis, sans serveur à nous. Depuis le
19/12/2026, il s'ouvre sur un **fil** (ce que font les amis), et on peut y publier des **[clips](./clips.md)** de
ses parties.

## Ce que voit le joueur

### Où ça se trouve

- **DA principale** : une **page en plein écran**, à gauche des jeux : gâchette **LT** (`Ctrl+←`, ou « Carnet » dans
  la barre du haut). Notre carte à gauche, les 4 onglets en grand à droite : voir
  [Les pages du hub](./pages-du-hub.md). Dans la barre du haut, « Carnet » porte un **point** de la couleur de la
  palette quand il y a du nouveau depuis notre dernière visite. Jusqu'au 19/12/2026, c'était un étage sous le carrousel, qui ouvrait une
  fenêtre. L'étage du jeu choisi garde sa tuile **« Mon avis »** (une étoile), qui mène à cette page, directement
  sur la fiche du jeu ; si on l'a déjà noté, la tuile montre la note.
- **Bandeau du haut** : dans le tiroir **Amis**, une tuile **« Leurs avis »** avec le nombre de nouveautés.
- **DA de test** : une **fenêtre**, ouverte par la section **Carnet** de l'accueil (`home/sections.ts`) ou par le
  bouton « Carnet de jeux » de la barre d'icônes de Pop.
- **La fiche d'un jeu** (Infos) : un badge « ta note » et la moyenne des notes des amis.

### Les quatre onglets (LB / RB, ou Page↑ / Page↓)

- **Fil** (le premier, celui sur lequel le carnet s'ouvre) : c'est ce qui change d'une visite à l'autre, donc ce
  qu'on vient voir. De haut en bas :
  - nos **amis** en rangée, avec le **% de goûts en commun** (quand on a noté au moins 3 jeux en commun) ; un anneau
    de la couleur de la palette et « Du nouveau » autour de ceux qui ont bougé depuis notre dernière visite. Choisir
    un ami ouvre **son carnet** : votre compatibilité, les jeux que vous adorez tous les deux, votre plus gros
    désaccord, son profil et tout ce qu'il a noté ;
  - **« Depuis ta dernière visite »** : les amis qui ont aimé nos avis et nos clips ;
  - **« Tes clips à publier »** : les [clips](./clips.md) enregistrés depuis le menu en jeu, que nous seuls voyons
    tant qu'ils ne sont pas publiés ;
  - le **fil** : ce que les amis ont noté, écrit ou publié, et nos propres clips, du plus récent au plus ancien (60
    lignes au plus), avec l'heure (« il y a 12 min »). Sur chaque ligne : **« J'aime »** (sur un avis, une simple
    note ou un clip), « + À jouer » (dans notre pile) et « Le noter moi aussi » ou « Ma fiche ». Un avis qui dévoile
    des secrets est caché derrière un voile : on choisit de le lire. Un clip s'ouvre en grand.
- **Mon profil** : son pseudo et la case « Mes amis voient mon carnet » ; ses **4 jeux de chevet** (un coup de cœur y
  va tout seul s'il reste de la place) ; ses chiffres (jeux notés, moyenne, coups de cœur, terminés, avis écrits) ;
  l'**histogramme** de ses notes ; ses humeurs les plus fréquentes ; les avis que les amis ont aimés ; un souvenir
  (« Ta toute première ligne du journal ») ; et **12 trophées** à débloquer (Première critique, Juré, Marathonien,
  Pile de la honte…).
- **Journal** : tout ce qu'on a noté, commencé, terminé, ajouté à sa pile ou publié, jour par jour, rangé par mois.
- **À jouer** : **« Pioche un jeu »** tire un jeu au hasard dans sa pile (« Je commence ! » le passe en « En cours »,
  « Aller au jeu » place le carrousel dessus) ; **À noter** : les jeux joués ces 45 derniers jours sans note ; puis
  les jeux en cours, sa pile, et « Noter un jeu » (recherche dans la bibliothèque).

### La série (page de la DA principale)

Sous notre carte, à gauche : **« 3 semaines d'affilée dans ton carnet »**, avec 8 petites cases pour les 8 dernières
semaines. Une semaine compte dès qu'on y a écrit quelque chose (une note, un avis, un clip publié). La semaine en
cours, encore vide, ne casse pas la série : on a jusqu'à dimanche (« note un jeu avant dimanche pour continuer »).

### La fiche d'un jeu (« Mon avis »)

- La note : de ½ à 5 étoiles (gauche / droite à la manette ou au clavier) ; le **coup de cœur** ♥.
- « Où j'en suis » : À jouer, En cours, Terminé, Fini à 100 %, Abandonné.
- Jusqu'à 6 **humeurs** (Chef-d'œuvre, Cosy, Rage de manette, Bonne surprise…).
- L'avis (1000 caractères au plus, au clavier virtuel à la manette), et la case « Mon avis dévoile des secrets ».
- **Pas de bouton « Enregistrer »** : la fiche s'enregistre toute seule quand on la quitte, si on y a touché (comme les
  [Paramètres](./parametres.md), décision 0038). Un petit message en bas le confirme. Une fiche vidée de tout est
  retirée du carnet.
- En bas, ce qu'en pensent les amis qui l'ont noté.

## Comment ça marche

1. **Notre carnet** (`carnetStore.ts`, `%APPDATA%\Gamer Room\carnet.json`) : une fiche par jeu, le journal (2000
   lignes au plus, une seule par jeu et par jour), les jeux de chevet, les « J'aime » donnés, nos **publications**
   (les clips qu'on a choisi de montrer, 200 au plus) et la case de partage.
   Il a une **version** : le moment de son dernier changement visible par les amis.
2. **Un jeu est reconnu à son nom** (`carnetKey` = le nom « normalisé » de `gameKey` : sans accents, majuscules ni
   ponctuation). C'est le seul repère commun entre deux PC : le même jeu peut venir de Steam chez l'un et d'Epic chez
   l'autre. Le temps de jeu retenu est celui du moment où l'on a noté (« Noté après 68 h »).
3. **La jaquette** est trouvée par le main (`carnet.ts`) : celle de notre bibliothèque si on a le jeu, sinon celle de
   Steam (numéro Steam de la fiche). Un jeu sans jaquette affiche son nom sur un fond coloré.
4. **Le carnet des amis** (`friendCarnets.ts`, copies dans `carnet-amis.json`,
   [décision 0041](../decisions/0041-carnet-partage-par-les-amis.md)) voyage par les mêmes messages chiffrés que la
   [présence des amis](./amis-et-partie-vocale.md) (Nostr) :
   - dans sa présence (toutes les minutes), chaque ami dit la **version** de son carnet (`cv` ; -1 = il ne le partage
     pas) ;
   - si elle est plus récente que notre copie, on lui demande son carnet (`carnet-get`, pas plus d'une fois toutes
     les 30 s) ;
   - il l'envoie en **morceaux** (`carnet-data`, environ 22 000 caractères chacun, 350 ms d'écart) : un message
     chiffré ne peut pas dépasser 64 Ko ;
   - quand tous les morceaux sont là, sa copie est **remplacée en entier** (rien à fusionner) ; un morceau manquant
     depuis 60 s : on abandonne et on redemandera ;
   - il coupe le partage : il envoie `carnet-off`, et on oublie sa copie. Un ami retiré : sa copie aussi.
   Tout ce qui arrive est vérifié (`sanitizeEntry`) : textes coupés, notes impossibles retirées, 1500 fiches au plus.
5. **« J'aime »** : on ne l'envoie pas à part, il fait partie de NOTRE carnet (liste « j'aime l'avis de X sur tel
   jeu »). Quand l'ami reçoit notre carnet, il y voit nos J'aime sur ses avis. Les amis communs se voient aussi.
   On peut aimer un avis, une **simple note**, ou un **clip** (sa clé est alors `clip <numéro>`, `postCheerKey`).
6. **Les publications** (`CarnetPost`, [Les clips](./clips.md)) voyagent avec le carnet : le numéro du clip, le jeu,
   quelques mots (200 caractères), sa durée et une **petite image** (320 px). **Pas la vidéo**, bien trop lourde pour
   ces messages : elle reste sur le PC de son auteur. Seules les 20 dernières publications sont envoyées. Une
   publication porte son image : elle prend souvent un morceau à elle seule.
7. **Le fil** ([feed.ts](../../src/renderer/src/carnet/feed.ts)) est fabriqué par l'interface à partir de l'état du
   carnet : les fiches des amis, leurs clips et les nôtres, triés par date. Le nombre de **nouveautés** (ce que les
   amis ont noté ou publié, et les « J'aime » reçus, depuis notre dernière visite du fil) sert à la pastille de
   l'onglet Fil et au point de « Carnet » dans la barre du haut.
8. **La série** (`weekStreak` et `recentWeeks`, dans `shared/carnet.ts`) compte les semaines d'affilée, du lundi au
   dimanche, où le journal a une ligne ou un clip a été publié.
9. **Les petits messages** (« Luca a noté Hades ★★★★½. », « Luca aime ton avis sur Celeste. », « Luca a publié un
   clip de Hades. ») ne s'affichent que si le hub est à l'écran et a la main, et jamais à la toute première réception
   d'un carnet (sinon des dizaines d'un coup).
10. **L'interface** (`useCarnet.ts`) garde le dernier état reçu du main : la page, la fenêtre, les étages et la fiche
    du jeu s'affichent tout de suite, et sont prévenus à chaque changement (`carnetState`).
11. **Deux habillages, un seul contenu** : la page (`pages/CarnetPage.tsx`) et la fenêtre (`CarnetPanel.tsx`) se
   partagent ce qui s'y passe (`useCarnetBook.ts` : l'onglet affiché, la pile d'écrans ouverts, les gestes) et ce
   qu'on y voit (`CarnetSheets.tsx`). Un changement se vérifie dans les deux.

## Pièges et choses à savoir

- **Les deux PC doivent être allumés en même temps** pour qu'un carnet passe (messages éphémères, comme le reste des
  amis). D'où la copie gardée sur le disque : on voit le carnet d'un ami même quand il n'est pas là.
- **Il faut que l'ami ait cette version de Gamer Room** : sinon il reste « Carnet pas encore reçu ».
- **Deux jeux au nom très différent sont deux jeux différents** (« The Witcher 3 » et « The Witcher 3: Wild Hunt —
  Remastered ») : pas de rapprochement « à peu près », pour ne jamais mélanger deux jeux.
- **Ce qui est partagé** : notes, avis, statuts, humeurs, jeux de chevet, J'aime, le temps de jeu au moment de la
  note, et les clips **publiés** (leur image et leurs quelques mots, pas la vidéo). Rien d'autre de la bibliothèque.
  Un clip pas publié ne quitte jamais le PC. La case « Mes amis voient mon carnet » coupe tout.
- **Ce qui arrive d'un ami est toujours vérifié**, les publications aussi (`sanitizePost`) : l'image n'est acceptée
  que si c'est un petit JPEG (16 000 caractères au plus), les textes sont coupés.
- **Un ami qui a une version d'avant les clips** n'envoie pas de publications : sa copie n'en a pas, le fil montre
  seulement ses notes et ses avis.
- **Le carnet s'ouvre sur le Fil**, pas sur « Mon profil » : c'est ce qui change d'une visite à l'autre. Les autres
  onglets (profil, journal, pile) sont à nous et bougent moins.
- **Le champ de l'avis est une zone de texte** (`<textarea>`) : le [clavier virtuel](./recherche-et-clavier-virtuel.md)
  l'accepte aussi (il lui faut `tabIndex={0}` pour la manette).
- **Dans la fenêtre, c'est la page qui défile**, pas toute la fenêtre : les onglets en haut et les légendes en bas
  restent en place.
- Vérifié le 18/12/2026 : l'échange entre deux PC simulés (gros carnet de 404 fiches en 23 morceaux, messages abîmés),
  la fenêtre dans les 4 DA avec de fausses données, et dans la vraie appli. **Pas encore essayé entre deux vrais PC.**
- Le fil et les clips (19/12/2026) : l'enregistrement, la lecture et la publication d'un clip ont été vus dans une
  copie de test, avec la page de la DA principale. **Pas vérifiés à l'écran** : la série, le point « du nouveau »,
  la fenêtre des DA de test, et l'arrivée d'une publication depuis un vrai ami.

## Pour aller plus loin

- Idées : des **listes** à soi (« Mes jeux de pluie »), « Noter ce jeu » dans le menu en jeu à la fin d'une partie,
  répondre à un avis, une année en résumé (« Ton année 2026 »).
- Le choix du partage par les amis : [décision 0041](../decisions/0041-carnet-partage-par-les-amis.md).
- Les clips, et pourquoi la vidéo ne part pas chez les amis : [Les clips](./clips.md),
  [décision 0044](../decisions/0044-clips-des-30-dernieres-secondes.md).
- Les amis, la présence et Nostr : [Amis et partie vocale](./amis-et-partie-vocale.md).
