# Carnet de jeux : noter ses jeux, écrire ses avis et voir ceux de ses amis

**Mots-clés :** carnet, carnet de jeux, Letterboxd, note, étoiles, demi-étoile, avis, critique, coup de cœur, cœur,
jeux de chevet, favoris, top 4, journal, à jouer, pile, pile de la honte, wishlist, envies, en cours, terminé, fini à
100 %, abandonné, humeurs, spoiler, secrets, J'aime, fil des amis, goûts en commun, compatibilité, désaccord,
trophées, badges, pioche un jeu, hasard, à noter, partage, Nostr, morceaux, version du carnet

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
[FriendsTab.tsx](../../src/renderer/src/carnet/FriendsTab.tsx) ·
[FeedCard.tsx](../../src/renderer/src/carnet/FeedCard.tsx) ·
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
pensé, on garde un journal de ce qu'on a joué, et on voit ce que notent ses amis, sans serveur à nous.

## Ce que voit le joueur

### Où ça se trouve

- **DA principale** : une **page en plein écran**, à gauche des jeux : gâchette **LT** (`Ctrl+←`, ou « Carnet » dans
  la barre du haut). Notre carte à gauche, les 4 onglets en grand à droite : voir
  [Les pages du hub](./pages-du-hub.md). Jusqu'au 19/12/2026, c'était un étage sous le carrousel, qui ouvrait une
  fenêtre. L'étage du jeu choisi garde sa tuile **« Mon avis »** (une étoile), qui mène à cette page, directement
  sur la fiche du jeu ; si on l'a déjà noté, la tuile montre la note.
- **Bandeau du haut** : dans le tiroir **Amis**, une tuile **« Leurs avis »** avec le nombre de nouveautés.
- **DA de test** : une **fenêtre**, ouverte par la section **Carnet** de l'accueil (`home/sections.ts`) ou par le
  bouton « Carnet de jeux » de la barre d'icônes de Pop.
- **La fiche d'un jeu** (Infos) : un badge « ta note » et la moyenne des notes des amis.

### Les quatre onglets (LB / RB, ou Page↑ / Page↓)

- **Mon profil** : son pseudo et la case « Mes amis voient mon carnet » ; ses **4 jeux de chevet** (un coup de cœur y
  va tout seul s'il reste de la place) ; ses chiffres (jeux notés, moyenne, coups de cœur, terminés, avis écrits) ;
  l'**histogramme** de ses notes ; ses humeurs les plus fréquentes ; les avis que les amis ont aimés ; un souvenir
  (« Ta toute première ligne du journal ») ; et **12 trophées** à débloquer (Première critique, Juré, Marathonien,
  Pile de la honte…).
- **Journal** : tout ce qu'on a noté, commencé, terminé ou ajouté à sa pile, jour par jour, rangé par mois.
- **Amis** : la liste des amis (avec le **% de goûts en commun** quand on a noté au moins 3 jeux en commun), puis le
  **fil** de leurs avis, les plus récents d'abord (« Nouveau » depuis notre dernière visite). Sur chaque avis :
  « J'aime », « + À jouer » (dans notre pile) et « Le noter moi aussi » ou « Ma fiche ». Un avis qui dévoile des
  secrets est caché derrière un voile : on choisit de le lire.
  Choisir un ami ouvre **son carnet** : votre compatibilité, les jeux que vous adorez tous les deux, votre plus gros
  désaccord, son profil et tout ce qu'il a noté.
- **À jouer** : **« Pioche un jeu »** tire un jeu au hasard dans sa pile (« Je commence ! » le passe en « En cours »,
  « Aller au jeu » place le carrousel dessus) ; **À noter** : les jeux joués ces 45 derniers jours sans note ; puis
  les jeux en cours, sa pile, et « Noter un jeu » (recherche dans la bibliothèque).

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
   lignes au plus, une seule par jeu et par jour), les jeux de chevet, les « J'aime » donnés, et la case de partage.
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
6. **Les petits messages** (« Luca a noté Hades ★★★★½. », « Luca aime ton avis sur Celeste. ») ne s'affichent que
   si le hub est à l'écran et a la main, et jamais à la toute première réception d'un carnet (sinon des dizaines
   d'un coup).
7. **L'interface** (`useCarnet.ts`) garde le dernier état reçu du main : la page, la fenêtre, les étages et la fiche
   du jeu s'affichent tout de suite, et sont prévenus à chaque changement (`carnetState`).
8. **Deux habillages, un seul contenu** : la page (`pages/CarnetPage.tsx`) et la fenêtre (`CarnetPanel.tsx`) se
   partagent ce qui s'y passe (`useCarnetBook.ts` : l'onglet affiché, la pile d'écrans ouverts, les gestes) et ce
   qu'on y voit (`CarnetSheets.tsx`). Un changement se vérifie dans les deux.

## Pièges et choses à savoir

- **Les deux PC doivent être allumés en même temps** pour qu'un carnet passe (messages éphémères, comme le reste des
  amis). D'où la copie gardée sur le disque : on voit le carnet d'un ami même quand il n'est pas là.
- **Il faut que l'ami ait cette version de Gamer Room** : sinon il reste « Carnet pas encore reçu ».
- **Deux jeux au nom très différent sont deux jeux différents** (« The Witcher 3 » et « The Witcher 3: Wild Hunt —
  Remastered ») : pas de rapprochement « à peu près », pour ne jamais mélanger deux jeux.
- **Ce qui est partagé** : notes, avis, statuts, humeurs, jeux de chevet, J'aime, et le temps de jeu au moment de la
  note. Rien d'autre de la bibliothèque. La case « Mes amis voient mon carnet » coupe tout.
- **Le champ de l'avis est une zone de texte** (`<textarea>`) : le [clavier virtuel](./recherche-et-clavier-virtuel.md)
  l'accepte aussi (il lui faut `tabIndex={0}` pour la manette).
- **Dans la fenêtre, c'est la page qui défile**, pas toute la fenêtre : les onglets en haut et les légendes en bas
  restent en place.
- Vérifié le 18/12/2026 : l'échange entre deux PC simulés (gros carnet de 404 fiches en 23 morceaux, messages abîmés),
  la fenêtre dans les 4 DA avec de fausses données, et dans la vraie appli. **Pas encore essayé entre deux vrais PC.**

## Pour aller plus loin

- Idées : des **listes** à soi (« Mes jeux de pluie »), « Noter ce jeu » dans le menu en jeu à la fin d'une partie,
  répondre à un avis, une année en résumé (« Ton année 2026 »).
- Le choix du partage par les amis : [décision 0041](../decisions/0041-carnet-partage-par-les-amis.md).
- Les amis, la présence et Nostr : [Amis et partie vocale](./amis-et-partie-vocale.md).
