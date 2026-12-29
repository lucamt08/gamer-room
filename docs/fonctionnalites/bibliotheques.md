# Bibliothèques (onglets au-dessus de l'étagère)

**Mots-clés :** onglets, filtres, catégories, collections, Tous les jeux, Joués récemment, Ajoutés récemment,
Les plus joués, Jamais lancés, Oubliés, Installés, Non installés, Petits jeux, Gros jeux, par launcher, LB, RB,
Tab, trier, ranger, Leur ordre, rangée de mots, trait qui glisse, Launchers, groupe qui se déplie, molette sur les onglets,
+ Ajouter un jeu

**Fichiers :**
[libraries.ts](../../src/shared/libraries.ts) ·
[groups.tsx](../../src/renderer/src/panels/settings/groups.tsx) et [OneSetting.tsx](../../src/renderer/src/panels/settings/OneSetting.tsx) (leurs réglages) ·
[LibrarySettings.tsx](../../src/renderer/src/components/LibrarySettings.tsx) (les mêmes, dans la fenêtre des DA de test) ·
[LibrariesRow.tsx](../../src/renderer/src/floors/LibrariesRow.tsx) (leur ligne dans le menu sous le hub) ·
[App.tsx](../../src/renderer/src/App.tsx) ·
[WordTabs.tsx](../../src/renderer/src/components/wordTabs/WordTabs.tsx) ·
[WordRow.ts](../../src/renderer/src/components/wordTabs/WordRow.ts) ·
[rowLayout.ts](../../src/renderer/src/components/wordTabs/rowLayout.ts) ·
[spring.ts](../../src/renderer/src/components/wordTabs/spring.ts) ·
[wordTabs.css](../../src/renderer/src/components/wordTabs/wordTabs.css) ·
[settings.ts](../../src/main/settings.ts) ·
[duplicates.ts](../../src/shared/duplicates.ts) ·
[playtime.ts](../../src/shared/playtime.ts)

## En une phrase

Les bibliothèques sont des **étagères qui ne montrent qu'une partie des jeux** (« Joués récemment », « Steam »,
« Non installés »…). Elles se remplissent toutes seules à partir de ce que Gamer Room sait déjà sur chaque jeu.

## Ce que voit le joueur

- Une **rangée de mots** sous la barre du haut : « Tous les jeux · Joués récemment · Installés · Launchers ». Pas de
  boîte autour : **un seul trait** de couleur, qui glisse sous la bibliothèque affichée
  ([décision 0058](../decisions/0058-haut-du-hub-en-quatre-mots.md)).
- Le **nombre de jeux** ne se voit que sur le mot choisi, ou sous la souris.
- **« Launchers »** : Steam, Epic Games, Battle.net… tiennent dans un seul mot. Il **se déplie** quand la souris s'y
  pose, ou quand on y arrive avec Tab ou LB / RB, puis se replie tout seul. Replié, il laisse sa place au launcher
  affiché : on lit « Steam », pas « Launchers ».
- On change d'onglet avec **LB / RB** (L1 / R1) à la manette, **Tab / Maj+Tab** (ou Page↑ / Page↓) au clavier, la
  **molette** sur la rangée, ou un clic. À la manette, une icône est posée de chaque côté ; à la souris et au clavier,
  aucune touche n'est écrite.
- La rangée commence **là où est le carrousel** : au bord des jaquettes s'il est à gauche, au milieu sinon.
- Au bout de la rangée, à la souris : **« + Ajouter un jeu »**, qui ouvre la fenêtre
  [Ajouter un jeu](./detection-des-jeux-du-pc.md). Un jeu manque ? C'est là qu'on regarde. À la manette, il n'y est pas : LB / RB
  passent d'une bibliothèque à l'autre, ils ne pourraient pas s'arrêter dessus. On y va par Paramètres → Jeux.
- **Les choisir** : Paramètres → Menus → « Les bibliothèques en haut du hub » (allumées, elles se montrent ; il en reste toujours
  une). **Leur ordre** est dessous, dans « Pour les curieux » : gauche et droite changent la place d'une bibliothèque. (Dans
  les DA de test : Paramètres → Bibliothèques, avec les flèches ↑ ↓.)
- La bibliothèque affichée est **retenue** d'une fois sur l'autre.
- Le [menu sous le hub](./etages-du-hub.md) peut avoir sa ligne **Bibliothèques** (à ajouter avec « Personnaliser ») : un éventail
  de jaquettes par bibliothèque affichée (A y mène), puis « Ajouter un jeu ».
- Un onglet vide (ex. « Riot Games » sans aucun jeu Riot) n'est pas affiché. Une seule bibliothèque à montrer : pas de rangée.

## Les bibliothèques possibles

| Bibliothèque | Ce qu'elle montre | Ordre |
| --- | --- | --- |
| **Tous les jeux** | Toute la bibliothèque | Celui de l'étagère |
| **Joués récemment** | Les 20 derniers jeux lancés | Du plus récent au plus ancien |
| Ajoutés récemment | Ajoutés ces 30 derniers jours | Du plus récent au plus ancien |
| Les plus joués | Au moins 1 minute de jeu | Du plus joué au moins joué |
| Jamais lancés | Jamais lancés et sans temps de jeu | — |
| Oubliés | Déjà joués, mais pas depuis plus de 6 mois | Du plus récent au plus ancien |
| **Installés** | Installés sur ce PC | — |
| Non installés | Possédés dans un magasin, pas installés | — |
| Petits jeux / Gros jeux | Moins de 10 Go / plus de 100 Go (taille connue seulement) | — |
| **Steam, Epic Games, Battle.net, Riot Games, GOG, Sans launcher** | Les jeux de chaque origine | — |

En **gras** : celles allumées sur une nouvelle installation (`DEFAULT_LIBRARIES`).

## Comment ça marche

Tout est dans [libraries.ts](../../src/shared/libraries.ts) : la liste `LIBRARIES`, où chaque bibliothèque a un
identifiant (écrit dans `settings.json`), un nom, une description, et une fonction `build` qui choisit ses jeux.

### Les doublons : deux façons de faire

Un même jeu peut être présent plusieurs fois (Rocket League sur Steam **et** sur Epic, voir
[Gérer la bibliothèque](./gerer-la-bibliotheque.md)). Selon la bibliothèque, on ne s'y prend pas pareil :

| Sorte | Exemples | Comment |
| --- | --- | --- |
| **Par exemplaire** (`byCopy`) | Steam, Epic, Installés, Gros jeux | On garde les **exemplaires** qui correspondent, **puis** on regroupe les doublons. La bibliothèque « Epic Games » montre bien l'exemplaire Epic de Rocket League |
| **Par jeu** (`byGame`) | Joués récemment, Les plus joués, Oubliés | On regroupe **d'abord** les doublons, puis on regarde tous les exemplaires ensemble : joué sur Steam **ou** sur Epic = joué |

Le temps de jeu d'un jeu est celui de son exemplaire **le plus joué** : on n'additionne jamais (voir
[Temps de jeu](./temps-de-jeu.md)).

### Changer de bibliothèque ([App.tsx](../../src/renderer/src/App.tsx))

- `visibleLibraries()` donne les onglets à afficher : ceux allumés, dans l'ordre choisi, sans les vides.
  « Tous les jeux » reste toujours s'il n'y a plus rien.
- `showLibrary()` : en changeant d'onglet, on **reste sur le même jeu** s'il est dans la nouvelle bibliothèque, sinon
  on va au premier.
- `goToGame()` : un jeu qu'on vient d'ajouter est absent de « Joués récemment » ; on bascule alors sur la première
  bibliothèque qui le contient.

### La rangée de mots ([wordTabs/](../../src/renderer/src/components/wordTabs/WordTabs.tsx))

Elle ne connaît pas les bibliothèques : elle reçoit une liste de mots et dit lequel on a choisi. On peut donc s'en
servir ailleurs (les catégories du Magasin, par exemple).

| Fichier | Rôle |
| --- | --- |
| [WordTabs.tsx](../../src/renderer/src/components/wordTabs/WordTabs.tsx) | Le composant React : les mots, le groupe, les icônes de la manette |
| [WordRow.ts](../../src/renderer/src/components/wordTabs/WordRow.ts) | Ce qui **bouge** : il déplace les mots et le trait image par image, déplie et replie le groupe, écoute la souris et la molette |
| [rowLayout.ts](../../src/renderer/src/components/wordTabs/rowLayout.ts) | Le **calcul des places**, sans rien dessiner |
| [spring.ts](../../src/renderer/src/components/wordTabs/spring.ts) | Un ressort qui démarre et arrive en douceur, et qu'on peut changer de cible en plein mouvement |
| [wordTabs.css](../../src/renderer/src/components/wordTabs/wordTabs.css) | L'allure : taille des mots, trait (`var(--accent)`), marges de la rangée |

- **Quels mots vont dans « Launchers »** : ceux marqués `grouped` (dans `App.tsx` : les bibliothèques dont l'identifiant
  commence par `origin-`), s'ils sont **au moins trois et se suivent**. L'ordre choisi par le joueur ne change jamais :
  des launchers éparpillés, ou seulement deux, restent des mots comme les autres.
- **Beaucoup de bibliothèques** : les mots se serrent d'abord un peu. Si ça ne suffit pas, la rangée glisse pour garder
  à l'écran ce qu'on regarde, et les mots qui sortent s'effacent.
- **La largeur des mots est mesurée**, jamais écrite dans le code : un nom plus long, une autre langue ou un autre écran
  ne demandent rien de plus.
- **À la souris, le groupe s'ouvre quand elle s'y pose** (80 ms), pas quand elle passe, et attend 320 ms avant de se
  replier. Un clic juste après l'ouverture est ignoré : il visait encore « Launchers », pas le mot qui vient d'arriver dessous.
- **Un mot `extra`** (« + Ajouter un jeu ») est un bouton, pas une bibliothèque : ni la molette ni LB / RB ne s'arrêtent
  dessus, et il disparaît à la manette.

### Ajouter une bibliothèque

1. Une entrée dans `LIBRARIES` ([libraries.ts](../../src/shared/libraries.ts)) : `id`, `label`, `description`, et
   `build` avec `byCopy(...)` ou `byGame(...)`.
2. `keepOrder: true` si son ordre a un sens (date, temps de jeu) : le mur de jaquettes le gardera au lieu de ranger
   de A à Z.
3. Si elle doit être allumée par défaut : l'ajouter à `DEFAULT_LIBRARIES`.

## Pièges et choses à savoir

- ⚠️ **Jamais deux mots l'un sur l'autre.** Un mot n'arrive que quand sa place est **libre** : celui qui part s'efface
  très vite, celui qui traverse a fini de passer (`crossed`, `timeToLeave`). Sans cette règle, en filmant la rangée
  image par image, on voyait « Riot Games » passer sur « Battle.net » quand le groupe se rouvrait.
- **Après avoir modifié `WordRow.ts`, recharger la page** : le rechargement à chaud de Vite garde l'ancienne rangée,
  et on croit que la correction n'a rien changé.
- **Sur le mur de jaquettes, les mots sont plus clairs** (`.grid-open`) : les jaquettes passent derrière eux.
- **Les boutons ont changé** avec les bibliothèques : RB ouvrait le panneau de détails, c'est maintenant le bouton
  **View / Share**. Le bouton View ajoutait un `.exe`, ce qui ne servait à rien sans souris.
- « Joués récemment » utilise la date de dernière partie (`lastPlayedAt`). Elle est notée quand Gamer Room lance le
  jeu, quand le compteur de temps de jeu le voit tourner (Gamer Room ouvert, même près de l'horloge), et pour les jeux
  Steam, d'après Steam. Un jeu lancé pendant que Gamer Room est **complètement fermé** (hors Steam) n'y apparaît pas.
- « Petits jeux » / « Gros jeux » ignorent les jeux dont la taille n'est pas encore connue (calculée en arrière-plan,
  voir [Installations](./installations.md)).

## Pour aller plus loin

- [Mur de jaquettes](./mur-de-jaquettes.md) · [Navigation](./navigation.md) · [Paramètres](./parametres.md)
