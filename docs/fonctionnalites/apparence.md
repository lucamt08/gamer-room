# Apparence : lampe à lave, verre et palettes

**Mots-clés :** direction artistique, DA, thème, couleurs, palette, fond, lampe à lave, lave, gouttes, shader,
raymarching, verre, flou, glass, blur, frosted, police, Outfit, Unbounded, boutons, animations, menus qui grandissent, ressort,
fond animé, ralenti, fixe, performances, couleurs du jeu, fond aux couleurs de la jaquette, carte graphique, bulles, ondes, rubans, fils, encre, fluide, aurore,
aurore boréale, cosmos, étoiles, nébuleuse, espace, lucioles, bokeh, pénombre, fond noir, presque noir, sobre, changer de fond, maquette, volet, plein écran,
versions au choix, fenêtres qui montent, horloge, boutons sans boîte, bouton Jouer, trait, soulignement, ligne grise,
bouton qui grossit, bouton qui dépasse, jauge de téléchargement, bouton qui respire, mot qui change, couleur des boutons,
Normal, rôle, couleur par rôle, Turquoise, Orange, pastille, --accent, roles.css, texte illisible, bouton blanc

**Fichiers :**
[palettes.ts](../../src/shared/palettes.ts) ·
[theme.ts](../../src/renderer/src/theme/theme.ts) ·
[roles.css](../../src/renderer/src/theme/roles.css) ·
[ColorChoice.tsx](../../src/renderer/src/components/ColorChoice.tsx) ·
[ColorDots.tsx](../../src/renderer/src/components/ColorDots.tsx) ·
[GameColorsSwatch.tsx](../../src/renderer/src/components/GameColorsSwatch.tsx) ·
[colorChoice.css](../../src/renderer/src/components/colorChoice.css) ·
[colorFills.ts](../../src/renderer/src/components/colorFills.ts) ·
[LavaBackground.tsx](../../src/renderer/src/lava/LavaBackground.tsx) ·
[lavaColors.ts](../../src/renderer/src/lava/lavaColors.ts) ·
[demoColors.ts](../../src/renderer/src/lava/demoColors.ts) ·
[LavaRenderer.ts](../../src/renderer/src/lava/LavaRenderer.ts) ·
[lavaShader.ts](../../src/renderer/src/lava/lavaShader.ts) ·
[backgroundStyles.ts](../../src/renderer/src/lava/backgroundStyles.ts) ·
[shaderCommon.ts](../../src/renderer/src/lava/shaderCommon.ts) ·
[wavesShader.ts](../../src/renderer/src/lava/wavesShader.ts) ·
[inkShader.ts](../../src/renderer/src/lava/inkShader.ts) ·
[auroraShader.ts](../../src/renderer/src/lava/auroraShader.ts) ·
[cosmosShader.ts](../../src/renderer/src/lava/cosmosShader.ts) ·
[firefliesShader.ts](../../src/renderer/src/lava/firefliesShader.ts) ·
[shadeShader.ts](../../src/renderer/src/lava/shadeShader.ts) ·
[backgrounds.ts](../../src/shared/backgrounds.ts) ·
[look.ts](../../src/renderer/src/theme/look.ts) ·
[coverColor.ts](../../src/renderer/src/lava/coverColor.ts) ·
[coverPalette.ts](../../src/renderer/src/lava/coverPalette.ts) ·
[lavaLink.ts](../../src/renderer/src/lava/lavaLink.ts) ·
[morph.ts](../../src/renderer/src/components/morph.ts) ·
[da-classic.css](../../src/renderer/src/theme/da-classic.css) ·
[action-row.css](../../src/renderer/src/theme/action-row.css) ·
[action-words.css](../../src/renderer/src/theme/action-words.css) ·
[in-panel.css](../../src/renderer/src/theme/in-panel.css) ·
[ActionRow.tsx](../../src/renderer/src/components/ActionRow.tsx) ·
[PlayButton.tsx](../../src/renderer/src/components/PlayButton.tsx) ·
[SwapText.tsx](../../src/renderer/src/components/SwapText.tsx) ·
[glassGuard.ts](../../src/renderer/src/theme/glassGuard.ts) ·
[GameFooter.tsx](../../src/renderer/src/components/GameFooter.tsx) ·
[unbounded.woff2](../../src/renderer/src/assets/fonts/unbounded.woff2) ·
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[SettingSlider.tsx](../../src/renderer/src/components/SettingSlider.tsx) ·
[Modal.tsx](../../src/renderer/src/components/Modal.tsx) ·
[AppearanceSettings.tsx](../../src/renderer/src/components/AppearanceSettings.tsx) ·
[styles.css](../../src/renderer/src/styles.css) ·
[main.tsx](../../src/renderer/src/main.tsx)

(Le fond, les fenêtres et le rideau des DA de test ont leurs fichiers à eux : voir
[Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md).)

## En une phrase

Gamer Room a une direction artistique **minimaliste et premium** : un fond sombre où flottent des **gouttes de
lave en 3D**, des fenêtres et des menus en **verre** à travers lesquels on voit la lave floutée, et des fenêtres qui
**montent du bas** de l'écran. Toutes les couleurs viennent de **deux choix** faits dans les Paramètres : celle des
boutons et celle du fond animé.

## Ce que voit le joueur

- **Le fond** : une lampe à lave. Au fond, un **amas de lave incandescente** (juste au-dessus de l'ampoule) ; en
  haut, un **amas plus froid** collé au sommet. De grosses masses de cire, nettes et molles, **naissent de l'amas
  du bas** (la surface gonfle, s'étire, se détache), **montent** lentement et vont **se fondre dans l'amas du haut**,
  à l'infini. Leur forme est irrégulière et change sans arrêt : elles gonflent, se creusent, s'étirent sur le côté,
  fusionnent quand elles se touchent.
- **La lave est la source de lumière** : chaque goutte brille par elle-même, avec un cœur plus chaud et des bords
  plus saturés, et une fine lueur colorée les entoure (sans « nuage » : le fond reste presque noir). Le verre de la
  lampe ajoute sa lueur (bleu-violet pour Braise) en bas de l'écran et sur le bord des gouttes.
- **Pas de sol** : l'étagère flotte devant la lave, sans reflet.
- **On est à l'intérieur de la lampe** : derrière la lave, on voit la paroi de verre cylindrique (un peu plus large
  en bas, comme un vrai vase). Elle reflète l'intérieur de la lampe (l'amas incandescent en bas, l'amas froid en
  haut, et les gouttes), plus fort sur les côtés où on la voit de biais. Tout le reste est presque noir, pour que ce
  qui est lumineux (la lave, ses reflets, les particules) brille davantage. La lueur de l'ampoule éclaire à peine
  le bas de la paroi, et dehors, à travers le verre, on devine quelques lumières floues très faibles. Le liquide est doucement éclairé par l'ampoule, et de minuscules
  particules y montent.
- **La lave réagit doucement**, sans jamais casser le calme :
  - avec « **Couleurs du jeu** » (le choix du départ), elle prend **les couleurs de la jaquette du jeu choisi** (une fois
    arrêté dessus, en glissant doucement, voir
    [Le carrousel et le fond du hub](./carrousel-et-fond.md#le-fond-anime-aux-couleurs-du-jeu)). Avec un **fond fixe**
    (Braise, Océan…), elle garde ses couleurs quel que soit le jeu ;
  - quand on lance un jeu, elle prend les couleurs de la jaquette, s'illumine et accélère, puis **se disperse**
    vers les bords jusqu'au noir (voir [Le rideau](./rideau.md#l-animation-de-lancement-du-hub-au-rideau-sur-du-noir)) ;
  - au retour dans le hub (fin de partie, bouton Xbox / PS), elle arrive embrasée puis se calme en ~1,5 s.
- **Les jeux de l'étagère sont de simples cartes** (la jaquette, aux coins arrondis) ; seule celle du jeu choisi a une
  lueur, aux couleurs de sa jaquette. Le fond ne l'éclaire pas (voir
  [L'étagère 3D](./etagere-3d.md#la-lueur-de-la-carte-choisie)).
- **Les fenêtres et les menus** (Paramètres, Rechercher, Modifier, fiche d'un jeu…) sont en verre teinté et
  légèrement granuleux. On voit la lave floue à travers.
- **Ouvrir une fenêtre** : elle **monte du bas** de l'écran en fondu, et y redescend à la fermeture
  ([décision 0036](../decisions/0036-fenetres-qui-montent-du-bas.md)). En forme « Volet sur le côté », elle arrive
  par la droite. (Dans les trois DA de test, elle naît encore du bouton cliqué : sa « bulle » grandit jusqu'à
  devenir la fenêtre.) Le hub recule un peu derrière, comme sur un iPhone.
- **La fenêtre d'un autre programme** (Steam, Epic, une page web) et la [carte « Installer »](./installations.md) ne montent
  pas : le hub devient flou, et elles deviennent nettes **sur place**, comme un appareil photo qui fait la mise au point
  ([décision 0063](../decisions/0063-mise-au-point-des-fenetres.md)). C'est pareil dans toutes les DA.
- **L'allure choisie dans la maquette** (`maquettes/da-originale/`, voir [La DA de la maquette](#la-da-de-la-maquette)) :
  - les **titres** (logo, nom du jeu, titre des fenêtres, horloge) en **Unbounded**, le reste en Outfit ; le logo
    « GAMER / ROOM » sur deux lignes ;
  - la **barre du haut** discrète : ☰ seul (sans le mot « Menu »), le nombre de jeux caché, l'**horloge** à droite ;
  - les **boutons en texte seul** (sans boîte), avec un trait de la couleur de la palette sous celui qui est choisi
    (voir [Les boutons sans boîte](#les-boutons-sans-boite)) ; les onglets des bibliothèques aussi, avec un trait qui
    glisse sous celui affiché (voir [Bibliothèques](./bibliotheques.md)) ;
  - à la manette, un élément choisi posé sur le fond **grandit** un peu (au lieu d'un anneau) ; une **ligne** dans une
    fenêtre ou un tiroir s'allume sur place, sans grandir ;
  - les **légendes de la manette** petites et pâles ; à la souris et au clavier, aucune touche écrite ;
  - les **fenêtres** : une flèche « retour » à gauche, le titre au milieu, les rubriques en **colonne** à gauche
    (celle ouverte éclairée de la palette), une ligne par réglage (voir [Paramètres](./parametres.md)) ; les cases à
    cocher deviennent des **interrupteurs en relief**, les curseurs se remplissent de la couleur de la palette.
- **Paramètres → Apparence** :
  - le **style du hub** : « Gamer Room (original) » (étagère 3D, lampe à lave), « Nouvelle DA (test) » (accueil
    de console, fond dégradé sans lave, voir [L'accueil](./accueil.md)), « Cinéma (test) » ou « Pop (test) » (voir
    [Les DA « Cinéma » et « Pop »](./da-cinema-et-pop.md)). Le hub se recharge quand on ferme les Paramètres ;
  - avec la DA d'origine, le **carrousel** (en 3D ou à plat, sa place) et ce qu'il y a **derrière lui** : voir
    [Le carrousel et le fond du hub](./carrousel-et-fond.md) ;
  - avec la DA d'origine, l'**animation de lancement** : Le trait, Lever de rideau, Le titre ou L'originale, réglage
    `launchAnimation` (voir [Les animations de lancement](./animations-de-lancement.md)) ;
  - les **couleurs**, sur une page à deux lignes (voir [Les couleurs](#les-couleurs)) : celle des **boutons**
    (« Normal » ou une teinte) et, avec la DA d'origine, celle du **fond animé** (« Couleurs du jeu » ou un fond fixe) ;
  - avec la DA d'origine, le **fond animé**, en cartes avec un aperçu : « Lampe à lave » (celui du départ),
    « Bulles », « Ondes », « Encre », « Aurore », « Cosmos », « Lucioles » ou « Pénombre » (voir
    [Plusieurs fonds animés](#plusieurs-fonds-animes)), réglage `classicBackground` ;
  - le **mouvement du fond** : Animé, Ralenti, ou Fixe (une image immobile, pour les PC moins puissants). Dans la
    DA « Cinéma », ce réglage règle les poussières de lumière ;
  - avec la DA d'origine, les **versions au choix** (Isaac en a gardé deux pour certaines parties dans les
    maquettes) : « **Forme des fenêtres** » = Volet sur le côté (toute la hauteur, à droite) ou Plein écran (comme
    les réglages d'une console), réglage `classicWindowForm` ; « **Menu en jeu** » = Le volet (un panneau à gauche, de
    vrais boutons) ou Un seul trait (plus minimaliste), réglage `gameMenu`, voir [Le menu en jeu](./menu-en-jeu.md) ;
  - Tout se voit **tout de suite** et s'enregistre tout seul (sauf le style du hub, qui attend la fermeture).
- Les polices **Outfit** et **Unbounded** sont rangées dans l'appli (elles marchent sans Internet).

## Comment ça marche

### Qui fait quoi

| Fichier | Rôle |
| --- | --- |
| [palettes.ts](../../src/shared/palettes.ts) | **La liste des couleurs** : les teintes des boutons, les couleurs de « Normal » (une par rôle), les fonds fixes ; `paletteOf()` réunit les deux choix en une « palette » |
| [theme.ts](../../src/renderer/src/theme/theme.ts) | Applique les deux choix : variables CSS (`--accent`, `--c-price`, `--glass-rgb`…), et prévient le fond animé, l'étagère et les autres fenêtres |
| [roles.css](../../src/renderer/src/theme/roles.css) | **Quelle couleur va où** : la liste des endroits de chaque rôle |
| [ColorChoice.tsx](../../src/renderer/src/components/ColorChoice.tsx) | Les deux lignes de couleurs et la ligne d'exemples (Paramètres et premier démarrage) |
| [ColorDots.tsx](../../src/renderer/src/components/ColorDots.tsx) | Une rangée de pastilles et son anneau, qui glisse jusqu'au choix |
| [GameColorsSwatch.tsx](../../src/renderer/src/components/GameColorsSwatch.tsx) | La pastille « Couleurs du jeu » : une bande de jaquettes |
| [LavaBackground.tsx](../../src/renderer/src/lava/LavaBackground.tsx) | Le composant React du fond : reçoit le jeu choisi et le lancement, et donne ses couleurs au moteur |
| [lavaColors.ts](../../src/renderer/src/lava/lavaColors.ts) | Les couleurs du fond animé : celles du fond choisi ou du jeu, jamais trop claires |
| [demoColors.ts](../../src/renderer/src/lava/demoColors.ts) | Premier démarrage : le vrai fond prend les couleurs des jaquettes de la pastille |
| [LavaRenderer.ts](../../src/renderer/src/lava/LavaRenderer.ts) | La boucle d'animation (WebGL2) : tout glisse en douceur, arrêt quand le hub n'est pas à l'écran |
| [lavaShader.ts](../../src/renderer/src/lava/lavaShader.ts) | Le dessin de la lave, exécuté par la carte graphique pour chaque pixel (et sa version « Bulles », sans les amas) |
| [backgrounds.ts](../../src/shared/backgrounds.ts) | Les identifiants des fonds animés et celui du départ (lus aussi par le processus principal, qui remplace un fond inconnu par celui du départ) |
| [backgroundStyles.ts](../../src/renderer/src/lava/backgroundStyles.ts) | **La liste des fonds animés** : nom, phrase d'explication, dessin |
| [shaderCommon.ts](../../src/renderer/src/lava/shaderCommon.ts) | Ce que les nouveaux dessins ont en commun : les informations reçues, la palette, la finition |
| [wavesShader.ts](../../src/renderer/src/lava/wavesShader.ts) | Le dessin « Ondes » : des rubans faits de fils de lumière qui ondulent |
| [inkShader.ts](../../src/renderer/src/lava/inkShader.ts) | Le dessin « Encre » : des volutes en relief qui se mélangent |
| [auroraShader.ts](../../src/renderer/src/lava/auroraShader.ts) | Le dessin « Aurore » : des rideaux de lumière dans un ciel étoilé |
| [cosmosShader.ts](../../src/renderer/src/lava/cosmosShader.ts) | Le dessin « Cosmos » : une nébuleuse et des étoiles qui approchent |
| [firefliesShader.ts](../../src/renderer/src/lava/firefliesShader.ts) | Le dessin « Lucioles » : des points de lumière flous qui flottent |
| [shadeShader.ts](../../src/renderer/src/lava/shadeShader.ts) | Le dessin « Pénombre » : presque noir, avec trois grandes lueurs floues qui dérivent lentement |
| [look.ts](../../src/renderer/src/theme/look.ts) | Retient le fond choisi et prévient le rideau (une autre fenêtre) |
| [coverColor.ts](../../src/renderer/src/lava/coverColor.ts) | La couleur dominante d'une jaquette (teinte du fond, lancement) |
| [coverPalette.ts](../../src/renderer/src/lava/coverPalette.ts) | Les 4 couleurs principales d'une jaquette : le fond animé prend celles du jeu choisi (ou d'une pochette d'album, derrière le [lecteur de musique en plein écran](./lecteur-en-jeu.md)) |
| [lavaLink.ts](../../src/renderer/src/lava/lavaLink.ts) | L'horloge du fond, que l'étagère suit : la carte du jeu choisi flotte au même rythme |
| [morph.ts](../../src/renderer/src/components/morph.ts) | Les fenêtres qui montent du bas (DA principale) ou naissent de leur bouton (DA de test) |
| [da-classic.css](../../src/renderer/src/theme/da-classic.css) | L'allure de la maquette pour la DA principale : titres, boutons, fenêtres en volet ou plein écran, vitrine |
| [styles.css](../../src/renderer/src/styles.css) | Le verre (`.glass`), les boutons, la police, les réglages communs (flou, rayons, courbe d'animation) |
| [glassGuard.ts](../../src/renderer/src/theme/glassGuard.ts) | Le garde-fou du verre, en développement seulement : il écrit « [verre] » dans la console dès qu'un verre ne peut plus flouter |

### Plusieurs fonds animés

La DA d'origine est la **DA principale** de Gamer Room. Son fond n'est plus forcément la lampe à lave : on en choisit
un dans Paramètres → Apparence → « Fond animé ».

| Fond | Ce qu'on voit | Pourquoi il existe |
| --- | --- | --- |
| **Lampe à lave** | Des gouttes de cire montent d'un amas en bas vers un amas en haut | Le fond d'origine |
| **Bulles** | La même cire, sans les deux amas : 8 gouttes entrent par le bas et sortent par le haut | Les amas occupaient toujours le haut et le bas de l'écran |
| **Ondes** | 5 rubans en travers de l'écran, chacun fait de 14 fils de lumière très fins, qui ondulent et se tordent comme de la soie. Ceux du fond sont plus pâles et plus flous | Une autre idée du « fluide », très légère pour la carte graphique |
| **Encre** | Des volutes de couleur qui se mélangent, comme de l'encre dans l'eau, avec du relief : une lumière les éclaire de biais | Un fluide sans aucune forme posée quelque part |
| **Aurore** | Des rideaux de lumière qui ondulent dans le haut de l'écran, comme une aurore boréale : des rayons montent de leur bord, sur un ciel où scintillent des étoiles | De la lumière qui bouge, sans aucune forme solide |
| **Cosmos** | Une nébuleuse qui tourne lentement et des étoiles vers lesquelles on avance. Au lancement d'un jeu, les étoiles s'étirent en traits : le saut dans l'espace | De la profondeur, et le lancement le plus spectaculaire |
| **Lucioles** | Des points de lumière plus ou moins flous ([bokeh](../glossaire.md#bokeh)) qui flottent et montent doucement, en petits groupes | Le plus calme, et le plus léger pour la carte graphique |
| **Pénombre** | Presque noir, sans aucun motif : trois grandes lueurs très floues (plus grandes que la moitié de l'écran, on n'en voit jamais le bord), chacune d'une couleur de la palette, qui dérivent si lentement qu'on les remarque à peine. Au lancement, elles s'allument et remplissent l'écran | Un fond sobre, demandé par Isaac le 20/12/2026 : presque noir, mais pas tout à fait (un fond tout noir était « trop sombre ») ni monotone. Sur le Carnet et le Magasin, il n'est pas adouci ([Les pages du hub](./pages-du-hub.md)) |

L'histoire : le 17/12/2026, Isaac a trouvé que les fonds manquaient de qualité, et que la lampe à lave et « Bulles »
se ressemblaient trop. « Ondes » et « Encre » ont été refaits (avant : de simples rubans flous et une encre plate),
« Bulles » a reçu un reflet doux sur la cire, et trois fonds sont arrivés : Aurore, Cosmos et Lucioles. La lampe à
lave a failli être retirée, puis Isaac l'a gardée telle quelle : c'est le fond d'origine, et toujours celui du
départ.

**Le principe : un fond = seulement un dessin.** Tout ce qui fait « vivre » le fond est commun et reste dans
`LavaRenderer.ts` : les couleurs de la palette, la teinte du jeu choisi, l'embrasement aux couleurs de la
jaquette quand on lance un jeu, la dispersion jusqu'au noir, le passage du hub au rideau. Chaque dessin (un
[shader](../glossaire.md#shader)) reçoit exactement les mêmes informations et décide comment les montrer :

| Information | Ce que le dessin doit en faire |
| --- | --- |
| `T` (le temps) | Bouger. Il accélère tout seul pendant un lancement |
| `E` (énergie, 0 → 1) | Lancement d'un jeu : s'illuminer et envahir l'écran |
| `D` (dispersion, 0 → 1) | Fin du lancement : tout part vers les bords et finit au **noir absolu** |
| `C0` … `C3` | Les 4 couleurs de la palette, ou celles de la jaquette du jeu lancé |

C'est pour ça que l'animation de lancement marche avec n'importe quel fond, et qu'on peut revenir à la lampe à lave
d'un clic : rien d'autre ne change (voir [la fiche 0031](../decisions/0031-fonds-animes-interchangeables.md)).

**Ajouter un fond** : écrire son dessin (copier `auroraShader.ts` ou `firefliesShader.ts`, les plus simples, qui
commencent par `SHADER_HEAD` et finissent par `finish()`), ajouter son identifiant à `CLASSIC_BACKGROUNDS` dans
`shared/backgrounds.ts`, l'ajouter à la liste de `backgroundStyles.ts`, et dessiner son petit aperçu dans
`theme/da-windows.css` (classe `look-preview-classic-<id>`). Puis le regarder au repos, au lancement (`E` à 1 : il
doit envahir l'écran) et à la fin du lancement (`D` à 1 : noir absolu).

**Le rideau suit.** Le rideau est une autre fenêtre : il apprend le fond choisi comme il apprend la DA,
par `theme/look.ts` (le fond est noté dans le `localStorage`), et les couleurs par `theme/theme.ts`, de la même façon. Le hub et le rideau ont donc toujours le même dessin.

Dans le code, « lave » (`LavaBackground`, `lavaLink`…) veut maintenant dire « le fond animé », quel qu'il soit : les
noms n'ont pas été changés pour ne pas toucher à tout ce qui s'en sert.

### La lave en 3D (raymarching)

Pour chaque pixel, la carte graphique lance un rayon depuis la caméra et avance pas à pas jusqu'à toucher une goutte
(voir [Raymarching](../glossaire.md#raymarching)). Chaque goutte est décrite par une formule qui donne sa distance :

1. **6 gouttes, chacune faite de 3 « lobes »** (des boules de cire) : chaque lobe tourne lentement autour du centre
   de sa goutte, s'en éloigne et s'en rapproche, gonfle et dégonfle. Les lobes d'une goutte fusionnent fort entre
   eux (« smooth min ») : on voit une seule masse molle et irrégulière, jamais une simple sphère.
2. **Les deux amas** (`pools` dans le shader) : deux couches de cire, en bas et en haut, dont la surface ondule.
   Leur épaisseur est limitée vers l'avant et l'arrière (|z| < 1.1) : ce sont des masses, pas un sol.
3. **Les gouttes montent seulement** (`center`) : leur hauteur va de l'intérieur de l'amas du bas à l'intérieur de
   celui du haut (`SPAN`), puis recommence (`mod`). Le saut se fait caché dans la masse : invisible. La fusion
   goutte ↔ amas (`POOL_K`) donne le col qui s'étire quand une goutte se détache, ou qui se forme quand elle arrive.
   Deux gouttes qui se rencontrent fusionnent aussi.
4. **L'espace est tordu** (`warp`) : la surface ondule et se tord lentement, comme de la cire dans un liquide.
   Chaque goutte en plus coûte du calcul à la carte graphique : en ajouter avec prudence.
5. **La lumière, comme dans une vraie lampe** : toute la cire est la même matière, et c'est l'**ampoule**, fixe,
   en bas au centre, qui la chauffe et l'éclaire. Une goutte proche de l'ampoule prend la couleur la plus chaude de
   la palette et brille fort (son centre devient presque blanc). En montant, elle se refroidit : couleurs plus
   froides et plus sombres. **La couleur dépend donc de la position de la goutte**, jamais de « quelle goutte
   c'est ». Le côté tourné vers l'ampoule est plus éclairé, et une fine lueur entoure les gouttes. La lueur du verre
   (`lampGlow`) colore le bas de l'écran et le bord des gouttes. Enfin, un grain très fin évite les bandes de
   couleur dans le noir.
6. **Le verre de la lampe** (`glassWall`) : un vrai cylindre en 3D autour de la caméra (`GLASS_R`, évasé vers le
   bas avec `GLASS_TAPER`). Pour chaque pixel du fond, on calcule où le rayon touche la paroi, puis :
   le reflet de l'intérieur (plus fort de biais : effet de Fresnel), le **vrai reflet des gouttes** (`reflectLava` :
   un second rayon lancé depuis le verre, seulement sur les côtés où le verre reflète assez, pour la fluidité),
   la lueur de l'ampoule en bas, de très légères
   imperfections du verre, et des lumières floues dehors. Les amas ne sont pas reflétés précisément : ce sont des
   couches plates qui, vues de derrière, faisaient des « murs » étranges. Deux couches de particules montent dans le liquide
   (chaque colonne à sa vitesse, en ondulant un peu), plus brillantes près de l'ampoule.
   Essais écartés : des bandes peintes à plat sur les bords (« pas assez poussé »), de fines bandes verticales
   de lumière (« juste des traits »), puis des fenêtres de la pièce reflétées dans le verre (retirées à la demande
   de Luca : le fond doit rester presque noir pour laisser briller la lave).
   Des imperfections trop fortes transformaient les reflets en zigzags : les garder très faibles.

**Essais écartés** (pour ne pas les refaire) : la lave qui glissait sur le côté quand on fait défiler l'étagère
(ça donnait mal à la tête : elle ne bouge plus avec l'étagère) ; des gouttes qui montent *et* redescendent ; des gouttes en forme de
« cône arrondi » avec une traînée (elles ressemblaient à des gouttes d'eau, voire à des spermatozoïdes) ; 12 gouttes
de 3 tailles (petites et moyennes peu réalistes). Luca a préféré de grosses masses irrégulières qui montent.

### Les couleurs

Deux réglages séparés ([fiche 0060](../decisions/0060-couleur-des-boutons-et-du-fond.md)) :

| Réglage | Choix | Au départ |
| --- | --- | --- |
| **Boutons** (`buttonColor`) | « Normal », ou une teinte pour tout : Rouge, Orange, Or, Vert, Turquoise, Bleu, Violet, Rose, Blanc | Normal |
| **Fond animé** (`backgroundColor`) | « Couleurs du jeu », ou un fond fixe : Braise, Ambre, Forêt, Lagon, Océan, Aurore, Orchidée, Nuit | Couleurs du jeu |

Les DA de test n'ont pas de fond animé : elles ne montrent que la ligne « Boutons ».

Sur le Carnet et le Magasin, le fond animé prend toujours les couleurs de « Nuit », quel que soit ce choix
([fiche 0064](../decisions/0064-fond-nuit-derriere-les-pages.md)).

**Une couleur par rôle.** Avec « Normal », un bouton n'a pas « sa » couleur : il a un **rôle**, et c'est le rôle qui a une
couleur.

| Rôle | Où | Avec « Normal » |
| --- | --- | --- |
| `nav` | Se repérer : onglets, rubriques, ce qui est choisi, cadre d'une carte | Blanc |
| `act` | Jouer, Installer, « Prêt à jouer », le bouton principal | Vert |
| `on` | Ce qui est allumé : interrupteurs, curseurs, coches | Vert |
| `price` | Prix, promos | Corail |
| `note` | Étoiles, trophées, « du nouveau » | Or |
| `heart` | J'aime | Corail |
| `social` | Amis, partie vocale, invitations | Bleu |

Avec une teinte, les sept rôles ont la même couleur.

**Comment c'est fait sans toucher à tous les styles.** Les fichiers CSS lisent tous `var(--accent)`, sans savoir de quel
rôle il s'agit. [roles.css](../../src/renderer/src/theme/roles.css), chargé en dernier, change la **valeur** de `--accent`
endroit par endroit : dans `.play-btn`, elle vaut la couleur du rôle « jouer » ; dans `.shp-cut` (une promo), celle des
prix. Partout ailleurs, elle vaut celle de « se repérer ».

- **Un nouvel élément coloré** : rien à faire s'il sert à se repérer ; sinon, ajouter sa classe à la liste de son rôle.
- **Un texte posé SUR une couleur** (le « -38 % » d'une promo) : `var(--on-accent)`, presque noir. Toutes les couleurs des
  boutons sont claires : un texte blanc ne s'y lirait pas.
- **Ajouter une teinte ou un fond fixe** : copier une ligne dans `palettes.ts` (`BUTTON_COLORS` ou `BACKGROUND_COLORS`),
  changer son `id`, son nom et ses couleurs. Il apparaît tout seul dans les Paramètres. Les 4 couleurs d'un fond vont de la
  plus sombre à la plus claire.

**La pastille « Couleurs du jeu »** est une petite bande de jaquettes de la bibliothèque, chacune posée sur ses couleurs :
on comprend, même sans lire, que le fond vient du jeu et change avec lui. Elle choisit, parmi les 14 derniers jeux joués,
les 5 jaquettes aux couleurs les plus différentes, et avance toutes les 4 secondes environ. Mouvement du fond sur « Fixe » :
elle ne bouge pas. Pas encore de jaquette : elle en montre des dessinées. Avant, c'était un rond de la couleur du jeu du
moment ; il était vert ce jour-là, et Isaac a cru choisir du vert.

**Dès le démarrage.** Les deux choix sont aussi retenus dans le `localStorage` : ils sont posés avant même la lecture de
`settings.json`, et les autres fenêtres (rideau, menu en jeu, notifications) sont prévenues quand ils changent.

**L'ancien réglage** (`palette` : une seule palette pour tout) est repris une fois par `settings.ts` : Braise → Orange,
Ambre → Or, Aurore → Violet, Ardoise → Turquoise, et le fond suit le jeu, comme avant. Il reste dans le fichier, tel quel.

### Les fenêtres qui grandissent

(Le panneau des fenêtres des autres programmes n'est pas animé ici : `morph.ts` lui donne seulement le bouton cliqué, qui
« respire » en attendant. Voir [Panneau des fenêtres](./panneau-des-fenetres.md).)

Dans la **DA principale**, plus de bouton de départ : `slideFrom` (dans `morph.ts`) renvoie un simple glissement
(70 px vers le haut, ou 120 px vers la gauche pour le volet), joué en 0,5 s à l'ouverture et 0,3 s à la fermeture
([décision 0036](../decisions/0036-fenetres-qui-montent-du-bas.md)). Le reste (le fantôme à la fermeture, la liste
des fenêtres ouvertes) est le même pour toutes les DA. Ce qui suit décrit les DA de test.

`morph.ts` se souvient du dernier bouton activé : un clic, la touche Entrée, ou le bouton choisi à la manette
(`.pad-focus`). Quand une fenêtre s'ouvre ([Modal.tsx](../../src/renderer/src/components/Modal.tsx), et la fiche
d'un jeu), elle est animée depuis la place et la taille de ce bouton, avec un ressort comme sur iOS.

À la fermeture, React retire tout de suite la fenêtre de la page. `morph.ts` en garde donc une **copie inerte**
(« fantôme ») qui joue l'animation de retour, puis disparaît. Aucun composant n'a besoin d'attendre la fin de
l'animation pour se fermer.

### La DA de la maquette

Isaac a choisi l'allure de la DA principale dans une **maquette** qu'on ouvre dans le navigateur
(`maquettes/da-originale/`, gardée hors de Git). Ses choix sont recopiés dans
[da-classic.css](../../src/renderer/src/theme/da-classic.css) : toutes ses règles commencent par `html.da-classic`,
donc les trois DA de test ne voient rien. Le fichier est chargé **en dernier** (`main.tsx`) : à force égale, il
gagne sur `styles.css`.

Quand Isaac a gardé **deux versions** d'une partie, c'est un réglage (Paramètres → Apparence → Versions au choix).
[look.ts](../../src/renderer/src/theme/look.ts) pose la version choisie en classe sur `<html>`, dans TOUTES les
fenêtres de l'appli :

| Réglage | Classes | Versions |
| --- | --- | --- |
| `classicWindowForm` | `dav-win-side` · `dav-win-full` | Volet sur le côté · Plein écran |
| `launchAnimation` | `dav-la-line` · `dav-la-drape` · `dav-la-title` · `dav-la-classic` | Le trait · Lever de rideau · Le titre · L'originale ([sa page](./animations-de-lancement.md)) |

Le **menu en jeu** n'a pas de classe : ses deux versions sont deux menus différents, pas deux habillages du même
([Le menu en jeu](./menu-en-jeu.md)).

Quelques éléments ont été ajoutés pour cette allure, cachés dans les autres DA : l'horloge et le mot « Menu »
séparé de ☰ (`TopBar.tsx`), la flèche « retour » des fenêtres (`Modal.tsx`), le remplissage des curseurs
(`--fill`, `SettingSlider.tsx`), le **Lecteur** de musique en panneau en haut à droite (`.media-widget`), teinté
par les couleurs de la pochette qui joue (`.media-tinted` change `--accent` et `--glass-rgb` pour lui seul,
couleurs calculées par `coverTint.ts`, voir [Musique et vocal](./musique-et-vocal.md)). La police **Unbounded** (licence libre OFL, voir `unbounded-OFL.txt` à côté
d'elle) est une police « variable » : un seul fichier pour toutes les épaisseurs.

### Les boutons sans boîte

Dans la DA principale, un bouton est un **mot**, et le bouton choisi a un **trait** de la palette dessous. Sous le jeu,
il n'y a que « Jouer ». Pourquoi : [décision 0055](../decisions/0055-boutons-sans-boite.md).

| Fichier | Rôle |
| --- | --- |
| [ActionRow.tsx](../../src/renderer/src/components/ActionRow.tsx) | Une rangée de boutons et **son seul trait** : il glisse sous le bouton choisi (manette, clavier) ou survolé (souris qui bouge). Quand le bouton suivant est sur une autre ligne (la fiche), il ne glisse pas : il se pose à sa place, sinon il barrerait les mots en passant |
| [PlayButton.tsx](../../src/renderer/src/components/PlayButton.tsx) | « Jouer » (ou « Installer », « Reprendre »), le même partout. Pendant un téléchargement, le trait devient une **jauge** : c'est le seul moment où il y a une ligne grise. En pause, elle perd sa couleur. Tant que rien n'avance (le magasin s'ouvre, se prépare), le trait **respire** |
| [SwapText.tsx](../../src/renderer/src/components/SwapText.tsx) | Un mot qui en remplace un autre en douceur (« Installer » → « Ouverture de Steam… ») : les boutons d'à côté glissent, ils ne sautent pas. « 41 % » → « 42 % » se change sur place |
| [GameFooter.tsx](../../src/renderer/src/components/GameFooter.tsx) | Le jeu choisi, à côté du carrousel : nom ou logo, « Jouer », ligne d'infos |
| [action-row.css](../../src/renderer/src/theme/action-row.css) | L'allure de tout ça (DA principale), et de la fiche |
| [action-words.css](../../src/renderer/src/theme/action-words.css) | Le même dessin pour les boutons des pages, qui ne sont pas dans une rangée : premier démarrage, Carnet, Magasin |
| [in-panel.css](../../src/renderer/src/theme/in-panel.css) | L'élément choisi **dans un panneau** (tiroir, liste, onglets), dans les quatre DA : il s'allume sur place, son cadre est dessiné à l'intérieur de lui |

Un nouveau bouton d'action : le mettre dans un `ActionRow` (et `PlayButton` pour « Jouer »), pas de nouveau style.
Une rangée d'**onglets** (choisir ce qu'on regarde) : [WordTabs.tsx](../../src/renderer/src/components/wordTabs/WordTabs.tsx), le même dessin, expliqué dans
[Bibliothèques](./bibliotheques.md).

## Pièges et choses à savoir

- **Une ligne qui prend toute la largeur de son panneau ne grossit jamais.** Agrandie, elle sortait du panneau de chaque
  côté (deux bords l'un sur l'autre), ou elle était coupée par la liste (« on voit que c'est un bouton qui grossit, qui
  dépasse de la fenêtre juste derrière », Isaac, 22/12/2026). Règle commune dans
  [in-panel.css](../../src/renderer/src/theme/in-panel.css).
- **Une fenêtre ne change pas de taille après son ouverture.** Quand une partie du contenu arrive plus tard (liste
  venue d'Internet, recherche sur le disque, réglage lu dans le processus principal), la place est **réservée** dès
  le début : hauteur fixe pour la liste des radios (`.radio-list`) et pour « Jeux de ce PC » (`.pc-modal`) ; la
  fenêtre des paramètres attend d'avoir tout lu avant de s'ouvrir. Sinon la fenêtre s'ouvre petite puis grandit
  d'un coup, ce qui fait « pas fini ». Le [robot testeur](../robot-testeur.md) le vérifie (`robot.mjs menus`).
- **`palettes.ts` est dans `src/shared/`** : le processus principal la lit aussi, pour la couleur du cadre de la
  manette dans une fenêtre d'un autre programme (`highlight.ts`) et pour le fond du hub et du rideau avant leur
  première image. Avant, ce cadre était d'un bleu écrit en dur, quelles que soient les couleurs choisies.
- **Un élément blanc qui devrait être coloré** (seulement avec « Normal ») : sa classe manque dans `roles.css`, ou elle a
  été renommée. Avec une teinte, ça ne se voit pas : toujours vérifier un nouvel élément avec « Normal ».
- **Le même identifiant désigne deux couleurs** : `ardoise` est Turquoise pour les boutons et Océan (bleu) pour le fond,
  parce que les teintes ont gardé les noms des anciennes palettes. Ne jamais changer un `id` : il est dans le
  `settings.json` des joueurs.
- **Un jeu très clair** (Elden Ring, tout jaune) donnait un fond si clair que « Jouer » s'y perdait : `lavaColors.ts`
  plafonne la clarté des couleurs d'une jaquette, et assombrit un peu la lampe à lave et les bulles (de grandes surfaces
  pleines, qui éclairent plus que des ondes).
- **Pop sur fond blanc** : le blanc de « Normal » y serait invisible. Ce qui est choisi y prend la couleur du fond de cette
  DA (`--wash` : du bleu avec « Normal », sinon la teinte).

- **`flat` est un mot réservé** dans les shaders (GLSL ES 3.0) : une variable qui s'appelle ainsi empêche tout le
  dessin de se compiler (le fond ne s'affiche pas). Même chose pour `smooth` et `centroid`. Dans « Ondes », la
  variable a été appelée `face`.
- **Un dessin fait de cases** (les étoiles d'« Aurore » et « Cosmos », les lucioles) : chaque case ne dessine que
  son point. Sa lueur ne doit jamais dépasser sa case, sinon elle est coupée net au bord, en ligne droite. Chaque
  luciole est donc posée loin du bord de sa case, halo compris (`at` dans `firefliesShader.ts`).
- **Les couleurs de lave doivent être vives** : ce sont elles qui éclairent tout l'écran (et, à travers le verre,
  les fenêtres). Une couleur sombre ou grise donne une lave terne.
- **Ne jamais écrire une couleur en dur** dans `styles.css` ou un composant. Il faut utiliser `var(--accent)`,
  `rgba(var(--accent-rgb), …)`, `rgba(var(--accent-2-rgb), …)` ou `rgba(var(--glass-rgb), …)`, sinon la couleur ne suit pas le choix du joueur.
  Exceptions : les couleurs des marques (étiquettes Steam, Epic…) et le rouge / vert des erreurs et réussites.
- **La lave coûte de la carte graphique.** Elle est dessinée au plus 60 fois par seconde (`MAX_FPS`), même sur un
  écran 144 / 174 Hz : elle bouge lentement, la différence ne se voit pas, et la carte graphique travaille ~3 fois
  moins dans le hub (l'étagère, elle, suit l'écran). Pendant une partie, elle ne coûte rien (arrêtée). Elle est
  calculée en pleine résolution (bords nets), et
  `LavaRenderer.ts` baisse tout seul la résolution par paliers (jusqu'à 60 %) si la carte graphique n'arrive pas à
  suivre : moins de ~45 images/s en valeur MÉDIANE, deux séries de 120 images de suite, et jamais pendant les 5
  premières secondes (le démarrage du hub, toujours chargé, faisait baisser la résolution pour rien). Un message
  « résolution réduite » apparaît alors dans la console.
  Elle ne remonte qu'au prochain lancement (sinon elle ferait le yoyo). La lave s'arrête complètement quand le hub
  n'est pas à l'écran (pendant une partie, autre fenêtre devant). « Fixe » ne dessine qu'une image. Si un PC rame,
  c'est le premier réglage à proposer.
- **Bords des gouttes nets et lisses** (`lavaShader.ts`) : un pixel n'est « de la lave » que si le rayon passe à
  moins d'un quart de pixel de la surface ; autour, la part du pixel couverte par la goutte est calculée d'après la
  distance où le rayon l'a frôlée, sur 1 pixel de large. Avant, le seuil faisait plus de 2 pixels et l'image était
  calculée à 75 % puis agrandie : bords en escalier quand on regardait de près.
- **Le verre (`backdrop-filter`) floute ce qui est derrière dans la même fenêtre.** Le menu en jeu (une autre fenêtre,
  transparente, par-dessus le jeu) ne peut pas flouter le vrai jeu, mais il affiche en fond une **capture** du jeu
  prise à l'ouverture : son verre floute cette capture. « Le volet » de la DA principale va plus loin : sa capture est
  floutée une seule fois, d'avance ([Le menu en jeu](./menu-en-jeu.md#le-verre-du-volet)).
- ⚠️ **Un verre ne floute que si AUCUN de ses parents n'a `opacity` < 1, `filter`, `mask`, `clip-path`,
  `will-change` ni de `backdrop-filter` animé.** Sinon Chromium ne lui laisse voir que l'intérieur de ce parent : il
  floute du vide, et on voit le fond NET. Vu deux fois (17-18/12/2026) : le tiroir du bandeau et le volet des
  Paramètres paraissaient « très transparents, puis floutés ». De même, un verre **en fondu** laisse voir le fond net
  à travers lui (l'opacité mélange l'image floutée et l'image nette). D'où, dans `morph.ts` :
  - le volet collé au bord droit (Paramètres) sort de **derrière le bord de l'écran**, sans fondu : flouté dès son
    premier pixel ;
  - les autres fenêtres de la DA principale glissent sur place avec un fondu très court (`FADE_IN_MS`, 160 ms) ;
  - le fantôme de fermeture n'anime son `backdrop-filter` que s'il en a un (`clearBackdrop`).

  Vu une troisième fois (19/12/2026), dans les **tiroirs du bandeau** :
  - **le hub assombri derrière une fenêtre** : il l'était par un `filter` sur la barre du haut… qui contient les
    tiroirs (du verre). En revenant des Paramètres, le tiroir était « transparent, puis flouté » le temps que
    l'assombrissement s'en aille. La barre du haut ne fait plus que **transmettre** l'assombrissement (la variable
    `--hub-dim`, qui glisse de 1 à 0,75, `styles.css`) : ce sont ses morceaux qui l'appliquent (les cases du bandeau,
    et le tiroir lui-même). Un `filter` posé sur le verre LUI-MÊME ne l'empêche pas de flouter ;
  - **le tiroir qui se déroule** : il était découpé par un `clip-path`. Le verre et son ombre étaient coupés en
    rectangle, et en passant vite d'une case à l'autre, ces morceaux carrés restaient à l'écran (« des bouts de
    fenêtre bizarres »). Maintenant sa **vraie hauteur** grandit (une grille qui passe de `0fr` à `1fr`, `band.css`) :
    à chaque image, c'est un petit verre entier, avec ses coins et son ombre. Et quand on change de case, l'ancien
    tiroir s'efface **d'un coup** : seul le nouveau se déroule.
- **Le garde-fou du verre** ([glassGuard.ts](../../src/renderer/src/theme/glassGuard.ts)) : ce piège est revenu trois
  fois, alors en développement (`npm run dev`) l'appli se surveille elle-même. Dès qu'un verre (fenêtre, menu ou
  tiroir d'au moins 100 pixels) a un parent avec `opacity` < 1, `filter`, `clip-path`, `mask` ou `mix-blend-mode`, ou
  qu'un verre part dans un fondu de plus de 200 ms, la console l'écrit : « [verre] tel élément ne floute pas : son
  parent a tel réglage ». Rien n'est surveillé dans l'appli installée. Seule exception : le cadre d'une fenêtre d'un autre
  programme peut apparaître en fondu, car derrière lui le hub est déjà flou.
- **Un bouton qui respire finit sa respiration avant de s'arrêter** (`breathe`, `morph.ts`) : arrêté net, il se rallumait
  d'un coup, pile quand la fenêtre apparaissait.
- **Le rideau a sa propre lave**, qui ne se dessine que quand il est visible (pas figé derrière le jeu, pas sous le
  noir, pas sous la jaquette floutée du chargement). Deux lampes à lave qui bougent ne peuvent pas être identiques
  au même instant : au lancement, le passage du hub au rideau se fait donc sur du noir
  ([décision 0015](../decisions/0015-lancement-qui-passe-par-le-noir.md)).
- **Dispersion de la lave** (fin de l'animation de lancement) : valeur `D` du shader, de 0 à 1 (`setDisperse` dans
  `LavaRenderer.ts`). Les gouttes filent vers les bords, les amas sortent par le haut et le bas, et toute la lumière
  (lueurs, particules, grain) s'éteint : à 1, l'image est d'un noir absolu.
- **En développement, React ouvre et ferme chaque fenêtre deux fois de suite** pour tester (StrictMode). `morph.ts`
  le détecte (la fenêtre est toujours dans la page) et ne joue pas l'animation en double.
  Les fenêtres ouvertes sont rangées dans une **liste** (`openWindows`), pas comptées : avec un compteur, ce double
  test comptait une fenêtre de trop, et le hub restait assombri et rétréci (`html.window-open`) après la fermeture de
  la fenêtre, jusqu'au rechargement (vu le 16/12/2026 en `npm run dev` ; l'appli installée n'a pas ce double test).
  Dans une liste, une fenêtre ajoutée deux fois n'y est qu'une fois.
- **Le fantôme ne rejoue aucune animation CSS** (`.morph-ghost { animation: none }`) : une copie neuve rejouait
  l'apparition en fondu de la fenêtre et partait invisible : la fenêtre disparaissait d'un coup.
  Un fond flouté posé sur `::before` est effacé par le fantôme lui-même (`pseudoElement: '::before'`).
- **Ne jamais « perdre » exprès le contexte WebGL de la lave** (`loseContext`) en la détruisant. Pour la même raison
  (StrictMode), la lave est recréée aussitôt sur le même canvas, et un contexte perdu ne revient jamais. Résultat
  vu au premier test : un écran tout blanc.
- **La lave ne bouge que si le hub est au premier plan** (`hubVisible` dans `App.tsx`). Cet état est vérifié aussi
  au démarrage, pas seulement quand le focus change : une fenêtre qui a déjà le focus au lancement ne reçoit aucun
  événement, et la lave restait figée. Elle continue encore 3 s après la perte du focus (`LAVA_GRACE_MS`) : au
  clic sur « Installer », Steam prend le focus et la lave se figeait pile pendant l'ouverture du panneau.
- **Unbounded et Outfit n'ont pas toutes les lettres** : en polonais, turc, russe, japonais et chinois, une autre police
  prend le relais pour toute la langue ([fonts-by-language.css](../../src/renderer/src/theme/fonts-by-language.css),
  [Les langues](./langues.md)).

## Pour aller plus loin

- Les décisions : [0013 · La lave en vraie 3D](../decisions/0013-lave-en-vraie-3d.md),
  [0060 · La couleur des boutons et celle du fond](../decisions/0060-couleur-des-boutons-et-du-fond.md).
- Revoir l'ancienne apparence (avant la refonte) : étiquette Git `ancienne-da`, voir [0014 · Nouvelle direction artistique par défaut](../decisions/0014-nouvelle-direction-artistique-par-defaut.md).
- [L'étagère 3D](./etagere-3d.md) : son halo prend la couleur de la palette, et elle n'a plus de sol.
- [Paramètres](./parametres.md) : l'onglet Apparence.
