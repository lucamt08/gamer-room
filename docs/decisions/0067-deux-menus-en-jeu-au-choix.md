# 0067. Deux menus en jeu au choix : « Le volet » et « Un seul trait »

- **Date :** 24/12/2026
- **Statut :** Acceptée · complétée par [0075](./0075-un-volet-et-des-pages.md) (« Le volet » s'ouvre aussi dans le hub, avec les mêmes
  pages)
- **Qui :** Isaac

## Contexte

Le menu de l'appui long (bouton Xbox / PS) avait deux allures dans la DA principale : de grands mots sur un dégradé, ou
un rail d'icônes. Isaac trouvait les grands mots « très joli et minimaliste », mais il lui en manquait : le menu ne
permettait « pas beaucoup de personnalisation et de fonctionnalité ». Il voulait le lecteur de musique « vraiment bien
intégré dedans », et pouvoir choisir ce qu'on y met, « un peu à la manière du petit dock d'Apple ».

Une maquette a montré plusieurs façons de l'afficher. Isaac a adoré « Un seul trait », puis a demandé un deuxième menu,
« plus dans les codes traditionnels de la PS4 ou la PS5 », avec « des boutons clairs, moins minimalistes, qui permettent
d'accéder à toutes les fonctionnalités qu'on veut ».

## Décision

- **Deux menus, pas plus** : « Le volet » (celui de départ) et « Un seul trait » (plus minimaliste), au choix dans
  Paramètres → Apparence → « Menu en jeu ». Ils **remplacent** les grands mots et le rail d'icônes.
- **« Personnaliser », dans le menu lui-même** : ce qu'il y a dedans, l'ordre, la taille des boutons. On voit le résultat
  tout de suite, à côté.
- **Les mêmes données pour les deux** : musique, amis, son, succès… sont lus à un seul endroit (`gamemenu/data/`). Un menu
  n'est qu'une façon de les habiller. Ajouter une chose l'ajoute donc aux deux.
- **Seulement de vraies fonctions** : rien dans le menu n'est là « pour faire joli ».

## Alternatives écartées

- **Garder les deux anciennes allures en plus** : quatre menus à tenir à jour, dont deux qui savent faire moins de choses.
- **Personnaliser dans les Paramètres** : on aurait rangé un menu sans le voir. Les Paramètres ne choisissent donc que
  lequel des deux.
- **Pouvoir retirer « Reprendre » ou « Quitter »** : un joueur se serait retrouvé coincé. Ils restent toujours là, l'un
  en haut, l'autre en bas.
- **Montrer aussi ce qui est vide** (« Succès » d'un jeu qui n'en a pas) : une ligne qui ne sert à rien. Elle apparaît
  quand elle a quelque chose à dire.
- **Le flou en direct derrière le volet** (`backdrop-filter`, comme les fenêtres du hub) : il serait recalculé à chaque
  image pendant que le volet glisse, alors que le jeu a besoin de la carte graphique. La photo du jeu est floutée une
  seule fois.
- **Des transitions CSS pour les grands mouvements** : on change d'avis en plein mouvement dans ce menu (passer vite d'une
  ligne à l'autre). Un ressort garde sa vitesse, une transition la perd, et l'à-coup se voit.
- **Refaire aussi le menu des trois DA de test** : elles sont secondaires. Elles gardent leur panneau de verre à droite.

## Conséquences

- ✅ On met sa musique en pause, on note le jeu ou on coupe son micro sans quitter la partie.
- ✅ Le menu garde la forme que chacun lui a donnée, et chaque menu a sa propre liste.
- ✅ « Gamer Room » est dans le menu : on revient au hub sans connaître l'appui court.
- ⚠️ L'ancien réglage (`classicOverlayLayout`) est oublié : tout le monde commence avec « Le volet ».
- ⚠️ Une nouvelle chose demande deux dessins : sa page dans « Le volet », et ce que devient le trait.
- ⚠️ La fin de la sortie est réglée à deux endroits qui doivent rester d'accord (`gameOverlay.ts` et `motion.ts`).

## Liens

- Fichiers concernés : `src/shared/gameMenu.ts`, `src/renderer/src/gamemenu/`, `src/main/gameOverlay.ts`,
  `src/main/toWindows.ts`
- Pages de la doc : [Le menu en jeu](../fonctionnalites/menu-en-jeu.md) ·
  [Bouton Xbox / PS et menu en jeu](../fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md)
- Fiches voisines : [0055, des boutons sans boîte](./0055-boutons-sans-boite.md) ·
  [0060, la couleur des boutons](./0060-couleur-des-boutons-et-du-fond.md)
