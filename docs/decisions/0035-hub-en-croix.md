# 0035. Le hub en croix : un bandeau en haut, des étages en bas, des tiroirs pour regrouper

- **Date :** 17/12/2026
- **Statut :** Acceptée · complétée par [0068](./0068-menu-sous-le-carrousel-en-lignes.md) (ce qu'il y a dans les étages, et leur
  allure) et par [0075](./0075-un-volet-et-des-pages.md) (le bandeau n'a plus de tiroirs : chaque mot ouvre sa page)
- **Qui :** Isaac

## Contexte

Les étages sous le carrousel ([0032](./0032-hub-en-etages.md)) avaient amélioré le hub, mais la navigation restait
**trop linéaire** : sept étages à descendre l'un après l'autre (Raccourcis, le jeu choisi, Nouveautés, Bibliothèques,
Musique et vocal, Paramètres), et des rangées pleines d'icônes. L'étage Musique alignait Radios, YouTube Music,
Spotify, Deezer, Apple Music, TIDAL, Amazon Music, Discord, Partie vocale, Son… La rangée « Raccourcis » refaisait en
plus ce que les autres étages montraient déjà (Nouveautés, Musique, Jeux de ce PC, Paramètres).

Isaac voulait quelque chose de plus simple, comme le menu d'une console : moins d'icônes, des **sous-catégories**
qu'on atteint au stick sans forcément cliquer, et plus d'**horizontalité**. Le problème : gauche / droite servent
déjà au carrousel. Restait le haut du stick, qui ne faisait rien.

## Décision

Le hub devient une **croix** autour du carrousel :

- **Au milieu**, le carrousel (gauche / droite : les jeux), comme avant.
- **En haut**, un **bandeau** pour « toi et l'appli » : Rechercher, Amis, Son, Paramètres, Plein écran, dans la barre
  du haut. Stick vers le haut : il s'allume, et le tiroir de la case choisie se déroule dessous tout seul. Gauche /
  droite changent de case : c'est l'horizontalité qui manquait.
- **En bas**, quatre étages seulement, pour ce qu'il y a à voir et à jouer : le jeu choisi, Nouveautés,
  Bibliothèques, Musique. Les étages Raccourcis et Paramètres disparaissent (leur contenu est dans le bandeau ou dans
  les autres étages).
- Ce qui se ressemble est rangé dans des **tiroirs** : Jeux gratuits, Actus, Promos Steam ; Ajouter des jeux ; Mes
  applis. Le contenu d'un tiroir se devine sous lui dès qu'on s'y arrête ; **A y entre**, et **bas va toujours à
  l'étage suivant**.

Isaac l'a choisi sur une maquette interactive, avec un seul changement (bas ne doit jamais entrer dans un tiroir).

## Alternatives écartées

- **Bas qui entre dans le tiroir** (la première maquette : sur Nouveautés, bas descendait dans Jeux gratuits) : refusé
  par Isaac, « ça bloque la fluidité ». Pour aller à l'étage du dessous, il fallait traverser chaque tiroir. Dans le
  bandeau, bas descend quand même dans le tiroir : c'est une liste verticale, et il n'y a rien d'autre en dessous que
  les jeux.
- **Garder les étages Raccourcis et Paramètres** : une longue descente, et des tuiles en double (Nouveautés, Musique,
  Jeux de ce PC étaient à la fois dans les Raccourcis et dans leur propre étage).
- **Mettre Amis, Son et Paramètres dans des étages** : ce n'est pas du contenu qu'on parcourt, ce sont des réglages et
  des gens. En haut, comme la barre du haut des consoles, on les trouve sans descendre, et les étages restent courts.
- **Ouvrir chaque groupe dans une fenêtre** (« Jeux gratuits » ouvrirait une fenêtre avec ses jeux) : un geste de plus,
  et on perd de vue l'étage. Le tiroir montre son contenu sans rien ouvrir.
- **Un autre carrousel horizontal à la place de l'étagère** quand on pousse le stick vers le haut : il aurait caché
  les jeux, et deux carrousels l'un sur l'autre se confondent.

## Conséquences

- ✅ Chaque rangée a 3 à 5 tuiles au lieu d'une longue file d'icônes, et on descend 4 étages au lieu de 7.
- ✅ Haut et bas ont chacun un rôle clair depuis le carrousel ; les amis et le son sont à un coup de stick.
- ✅ Le contenu vient toujours des sections de l'accueil (`home/sections.ts`) : floorList.ts et bandList.ts ne font que
  le ranger, rien n'est recopié.
- ⚠️ Un tiroir demande un A pour y entrer : c'est voulu (la descente reste fluide), mais son contenu doit toujours se
  deviner dessous, sinon on ne sait pas qu'il y a quelque chose.
- ⚠️ A dans le tiroir Son change la sortie du son de tout le PC : un test automatique ne doit jamais y appuyer.
- ⚠️ La fenêtre « Musique et vocal » ne s'ouvre plus depuis les étages : ses applis, les radios et YouTube Music y
  sont directement.

## Liens

- Fichiers concernés : `src/renderer/src/floors/` (floorList.ts, HubFloors.tsx, floors.css, bandList.ts,
  HubBand.tsx, band.css), `src/renderer/src/App.tsx`, `src/renderer/src/components/TopBar.tsx`,
  `src/renderer/src/home/sections.ts`
- Page de la doc : [Les étages et le bandeau du hub](../fonctionnalites/etages-du-hub.md)
- Fiche d'avant : [0032 · Des étages sous le carrousel](./0032-hub-en-etages.md)
