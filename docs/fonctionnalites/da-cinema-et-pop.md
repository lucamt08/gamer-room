# Les DA « Cinéma » et « Pop » (en test)

**Mots-clés :** DA, direction artistique, style du hub, les trois autres styles, changer de style, revenir à l'original, DA de
test, Cinéma, Pop, accueil, bandeau, vignettes, affiche, plein écran, poussières, faisceau, tuiles carrées, jaquette carrée,
logo, image de fond, fond uni, barre d'icônes, dock, boutons ronds, cadre, dégradé, rebond, butée, sons, son de l'interface, tic,
souffle, ambiance, nappe, Web Audio, variante, variant, inspiré des consoles, fond de la DA, fond blanc, fond clair, affiche
floue, salle obscure, rideau, écran de chargement, bandes noires, rond, iris, fenêtres, Lecteur audio, Modifier le jeu, menu à
droite, boutons du haut, manette, allure, look, carte « Installer », jeu qui s'installe

**Fichiers :**
[HomeCinema.tsx](../../src/renderer/src/cinema/HomeCinema.tsx) ·
[CinemaStrip.tsx](../../src/renderer/src/cinema/CinemaStrip.tsx) ·
[CinemaDust.tsx](../../src/renderer/src/cinema/CinemaDust.tsx) ·
[cinema.css](../../src/renderer/src/cinema/cinema.css) ·
[cinemaSounds.ts](../../src/renderer/src/cinema/cinemaSounds.ts) ·
[ambience.ts](../../src/renderer/src/cinema/ambience.ts) ·
[HomePop.tsx](../../src/renderer/src/pop/HomePop.tsx) ·
[PopRow.tsx](../../src/renderer/src/pop/PopRow.tsx) ·
[PopDock.tsx](../../src/renderer/src/pop/PopDock.tsx) ·
[dockItems.ts](../../src/renderer/src/pop/dockItems.ts) ·
[pop.css](../../src/renderer/src/pop/pop.css) ·
[PopCover.tsx](../../src/renderer/src/pop/PopCover.tsx) ·
[popCover.css](../../src/renderer/src/pop/popCover.css) ·
[squareCover.ts](../../src/main/squareCover.ts) ·
[popSounds.ts](../../src/renderer/src/pop/popSounds.ts) ·
[homeProps.ts](../../src/renderer/src/home/homeProps.ts) ·
[hubSounds.ts](../../src/renderer/src/home/hubSounds.ts) ·
[synth.ts](../../src/renderer/src/home/synth.ts) ·
[AppConsole.tsx](../../src/renderer/src/AppConsole.tsx) ·
[main.tsx](../../src/renderer/src/main.tsx) ·
[AppearanceSettings.tsx](../../src/renderer/src/components/AppearanceSettings.tsx) ·
[look.ts](../../src/renderer/src/theme/look.ts) ·
[da-backgrounds.css](../../src/renderer/src/theme/da-backgrounds.css) ·
[da-windows.css](../../src/renderer/src/theme/da-windows.css) ·
[da-surfaces.css](../../src/renderer/src/theme/da-surfaces.css) ·
[da-curtain.css](../../src/renderer/src/theme/da-curtain.css) ·
[da-transitions.css](../../src/renderer/src/theme/da-transitions.css) ·
[DaLoadingScreen.tsx](../../src/renderer/src/components/DaLoadingScreen.tsx) ·
**les fenêtres que ces DA gardent à elles** : [SettingsPanel.tsx](../../src/renderer/src/components/SettingsPanel.tsx) ·
[MediaPanel.tsx](../../src/renderer/src/components/MediaPanel.tsx) ·
[AudioPicker.tsx](../../src/renderer/src/components/AudioPicker.tsx) ·
[GameEditor.tsx](../../src/renderer/src/components/GameEditor.tsx) ·
[OverlayPanel.tsx](../../src/renderer/src/components/OverlayPanel.tsx)

## En une phrase

Deux autres « habillages » du hub, à essayer dans **Paramètres → Allure → « Les trois autres styles »** : **Cinéma** (le jeu
choisi en plein écran, comme une affiche) et **Pop** (fond uni, grandes tuiles, boutons ronds), chacun avec ses
animations, ses sons, ses fonds au choix, ses fenêtres et son écran de chargement.

## Ce que voit le joueur

Les deux DA partent de la [« Nouvelle DA »](./accueil.md) (le troisième de ces styles) : même fiche du jeu, même page « Tous les
jeux », mêmes boutons de manette. Ce qui change : l'accueil, le fond, les animations, les sons, l'allure des fenêtres, et ce
qu'on voit quand on lance ou qu'on quitte un jeu.

### Y aller, et en revenir

- **Y aller** : Paramètres → Allure → « Les trois autres styles », puis un clic sur l'un d'eux. Le hub se recharge **tout de
  suite**.
- **En revenir**, ou passer de l'un à l'autre : Paramètres → Apparence → « Style du hub » → « Gamer Room (original) ». Ici, le
  hub se recharge quand on **ferme** la fenêtre.

### Ce que ces trois DA gardent à elles

La DA principale a des [pages en plein écran](./pages-en-plein-ecran.md) et un [volet](./menu-en-jeu.md). Celles-ci, secondaires,
ont gardé leurs **fenêtres** :

| | Dans ces trois DA | Dans la DA principale |
| --- | --- | --- |
| **Paramètres** | une fenêtre, avec [huit rubriques](./parametres.md#dans-les-trois-da-de-test) | une page |
| **Musique** | la fenêtre « Lecteur audio » ([Musique et vocal](./musique-et-vocal.md)) | la page Musique |
| **Son** | la fenêtre « Son » : le volume, et la sortie (voir [Son](./sortie-du-son.md)) | la page Son |
| **Amis** | la page « Partie vocale » de leur menu à droite | la page Amis |
| **Les réglages d'un jeu** | la fenêtre « Modifier le jeu », avec un bouton « Enregistrer » | la page « Réglages du jeu » |
| **Menu en jeu** (appui long sur Xbox / PS) | un panneau à **droite** | le volet, à **gauche** |
| **Carnet, Magasin** | des fenêtres | des [pages](./pages-du-hub.md), de chaque côté des jeux |

Les autres fenêtres (Rechercher, Ajouter un jeu, Retirer des jeux, Mes manettes, Nouveautés, la jaquette) sont les mêmes que dans
la DA principale, avec l'allure de chaque DA.

### Cinéma

1. **Le jeu choisi prend tout l'écran** (sa grande image), comme une affiche de film.
2. **En haut à gauche**, « Jeux » / « Bibliothèque », puis un **bandeau de petites vignettes carrées**. La vignette du
   jeu choisi est plus grande, dans un fin cadre clair, et le nom du jeu s'écrit à côté. Le jeu choisi reste toujours
   à la même place : c'est le bandeau qui glisse sous lui.
3. **En bas à gauche** : le logo du jeu, une ligne d'infos, le bouton **Jouer** et « ⋯ » (la fiche du jeu).
   **En bas à droite** : une petite carte (temps de jeu, dernière partie).
4. **Changer de jeu se fait en plusieurs temps**, comme un fondu de cinéma : le bandeau glisse d'un coup sec, les
   infos disparaissent, la grande image change en fondu, les infos reviennent, et la petite carte arrive en dernier.
5. **Des poussières de lumière** flottent lentement devant l'image. On les règle dans Paramètres → Apparence → « Poussières de
   lumière » : Animé, Ralenti ou Fixe.
6. **« Bas »** : l'image s'assombrit et les sections montent (les mêmes que la « Nouvelle DA »).
7. **Les sons** sont feutrés : un petit « tss » pour se déplacer, un souffle qui monte pour ouvrir, qui redescend
   pour fermer. Une **nappe d'ambiance** très douce joue sur l'accueil (Paramètres → Apparence → « Ambiance sonore »).

### Pop

1. **Un fond uni**, sans image : une seule couleur (sombre au départ ; blanc, couleur ou dégradé au choix).
2. **Au milieu, une rangée de grandes tuiles carrées** aux coins ronds. Le nom du jeu choisi s'écrit **au-dessus** de
   sa tuile, et un **cadre aux couleurs qui tournent** l'entoure.
   Dans la tuile, **une jaquette carrée** quand SteamGridDB en a une ; sinon **la grande image de fond du jeu**
   recadrée en carré, avec **le logo du jeu** posé dans le bas (ou son nom écrit, s'il n'a pas de logo). La tuile de
   l'écran de chargement montre la même image.
3. Le cadre passe de tuile en tuile ; la rangée ne glisse que quand il arrive au bord, et elle **dépasse un peu avant
   de se poser** (un petit rebond). Au bout de la rangée, on bute : la rangée fait un petit à-coup.
4. **Au bout de la rangée**, un bouton rond : « Tous les jeux ». Il ouvre la page des jeux sur l'onglet « Tous les jeux »
   (et pas sur le dernier onglet regardé, comme le font les autres DA : le bouton porte ce nom, il doit donc y mener).
   Avec peu de jeux, des cases vides complètent la rangée.
5. **Dessous, une barre de boutons ronds** colorés : Nouveautés, Magasin, Carnet de jeux, Rechercher un jeu, Ajouter un jeu,
   Ajouter un jeu (.exe), Retirer des jeux, Partie vocale, Lecteur audio, Sortie du son, Mes manettes, Apparence, Paramètres. Le
   nom du bouton choisi s'écrit dessous. Pendant une partie : Reprendre et Forcer la fermeture arrivent en premier.
6. **Les sons** sont courts et clairs : un « tic » pour se déplacer, une petite note ronde pour ouvrir, un souffle
   grave qui remonte pour revenir.

### Le fond de chaque DA

Dans **Paramètres → Apparence**, la ligne du fond (« Fond de « Cinéma » », « Fond de « Pop » »…) ouvre des cartes : les fonds de
la DA choisie, chacun avec un petit aperçu. Le fond change **tout de suite** derrière la fenêtre, pour le voir en
vrai, et il est enregistré tout seul (voir [Paramètres](./parametres.md#enregistre-tout-seul)).

| DA | Fonds |
| --- | --- |
| Nouvelle DA | **Dégradé** (la couleur des boutons dans les coins ; du bleu avec « Normal ») · **Sombre** (presque noir) |
| Cinéma | **Affiche** (la grande image du jeu, nette) · **Affiche floue** (la jaquette floutée : des couleurs, sans détails) · **Salle obscure** (pas d'image : le noir, un faisceau de lumière et les poussières) |
| Pop | **Sombre** · **Blanc** (textes en foncé) · **Couleur** (celle des boutons ; du bleu avec « Normal ») · **Dégradé** (la même, de claire à profonde) |

Sur les fonds « Couleur » et « Dégradé » de Pop, ce qui était coloré (noms, cadre, ronds de la barre) passe au
clair : sur un fond de la même couleur, on ne le verrait plus.

### Lancer un jeu, le quitter, revenir

Plus de lampe à lave dans ces DA : chacune a sa sortie, son écran de chargement et son retour.

| | Le hub s'en va | L'écran de chargement | Le hub revient |
| --- | --- | --- | --- |
| **Cinéma** | L'interface s'efface, l'affiche avance doucement, **deux bandes noires se referment** | Le noir **s'ouvre par une fente** sur la jaquette floutée et les poussières ; la jaquette et le **titre en grand, en bas à gauche**, un trait de lumière qui va et vient | Les bandes se rouvrent, puis l'interface arrive morceau par morceau (haut, bandeau, infos, carte) |
| **Pop** | Les tuiles « s'en vont » d'un petit saut, **celle du jeu reste** et bondit ; le noir **se referme en rond** sur elle | Le noir **s'ouvre en rond** sur le fond de la DA ; la **tuile du jeu au milieu** dans son cadre qui tourne, son nom au-dessus, **trois points qui sautent** | Le noir se rouvre en rond, les tuiles arrivent en « pop » l'une après l'autre, la barre monte |
| **Nouvelle DA** | L'interface s'efface sur son dégradé | Une fente s'ouvre sur le dégradé : la jaquette au milieu, le titre, une barre aux couleurs de la palette | L'interface revient en fondu |

Les textes (« Lancement du jeu… », « Retour à Gamer Room… »), la barre de mise à jour et les boutons « Afficher le
launcher » / « Annuler » sont les mêmes que dans la DA d'origine. Les [animations de lancement au
choix](./animations-de-lancement.md) (Le trait, Lever de rideau, Le titre) n'existent que dans la DA principale : ici, le
réglage est gardé, mais ne sert pas.

### Les fenêtres

Paramètres, « Modifier le jeu », Rechercher, Son… prennent l'allure de la DA :

- **Cinéma** : sobre et net. Verre sombre presque opaque, coins peu arrondis, titre fin souligné d'un trait, onglets
  **soulignés** (comme « Jeux » / « Bibliothèque »), boutons au fin contour qui deviennent **clairs** quand on les
  choisit (comme le bouton Jouer).
- **Pop** : plein et rond. Panneaux **pleins** (pas de verre), gros arrondis, un liseré aux couleurs de la palette,
  onglet choisi **rempli de couleur**, et un **cadre de couleur détaché** autour du bouton choisi.
- **Nouvelle DA** : le verre d'origine.

**Tout le reste suit aussi la DA**, avec les mêmes idées : le **menu en jeu** (le panneau à droite, et sa page « Partie
vocale »), la **vitrine d'une fenêtre d'un autre programme** (son cadre, sa bande de titre, ses tuiles), la
[carte « Installer »](./installations.md) et les petites questions des magasins, le **cadre de la manette** dans
une fenêtre, le **clavier virtuel**, la carte de la partie vocale, les **notifications** (partie vocale, « Installé, prêt à
jouer »), le **Lecteur audio** (pochette, boutons, playlists) et les cartes de Paramètres → **Comptes**. En Cinéma, ce
qui est choisi devient clair ; en Pop, il est entouré d'un cadre de couleur détaché.

**Un jeu qui s'installe** se voit aussi sur l'accueil : sa vignette dit « 42 % » (« En pause », « En attente »…). Les
couleurs qui montent sur la jaquette, elles, n'existent que dans la DA principale
([Installer un jeu](./installations.md)).

## Les commandes

Les mêmes que la [« Nouvelle DA »](./accueil.md#les-commandes), avec ces différences :

| Où | Manette | Clavier | Effet |
| --- | --- | --- | --- |
| Pop, bout de la rangée | A | Entrée | Sur le bouton rond : ouvrir « Tous les jeux » |
| Pop, rangée | ↓ | ↓ | Descendre dans la barre de boutons ronds (pas de LB / RB : une seule ligne) |
| Rangée (les trois DA) | ↑ | ↑ | Monter sur les **boutons du haut** (rechercher, son, plein écran ; Cinéma : « Jeux », « Bibliothèque » et Paramètres en plus) |
| Boutons du haut | ← → puis A | ← → puis Entrée | Choisir un bouton (on fait le tour) et l'utiliser |
| Boutons du haut | ↓ ou B | ↓ ou Échap | Redescendre à la rangée |
| Cinéma, bandeau | ↓ | ↓ | Descendre sur **Jouer** et « ⋯ » (← → pour passer de l'un à l'autre, A pour valider) |
| Cinéma, Jouer / « ⋯ » | ↓ | ↓ | Descendre aux sections (↑ : remonter au bandeau) |
| Cinéma, bandeau, Jouer / « ⋯ » | Menu ☰ | – | Lancer le jeu directement |

Tous les boutons de l'accueil sont donc atteignables à la manette : aucun n'est réservé à la souris.

## Comment ça marche

- **Un seul fichier pour la logique** : `AppConsole.tsx` reçoit `variant` (`'console'`, `'cinema'` ou `'pop'`) de
  `main.tsx`, qui lit le réglage `homeStyle`. Il choisit l'accueil à afficher (`HOMES`), le fond et les sons
  (`HUB_SOUNDS`). Les trois accueils reçoivent exactement la même chose (`homeProps.ts`).
- **Pas de pages en plein écran ici** : `fullpage/` n'est affiché que par `App.tsx`, le hub de la DA principale. Un morceau
  d'interface commun qui demande une page (`openPage`, [openPage.ts](../../src/renderer/src/panels/openPage.ts)) ouvre alors leur
  menu à droite ; un ami qui appelle l'ouvre directement sur « Partie vocale » (`openVolet(true)`).
- **Chaque DA a son dossier** (`cinema/`, `pop/`) et sa feuille de style, dont toutes les règles commencent par
  `.da-cinema` ou `.da-pop` (classe posée sur le hub) : une DA ne peut pas déborder sur une autre.
- **Pop réutilise la navigation des sections** : sa barre de boutons est une « section » à une seule ligne
  (`dockItems.ts`), et sa rangée compte une case de plus (`rowCount`) pour le bouton « Tous les jeux ».
- **Les sons** (`hubSounds.ts`) ne regardent pas les boutons mais ce qui **change à l'écran** : le cadre a bougé →
  « déplacer » ; quelque chose s'est ouvert (fiche, fenêtre, page) → « ouvrir » ; fermé → « retour » ; un jeu se
  lance → « lancer ». Le même son joue donc à la manette, au clavier et à la souris, et un bouton qui ne fait rien
  reste silencieux. Seule la butée est jouée directement par la navigation.
- **Aucun fichier audio** : chaque son est calculé avec la Web Audio API à partir de deux briques (`synth.ts`) : une
  note (`tone`) et un souffle (`breath`). `cinemaSounds.ts` et `popSounds.ts` les assemblent.
- **Le volume** est celui du « clic » de défilement (Paramètres → Général → Son) ; la case du clic coupe aussi ces
  sons. L'ambiance de Cinéma a son propre interrupteur (réglage `homeAmbience`).
- **L'ambiance** (`ambience.ts`) : quatre notes tenues qui « respirent » et un peu d'air. Elle arrive et repart en
  fondu, et `AppConsole.tsx` la coupe quand le hub n'est plus à l'écran, pendant un jeu, dans la fiche complète
  (bande-annonce) et dans le Lecteur audio.
- **L'« allure »** (`theme/look.ts`) : la DA choisie et son fond, posés en deux classes sur `<html>`
  (`da-pop`, `bg-light`…). Tout le style qui dépend de la DA part de ces deux classes. L'allure est aussi notée
  dans `localStorage` : le **rideau** est une autre fenêtre, qui ne regarde pas les réglages ; il la lit là, et le
  navigateur le prévient quand elle change (évènement `storage`).
  Dans la DA principale s'ajoute la classe de son animation de lancement (`dav-la-…`), et son allure à elle est dans
  `da-classic.css` et `fullpage/windows.css` (voir [Apparence](./apparence.md#la-da-de-la-maquette)) : un changement
  d'un fichier commun (`styles.css`, `Modal.tsx`, `morph.ts`…) se vérifie aussi dans la DA principale.
- **Les fonds** (`da-backgrounds.css`) : chaque fond est rangé dans une variable, `--da-background`, que le hub ET
  le rideau dessinent : ils montrent forcément la même chose. Leur couleur est `--wash`, pas `--accent` : avec « Normal »,
  `--accent` est blanc et donnerait un fond gris ; `--wash` est alors le bleu des amis (voir
  [Les couleurs](./apparence.md#les-couleurs)). Dans Pop, ce qui est choisi prend aussi `--wash`.
- **Le fond blanc de Pop** ne change que deux variables, `--text` et `--muted`, sur ce qui est posé sur le fond
  (l'accueil, la page des jeux, la légende des contrôles) : elles deviennent l'« encre », la couleur sombre de la
  palette. Les fenêtres, elles, ne sont pas touchées : elles restent sombres avec leurs textes clairs.
- **L'écran de chargement** (`DaLoadingScreen.tsx`) écrit les mêmes éléments pour les trois DA (jaquette, nom,
  barre, points, texte, boutons) ; c'est `da-curtain.css` qui les place et les anime selon la DA. Les textes
  viennent de `phaseText` (`LoadingScreen.tsx`) : mêmes mots que la DA d'origine.
- **Les transitions du hub** (`da-transitions.css`) reprennent les trois classes que `AppConsole.tsx` pose déjà
  sur `<html>` (`launching`, `resume-out`, `launch-return`). Les bandes noires de Cinéma et le rond de Pop sont
  deux « faux éléments » (`::before` / `::after`) du hub : rien à ajouter dans le code React.
- **Le rond de Pop** : un fond noir percé d'un trou (`radial-gradient`) dont la taille suit une variable, `--iris`
  (0 = tout noir, 1 = grand ouvert). `AppConsole.tsx` donne au style le milieu de la tuile du jeu (`--iris-x`,
  `--iris-y`) pour que le rond se referme SUR elle.
- **Les fenêtres** (`da-windows.css`) retouchent les règles de base de `styles.css` (`.modal`, `.btn`, `.tabs`,
  champs…) sous `html.da-cinema` et `html.da-pop`.
- **Le reste** (`da-surfaces.css`) fait pareil pour ce qui n'est pas une fenêtre classique : menu en jeu
  (`OverlayPanel.tsx`), vitrine et masque du panneau des fenêtres, carte « Installer », clavier virtuel,
  notifications. Le menu en jeu, le masque et la notification sont d'**autres fenêtres** de l'appli : `look.ts` leur pose les
  mêmes classes (`da-…`), et elles sont prévenues d'un changement par l'évènement `storage`, comme le rideau.
- **Le cadre de la manette** dans une fenêtre d'un autre programme est dessiné par le processus principal
  (`main/highlight.ts`), qui ne voit pas ces classes : il lit les réglages `homeStyle` et `buttonColor`
  (`paletteOf`, `shared/palettes.ts`) à chaque fois qu'il se montre.
- **Le cadre de la vitrine** : sa couleur (`--panel-bezel`) et son arrondi (`--panel-well-radius`) sont deux
  variables, lues par le cadre du hub ET par le masque posé sur la fenêtre : les deux restent identiques.
- **L'arrivée de cette vitrine** est la même dans toutes les DA : la
  [mise au point](../decisions/0063-mise-au-point-des-fenetres.md). Seul le fond change : Cinéma l'assombrit plus, Pop ne le
  floute pas. Dans la DA principale, la carte « Installer » n'a pas de boîte, ses mots sont posés sur le hub flou ; Cinéma et
  Pop lui donnent la leur (`.launcher-card`).
- **La manette** : sur l'accueil, le cadre a quatre « étages » (`HomeZone`, `homeProps.ts`) : les boutons du haut
  (`top`), la rangée (`row`), Jouer et « ⋯ » (`actions`, Cinéma seulement) et le menu du dessous (`sections`).
  `AppConsole.tsx` tient la liste des boutons du haut (`topButtons`), dans l'ordre où chaque accueil les affiche.
- **Les poussières** (`CinemaDust.tsx`) : 70 petits points dessinés sur un `<canvas>`, à la couleur de la palette
  tirée vers le blanc.
- **Le bandeau de Cinéma** décale sa ligne d'un nombre de pixels mesuré sur une « règle » invisible
  (`.cinema-strip-ruler`), parce que les vraies vignettes changent de taille pendant qu'elles s'animent.

## Pourquoi c'est comme ça

- **Inspirées de menus de consoles, pas copiées** : on a repris des **idées** (la disposition, le rythme des
  animations, le caractère des sons), pas les dessins, logos, icônes, polices ni sons de ces consoles, qui
  appartiennent à leurs fabricants. Tout est dessiné et fabriqué pour Gamer Room, aux couleurs de la palette. Voir la
  décision [0024](../decisions/0024-da-inspirees-des-consoles.md).
- **Une seule logique pour trois DA** : recopier `AppConsole.tsx` (plus de 1 500 lignes) pour chaque DA aurait fait
  trois fois le même code à corriger à chaque bug.
- **Elles ont gardé leurs fenêtres** quand la DA principale est passée aux pages en plein écran : elles sont secondaires, les
  refaire aussi aurait doublé le travail. Voir la décision [0075](../decisions/0075-un-volet-et-des-pages.md).
- **Le hub et le rideau se passent la main sur du noir**, dans toutes les DA : deux fenêtres ne peuvent pas montrer
  la même image qui bouge au même instant. On n'a donc changé que l'avant (bandes, rond) et l'après (fente, rond) de
  ce noir, en miroir l'un de l'autre. Voir la décision [0025](../decisions/0025-rideau-et-fond-par-da.md).
- **Le fond blanc de Pop garde des fenêtres sombres** : tout Gamer Room est dessiné pour du sombre (plus de 130
  blancs écrits en dur dans `styles.css`). Un vrai thème clair serait un chantier à part.
- **Le fond se voit tout de suite dans les Paramètres**, comme les couleurs : on choisit en regardant le vrai hub, pas
  une vignette. Changer de DA, par contre, recharge le hub : seulement quand on ferme leur fenêtre des Paramètres.

## Pièges et limites

- **Un nouveau réglage n'arrive pas tout seul ici** : la page Paramètres de la DA principale et leur fenêtre sont deux
  fichiers. S'il compte aussi pour ces DA, il faut l'ajouter aux deux
  ([Ajouter un réglage](./parametres.md#ajouter-un-reglage)).
- **Animation qui revient après un délai** (`.cinema-info`, `.cinema-card`) : `animation-fill-mode: backwards`, jamais
  `both`. Avec `both`, l'animation garde la main sur l'opacité une fois finie, et l'élément ne peut plus s'effacer
  (quand on descend dans les sections, ou quand la fiche s'ouvre).
- **Deux fichiers dont le nom ne diffère que par les majuscules** (`PopDock.tsx` et `popDock.ts`) : Windows les
  confond, TypeScript refuse. D'où `dockItems.ts`.
- **Le cadre de Pop** est un pseudo-élément percé avec `mask-composite` : la tuile ne doit pas avoir
  `overflow: hidden` (le cadre est autour d'elle), c'est son intérieur (`.pop-tile-face`) qui coupe l'image.
- **`--iris` doit être déclarée avec `@property`** (`da-curtain.css`) : sans ça, le navigateur ne sait pas animer
  une variable en douceur, et le rond s'ouvrirait d'un coup.
- **Les `::before` / `::after` de `.app.home-app` sont pris** par les transitions (bandes de Cinéma, rond de Pop) :
  ne pas s'en servir pour autre chose.
- **`--glass-tint` se règle sur les fenêtres** (`.modal`, `.toast`), pas sur `<html>` : sinon tout ce qui est en
  verre sur la page (recherche, boutons de tri) deviendrait opaque aussi.
- **Les styles des DA sont chargés APRÈS `styles.css`** (`main.tsx`) et commencent par `html.da-…` : c'est ce qui
  leur donne le dernier mot sur les règles de base.
- **Tester l'écran de chargement sans lancer de jeu** : poser les classes `launching` puis `launch-return` à la
  main sur `<html>` (outils de développement) rejoue la sortie et le retour du hub.
- Les jaquettes sont en hauteur et les vignettes de Cinéma sont carrées : on n'en montre que le haut (titre et
  visages).
- **Tuiles de Pop : jamais de jaquette coupée.** Avant, l'image en hauteur remplissait le carré, et le haut et le
  bas étaient coupés (titres tronqués). Maintenant, `PopCover.tsx` demande au main une **jaquette carrée**
  (`squareCover.ts` : SteamGridDB, formats 512x512 et 1024x1024). Elle est **téléchargée** dans `covers/` comme les
  autres (affichée tout de suite ensuite, même sans Internet) et retenue dans `square-covers.json`. Pas de carré
  (ou SteamGridDB injoignable) : l'image de fond et le logo de l'accueil (`gameArt.ts`, Steam puis SteamGridDB),
  assombris vers le bas pour que le logo se lise. Essayé avant, puis écarté par Isaac : la jaquette entière au
  milieu sur la même image floutée. Elle ne reste que pour un jeu sans image de fond.
  Le temps de la réponse, la tuile reste vide (au plus 1,2 s), pour ne pas voir l'image changer sous nos yeux.
  Un jeu sans carré est redemandé au bout de 7 jours ; une coupure d'Internet n'est jamais retenue comme « pas de
  carré ».
- **Les « sons de l'interface »** (valider, retour : `uiSounds.ts`) ne sont pas branchés sur l'accueil de ces DA, qui ont les
  leurs. La carte « Installer » et le Carnet y font quand même leurs petits bruits, au volume choisi (`setUiSoundVolume`).
- **Ne suit pas encore la DA** : l'animation d'ouverture de l'appli.
- **Le trou du masque** (`.panel-mask-hole`) ne peut pas être plus arrondi que ce que prévoit le main
  (`RADIUS` dans `panelMask.ts`) : la fenêtre du masque n'existe que sur ses bords et ses quatre coins, un arrondi
  plus grand serait coupé. Plus petit (Cinéma), aucun souci.
- Ces deux DA sont **en test**, comme la « Nouvelle DA » : si une seule est gardée, supprimer les dossiers des autres.
