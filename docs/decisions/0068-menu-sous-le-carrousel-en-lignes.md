# 0068. Le menu sous le carrousel : des lignes toutes différentes, sur un tambour

- **Date :** 24/12/2026
- **Statut :** Acceptée · complète [0032](./0032-hub-en-etages.md) et [0035](./0035-hub-en-croix.md) (la croix, les tiroirs et
  « bas va toujours à la ligne suivante » restent) · complétée par [0075](./0075-un-volet-et-des-pages.md) (trois lignes au
  départ, les autres au choix)
- **Qui :** Isaac

## Contexte

Sous le carrousel, les étages étaient des rangées de tuiles : surtout des **ronds avec une icône** dedans (Modifier, Jaquette,
Mon avis, Lecteur, Radios…). Isaac : « les icônes ronds comme ça font un peu slop AI », et il voulait un menu « agréable et
utile, vraiment utile et beau ». Une icône dit seulement où l'on va ; elle ne montre rien de ce qu'il y a derrière.

Il a essayé neuf visuels dans une maquette (`maquettes/sous-le-carrousel`, hors de Git). Il a adoré « Les rangées », tout en
gardant du menu d'avant l'impression de **rotation** entre les étages, le fait que les lignes **ne se ressemblent pas**
(« polyforme »), et la ligne des Bibliothèques (« simple et efficace et belle »). De là est née la version retenue, « Ton
mélange ».

## Décision

- **Six lignes**, dans l'ordre d'Isaac : Ce jeu, Nouveautés, Amis, Musique, Bibliothèques, Ce PC (et « Jeu en cours » devant,
  pendant une partie).
- **Chaque ligne a sa propre forme**, et chaque élément est dessiné avec **ce qu'il contient vraiment** : l'anneau des succès,
  la pile des copies, les heures jouées en grand, les pochettes et leur disque, le disque dur avec chaque jeu à sa vraie
  taille. Les Bibliothèques gardent leurs éventails.
- **Rien d'inventé** : un élément qui n'a rien à montrer n'est pas là.
- **Les lignes tournent comme sur un tambour**, avec des ressorts : on peut changer d'avis en plein mouvement.
- **Le carrousel se range en une petite pile de jaquettes**, en haut à gauche. Le logo du jeu n'est écrit à côté que sur la
  ligne qui parle de lui.
- **Ce qui se voit déjà se fait tout de suite** (A sur une playlist la lance) ; un tiroir n'existe que quand il y a plusieurs
  choses à choisir.
- **Un trait** sous l'élément choisi, jamais de boîte ([0055](./0055-boutons-sans-boite.md)).

## Alternatives écartées

- **Garder les ronds et changer les icônes** : c'est le rond avec une icône qui faisait « slop », pas le dessin de l'icône.
- **« Les rangées » telles quelles** (la même sorte de carte partout) : toutes les lignes se ressemblaient, et on ne sentait plus
  la rotation. Les autres visuels de la maquette (Le meuble, D'un coup d'œil, Plein cadre…) : Isaac a préféré Les rangées.
- **Le logo du jeu en haut sur toutes les lignes** (première version de la maquette) : il laissait croire que les nouveautés ou la
  musique étaient celles du jeu. Demande d'Isaac.
- **Des idées de la maquette sans donnée derrière** (« Plus que 3 objets », « 82 % de l'histoire », « Joue depuis 40 min », la
  batterie de la manette, « Me prévenir ») : Gamer Room ne le sait pas ou ne sait pas le faire. Une fausse information est pire
  qu'une place vide.
- **Montrer chaque mise à jour en attente comme un téléchargement** : Steam en garde pendant des jours à 0 %, la ligne « Ce PC »
  se remplissait de jauges vides. Elles sont ensemble, dans un seul élément.
- **Des transitions CSS** (comme avant) : interrompue, une transition repart sans sa vitesse. En descendant plusieurs lignes d'un
  coup, le mouvement hésite à chacune. Un ressort, lui, garde son élan : d'où un petit moteur (`motion.ts`), partagé par tout le menu.

## Conséquences

- ✅ On apprend quelque chose sans rien ouvrir : où en sont les succès, quand la partie a été copiée, qui joue à quoi, quelle place
  il reste.
- ✅ Lancer une playlist, copier une partie, inviter un ami, changer la sortie du son : un appui, depuis le menu.
- ✅ Menu immobile = rien à calculer : la boucle des mouvements s'arrête, et une ligne n'est redessinée que si ce qu'elle montre a
  changé.
- ⚠️ Le contenu des étages ne vient plus des sections de l'accueil (`home/sections.ts`) : une nouveauté ajoutée pour les DA de
  test n'arrive plus toute seule ici. C'est le prix de lignes qui ont chacune leur forme.
- ⚠️ Beaucoup de petits fichiers (un par ligne, un par sorte de dessin). Ils sont listés dans la page de la doc.
- ⚠️ A agit pour de vrai : mettre en pause la musique du joueur, changer la sortie du son de tout le PC. Jamais dans un test
  automatique.
- ⚠️ LB / RB ne changent plus de bibliothèque depuis le menu (elles sautent d'un groupe à l'autre dans la ligne) : les onglets des
  bibliothèques n'y sont plus affichés, et les Bibliothèques ont leur ligne.

## Liens

- Fichiers concernés : `src/renderer/src/floors/`, `src/renderer/src/shelf3d/pile.ts`, `src/renderer/src/shelf3d/ShelfScene.ts`,
  `src/main/diskSpace.ts`, `src/main/saves/saves.ts`, `src/renderer/src/App.tsx`
- Page de la doc : [Le menu sous le carrousel et le bandeau](../fonctionnalites/etages-du-hub.md)
- Fiches d'avant : [0032 · Des étages sous le carrousel](./0032-hub-en-etages.md) · [0035 · Le hub en croix](./0035-hub-en-croix.md)
