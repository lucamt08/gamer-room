# 0075. Un volet pour ce qui se fait à la volée, une page pour chaque chose

- **Date :** 28/12/2026
- **Statut :** Acceptée · complète [0035](./0035-hub-en-croix.md) (la croix reste ; les tiroirs du bandeau s'en vont),
  [0036](./0036-fenetres-qui-montent-du-bas.md) (dans la DA principale, les fenêtres prennent tout l'écran),
  [0067](./0067-deux-menus-en-jeu-au-choix.md) et [0068](./0068-menu-sous-le-carrousel-en-lignes.md)
- **Qui :** Isaac

## Contexte

Gamer Room avait grandi morceau par morceau, et ça se voyait. Isaac a relevé, en l'utilisant :

- « ça m'affiche un **ancien lecteur audio** […] on a maintenant une nouvelle interface pour ça » ;
- « des menus qui sont accessibles **que par des sous-menus** » : pour ajouter un ami, il fallait aller dans Amis, puis cliquer
  sur Vocal, « ce qui ne fait pas de sens » ;
- le menu en jeu disait de retourner dans le hub pour se connecter à Spotify ou Apple Music ;
- dans le menu sous le carrousel, des lignes qui répètent ce qu'on voit déjà (les bibliothèques sont en haut du hub, les
  nouveautés dans le Magasin), et qui **défilent toutes seules** quand la souris est posée en bas ;
- les fenêtres qui sortent d'un côté ou de l'autre : « c'est pas très clair ».

Rien de tout cela n'était cassé. Mais la même chose avait trois allures selon l'endroit d'où on l'ouvrait.

Avant de toucher à l'appli, tout a été dessiné dans une maquette où l'on clique partout (`maquettes/tout-au-clair`, hors de Git),
refaite trois fois avec ses remarques. C'est la quatrième version qu'il a acceptée.

## Décision

**Deux endroits, deux usages.** C'est l'idée d'Isaac, et tout le reste en découle :

- **Le volet, à gauche** : ce qu'on fait **à la volée**, sans quitter ce qu'on regarde. Revenir au hub, la musique, les amis et le
  vocal, le son, les réglages rapides, quitter. C'est **le même** en jeu et dans le hub, avec le même verre. Il s'ouvre par
  l'appui long sur Xbox / PS, le bouton ☰ (de l'écran ou de la manette) ou la touche `M`.
- **Une page en plein écran pour chaque chose** : dans le hub, chaque mot du bandeau (Musique, Amis, Son, Paramètres) ouvre **sa**
  page. On a de la place, et on a cliqué exactement sur ce qu'on voulait.

Les règles qui vont avec :

- **Les mêmes pages aux deux endroits.** Amis, Son, Paramètres… ne sont écrites qu'une fois (`panels/`). Le volet les montre
  étroites, le hub en grand. Un nouveau réglage arrive donc partout à la fois.
- **Ce qui est dans le volet reste dans le volet.** « Paramètres » y montre les réglages rapides, puis « Tous les paramètres »,
  sans jamais ouvrir la grande page.
- **Jamais deux lignes qui mènent au même endroit.** La sortie du son est écrite sous « Son », elle n'a plus sa ligne à elle.
- **Une page dit tout de suite ce qu'on peut y faire** : « Ajouter un ami » est la première ligne d'« Amis ».
- **On se connecte à sa musique d'où l'on veut**, même en pleine partie : le hub revient, le jeu attend en pause.
- **Le menu sous le hub commence court** : Ce jeu, Musique, Amis. « Personnaliser » y remet le reste (Nouveautés, Bibliothèques, Ce
  PC), et change l'ordre.
- **La souris ne fait jamais défiler ce menu** : il faut la molette ou un clic.
- **« Retour » ramène toujours d'où l'on vient**, sur la ligne d'où l'on était parti.

## Alternatives écartées

- **Un seul volet pour tout** (la deuxième maquette) : le bouton « Paramètres », en haut à **droite**, ouvrait un panneau à
  **gauche**, et Paramètres, Son et Amis ouvraient « le même volet finalement presque ». C'est en l'essayant qu'Isaac a trouvé la
  règle des deux usages.
- **Un volet bleu nuit, uni** : il voulait « l'espèce de flou » du menu en jeu. Dans le hub, le verre est donc une photo du hub,
  floutée, comme en jeu avec la photo du jeu.
- **Garder les tiroirs du bandeau** (ce qui se déroulait en passant dessus) : un troisième endroit, avec une troisième allure, pour
  les mêmes choses.
- **Le choix « volet ou plein écran » pour les fenêtres** (`classicWindowForm`) : deux allures à tenir à jour, pour un réglage que
  personne ne cherche. Tout prend l'écran, comme les pages.
- **La chanson en très grand sur la page Musique** (la troisième maquette) : elle poussait les pochettes et les morceaux hors de
  l'écran. Isaac a demandé « l'entre-deux » : ce qui joue, compact, en haut à gauche ; ses playlists et leurs morceaux dessous.
  La grande vue reste à un clic, sur la pochette.
- **« Paramètres » du volet qui ouvre la grande page** : on perdait ce qu'on était en train de faire, pour changer le volume.
- **Refaire aussi les trois DA de test** : elles sont secondaires. Elles gardent leurs fenêtres, leur panneau à droite et
  leur « Lecteur audio ».

## Conséquences

- ✅ On sait où chercher : le mot écrit en haut, ou le volet. L'ancien lecteur et les anciennes fenêtres n'apparaissent plus dans la
  DA principale.
- ✅ Ajouter un ami, choisir son casque, se connecter à Apple Music : un clic de moins à chaque fois, au moins.
- ✅ Beaucoup moins de code en double : une page, deux largeurs.
- ⚠️ Une page doit tenir dans **deux** largeurs : tout changement dans `panels/` se vérifie dans le volet **et** en plein écran.
- ⚠️ Le volet et le hub sont **deux fenêtres** : ce que l'une change doit être dit à l'autre (`settings:changed`,
  `library:game-updated`…). Oublié, le hub montre l'ancien réglage jusqu'au redémarrage.
- ⚠️ Les DA de test ont leurs propres fenêtres de Paramètres (`components/SettingsPanel.tsx`) : un nouveau réglage s'ajoute aux
  deux endroits s'il compte aussi pour elles.
- ⚠️ Le menu en jeu déjà rangé par un joueur est converti une seule fois : « Partie vocale » et « Amis » deviennent une ligne,
  « Paramètres » arrive (`shared/gameMenu.ts`, `version`).

## Liens

- Fichiers concernés : `src/shared/pages.ts`, `src/shared/hubMenu.ts`, `src/renderer/src/fullpage/`, `src/renderer/src/panels/`,
  `src/renderer/src/floors/`, `src/renderer/src/gamemenu/`, `src/main/gameOverlay.ts`, `src/renderer/src/App.tsx`
- Pages de la doc : [Les pages en plein écran](../fonctionnalites/pages-en-plein-ecran.md) ·
  [Le menu en jeu, et le volet du hub](../fonctionnalites/menu-en-jeu.md) ·
  [Le menu sous le hub et le bandeau](../fonctionnalites/etages-du-hub.md)
- Fiches voisines : [0043, le Magasin et le Carnet en pages](./0043-magasin-et-carnet-en-pages.md) ·
  [0046, les pages sur le fond animé](./0046-pages-sur-le-fond-anime-sans-voile.md) ·
  [0069, le lecteur en jeu, petit d'abord](./0069-lecteur-en-jeu-petit-d-abord.md)
