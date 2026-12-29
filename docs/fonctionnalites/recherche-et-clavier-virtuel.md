# Recherche et clavier virtuel (tout le hub à la manette)

**Mots-clés :** rechercher, recherche, chercher un jeu, faute de frappe, orthographe, abréviation, clavier virtuel,
clavier à l'écran, QWERTY, majuscule, manette dans les menus, barre du haut, navigation spatiale, Ctrl+F, L3, « Il manque un
jeu ? », Damerau-Levenshtein, gyroscope, « Écrire en inclinant la manette », viser en bougeant la manette, pointeur, DualSense,
DualShock 4, dérive, biais

**Fichiers :**
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[SearchPanel.tsx](../../src/renderer/src/components/SearchPanel.tsx) ·
[fuzzySearch.ts](../../src/shared/fuzzySearch.ts) ·
[VirtualKeyboard.tsx](../../src/renderer/src/components/VirtualKeyboard.tsx) ·
[virtualKeyboard.ts](../../src/renderer/src/input/virtualKeyboard.ts) ·
[useGyroPointer.ts](../../src/renderer/src/input/useGyroPointer.ts) ·
[padMotion.ts](../../src/main/padMotion.ts) ·
[keyboardLayout.ts](../../src/shared/keyboardLayout.ts) ·
[focusNav.ts](../../src/renderer/src/input/focusNav.ts) ·
[Modal.tsx](../../src/renderer/src/components/Modal.tsx)

## En une phrase

Tout le hub s'utilise à la manette : le bandeau du haut (« haut » depuis l'étagère), toutes les pages et les fenêtres
(Paramètres, Ajouter un jeu, Retirer des jeux…), et les champs de texte grâce à un **clavier virtuel** ; et la fenêtre
**Rechercher** retrouve un jeu même mal orthographié.

## Ce que voit le joueur

- **Barre du haut** : à gauche le bouton ☰ (clic : [le volet](./menu-en-jeu.md)), à droite le
  **[bandeau](./etages-du-hub.md)** (Rechercher, Musique, Amis, Son, Paramètres). Au clavier comme à la manette, haut depuis
  l'étagère l'allume : gauche / droite changent de mot, A ouvre sa page, B ou bas
  redescendent aux jeux. Dans le mur de jaquettes, « haut » sur la première rangée l'allume aussi.
- **Dans les pages et les fenêtres** : la manette va à l'élément le plus proche dans la direction poussée (comme sur une
  console). A clique, coche une case ou ouvre le clavier virtuel sur un champ de texte. Gauche / droite changent
  une jauge ou une valeur. LB / RB changent d'onglet, ou de page dans une [page en plein écran](./pages-en-plein-ecran.md). B
  revient d'où l'on vient.
- **Pendant une partie** (hub ouvert avec le bouton Xbox / PS), « Reprendre » et « Fermer le jeu » sont dans
  [le menu sous le hub](./etages-du-hub.md), à la ligne « Ta partie ».
- **Rechercher** : le premier mot du bandeau, `Ctrl+F` au clavier, clic du stick gauche (**L3**) à la manette. La liste, et à
  côté la jaquette du jeu visé, en grand. Les résultats
  s'affichent pendant qu'on tape, le plus ressemblant en premier, dans toute la bibliothèque. A / Entrée = aller au
  jeu sur l'étagère ; `→` puis A sur ▶ = le lancer directement. Sans rien taper : les jeux joués récemment. Dessous, « Il manque
  un jeu ? » ouvre [« Ajouter un jeu »](./detection-des-jeux-du-pc.md) : on cherche souvent un jeu qui n'est pas encore là.
- **Clavier virtuel** (seulement à la manette) : en bas de l'écran, disposition QWERTY.

| Manette | Effet |
| --- | --- |
| Stick / croix | Choisir une touche |
| A | Taper la touche choisie |
| B (rond) | Fermer le clavier (le texte tapé reste) |
| Menu ☰ (Start / Options) | OK |
| X | Effacer |
| Y | Espace |
| RT | Majuscule (1 appui = une lettre, 2 = verrouillée ⇪, 3 = normal) |
| LT | Symboles et accents de la [langue](./langues.md) choisie (é è à ç…, ñ ¿ ¡, ä ö ß…) ; en russe, d'abord une page en cyrillique |
| LB / RB | Déplacer le curseur dans le texte |

Le bouton de la manette est écrit en petit sur la touche qui fait la même chose (« X » sur ⌫, « Y » sur Espace,
« RT » sur ⇧…) : pas besoin de retenir le tableau.

Dans « Rechercher », OK descend dans les résultats ; dans un formulaire (le [compte](./compte-gamer-room.md)), il passe au champ
suivant, et envoie au dernier.

**Viser les touches au gyroscope** (manette PlayStation : DualSense ou DualShock 4). Quand le clavier est ouvert, il
suffit de **bouger la manette** : un petit anneau de la couleur de la palette apparaît sur les touches et suit le
mouvement, comme un pointeur. La touche sous l'anneau devient la touche choisie, et Croix la tape. L'anneau part
**toujours du milieu du clavier** : on sait où il est sans le chercher.

- **Gauche / droite** : tourner la manette (comme une lampe torche) **ou** l'incliner comme un volant, au choix.
- **Haut / bas** : lever ou baisser le haut de la manette.
- La croix et le stick marchent toujours : après eux, l'anneau **saute** sur la touche choisie, et repart de là.
- Ça marche aussi dans [le volet](./menu-en-jeu.md) (appui long sur le bouton PS), qui utilise le même clavier.
- Réglages dans **Paramètres → Manette** : « Écrire en inclinant la manette »
  (allumé au départ) et, dessous, sa « Sensibilité », de 1 à 9. À 5 (moyen), tourner la manette d'environ 24° traverse tout le
  clavier ; vers 1 il faut bouger plus (1 ≈ 48°), vers 9 moins (9 ≈ 12°).
- Une manette Xbox n'a pas de gyroscope : rien ne change pour elle.

## Comment ça marche

**La recherche tolérante** ([fuzzySearch.ts](../../src/shared/fuzzySearch.ts)) donne à chaque jeu une note de 0 à 1 :

1. Le nom et ce qui est tapé sont simplifiés (minuscules, sans accents ni ponctuation) et coupés en mots.
2. Chaque mot tapé est comparé au mot du nom qui lui ressemble le plus, dans n'importe quel ordre : mot identique,
   début de mot (on n'a pas fini de taper), ou mot avec des **fautes de frappe**. Les fautes sont comptées avec la
   « distance de Damerau-Levenshtein » (voir le [glossaire](../glossaire.md#distance-de-damerau-levenshtein)) : 0 faute
   permise pour 3 lettres, 1 jusqu'à 5, 2 jusqu'à 8, 3 au-delà.
3. On essaie aussi tout collé (« counterstrike ») et les **initiales** (« gta 5 », « lol »). Les chiffres romains
   valent leur chiffre (« ff 7 » = « VII »).
4. On garde les jeux notés au moins 0,5, du meilleur au moins bon.

**Le clavier virtuel** écrit dans le vrai champ de la fenêtre ([virtualKeyboard.ts](../../src/renderer/src/input/virtualKeyboard.ts)).
Il marche aussi dans une zone de texte de plusieurs lignes (`<textarea>`, l'avis du [carnet](./carnet.md)) : elle
doit avoir `tabIndex={0}` pour que la manette puisse s'y arrêter. React ne voit pas un simple `input.value = …` : on passe par
le « setter » d'origine du navigateur, puis on envoie
l'événement `input`, exactement comme une vraie frappe. Pendant qu'il est ouvert, [App.tsx](../../src/renderer/src/App.tsx)
lui envoie tous les boutons de la manette (étape « 0 ter » de `onAction`).

**Le gyroscope** passe par quatre étapes, de la manette jusqu'à l'anneau :

```mermaid
flowchart LR
    M["Manette PlayStation<br/>rapports HID"] --> W["windowManager.ts<br/>vitesse de rotation (°/s)"]
    W --> P["padMotion.ts<br/>vitesse × temps = angle"]
    P --> R["padRelay.ts<br/>~60 fois par seconde"]
    R --> G["useGyroPointer.ts<br/>angle → pixels → touche"]
```

1. **Lire la manette** ([windowManager.ts](../../src/main/windowManager.ts), section 10) : dans chaque « rapport »
   (paquet de données que la manette envoie en continu, voir le [glossaire](../glossaire.md#rapport-hid-et-mode-complet)),
   le [gyroscope](../glossaire.md#gyroscope) donne la **vitesse** à laquelle la manette tourne autour de ses trois
   axes, en degrés par seconde (16 unités = 1 °/s). La manette donne aussi l'heure de sa propre horloge, plus précise
   que celle du PC pour mesurer le temps entre deux mesures.
2. **Transformer la vitesse en angle** ([padMotion.ts](../../src/main/padMotion.ts)) : vitesse × temps écoulé = de
   combien de degrés la manette a tourné. Trois corrections :
   - **la dérive** : au repos, un gyroscope ne dit jamais exactement 0 (environ 1 °/s d'erreur, le « biais », qui
     change avec la température). Quand la manette ne bouge presque pas depuis 0,2 s, Gamer Room apprend ce biais
     petit à petit et le retire de chaque mesure. Tant qu'il n'est pas appris (manette tout juste vue), l'anneau ne
     bouge pas : sinon il glisserait tout seul ;
   - **la zone morte** : les tout petits tremblements (moins de 0,5 °/s) sont ignorés, pour que l'anneau reste
     immobile quand on tient la manette sans bouger. Entre 0,5 et 1,6 °/s, le mouvement est réduit en douceur ;
     au-dessus, il passe **en entier** (avant, 0,8 °/s étaient retirés de TOUT mouvement : les gestes lents, ceux qui
     visent la touche d'à côté, étaient freinés d'un tiers) ;
   - **tourner OU incliner** : pour l'horizontal, on garde le plus franc des deux mouvements, jamais les deux
     additionnés (sinon un geste qui fait un peu des deux irait deux fois trop loin).
3. **Envoyer à l'interface** ([padRelay.ts](../../src/main/padRelay.ts)) : environ 60 fois par seconde, le cumul
   (`takeMotion()` : tant de degrés vers la droite, tant vers le haut) part vers les fenêtres qui l'ont demandé,
   seulement si « Écrire en inclinant la manette » est allumé. Le clavier le demande en s'ouvrant
   (`window.api.setPadMotionWanted(true)`) et arrête en se fermant.
4. **Déplacer l'anneau** ([useGyroPointer.ts](../../src/renderer/src/input/useGyroPointer.ts)) : les degrés deviennent
   des pixels (largeur du clavier ÷ degrés pour le traverser, selon la sensibilité). Le navigateur dit quelle touche
   est sous l'anneau (`elementFromPoint`), grâce aux attributs `data-row` / `data-col` de chaque touche
   ([VirtualKeyboard.tsx](../../src/renderer/src/components/VirtualKeyboard.tsx)) ; entre deux touches, on garde la
   précédente. L'anneau est `.vkb-gyro-pointer` dans `styles.css` (`pointer-events: none` : il ne gêne pas la souris).
   **Fluide** : les mesures arrivent par à-coups (une soixantaine par seconde, pas régulières) et l'écran se
   redessine plus souvent. Les mesures déplacent donc une **cible**, et l'anneau la rejoint à chaque image de
   l'écran (`requestAnimationFrame`), en douceur (63 % du chemin en 40 ms : trop court pour sentir un retard).
   Il est déplacé directement (son `transform`), sans redessiner tout le clavier à chaque image.

**La navigation spatiale** ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)) mesure la position des éléments à
l'écran. Haut / bas : la rangée la plus proche, puis l'élément le plus proche sur le côté. Gauche / droite : la même
ligne seulement ; s'il n'y a rien, l'élément précédent / suivant.

## Pièges et choses à savoir

- **Manette ou clavier ?** Les actions de la manette arrivent dans `onAction` sans touche (`key` absente) : c'est ainsi
  qu'on sait s'il faut ouvrir le clavier virtuel (« Rechercher » ouvert à la manette). Au vrai clavier, on tape
  directement dans le champ, et `Échap` ferme le clavier virtuel.
- **Le choix de la touche « Tab »** : dans une fenêtre, `Tab` garde son effet normal (champ suivant) ; LB / RB et
  `Page↑` / `Page↓` changent d'onglet. (Dans une page en plein écran, les trois passent à la page d'à côté.)
- **Écrire dans la fenêtre d'un autre programme** (page de connexion d'un launcher montrée dans le panneau) : ce
  clavier-ci ne le peut pas, il écrit dans les champs de Gamer Room. C'est un deuxième clavier, avec les mêmes
  touches ([keyboardLayout.ts](../../src/shared/keyboardLayout.ts)) et les mêmes boutons, qui « tape » comme un vrai
  clavier : voir [Panneau des fenêtres](./panneau-des-fenetres.md) (« Écrire dans la fenêtre à la manette »).
- **Les fenêtres de Windows** (choisir un .exe avec « Ajouter un jeu à la main », un dossier avec « + Dossier de jeux… ») ne se
  pilotent pas à la manette : elles ne sont pas à Gamer Room.
- **Le gyroscope d'une manette en Bluetooth** : tout juste connectée, une DualSense ou une DualShock 4 en Bluetooth
  envoie des rapports « simples », **sans** gyroscope. Quand le clavier demande le gyroscope, Gamer Room lui demande
  ses données d'étalonnage (`enableSonyFullReports`, une seule fois par connexion), comme le font Steam et les jeux :
  elle passe alors en « mode complet », avec le gyroscope, jusqu'à sa déconnexion. C'est une simple **lecture** :
  rien n'est écrit dans la manette. Mais en mode complet, Chromium ne la comprend plus : c'est pour ça que l'interface
  reçoit les manettes PlayStation par le processus principal (voir
  [Navigation](./navigation.md#les-manettes-playstation-passent-par-le-processus-principal) et la
  [décision 0030](../decisions/0030-manettes-playstation-relayees-par-le-main.md)).
- **Le japonais et le chinois ne s'écrivent pas au clavier virtuel** : il faut choisir ses caractères dans une liste, ce
  que fait Windows avec un vrai clavier. Les lettres latines suffisent pour chercher la plupart des jeux.
- **L'anneau n'apparaît qu'au premier mouvement** : tant que la manette ne bouge pas, rien n'est envoyé, donc rien
  ne s'affiche. Il part alors du **milieu du clavier**, sur la touche la plus proche du milieu (qui devient la touche
  choisie). Avant, il partait de la touche choisie, le « q » tout à gauche : il fallait d'abord le retrouver.
- **La croix ou le stick fait sauter l'anneau** sur la touche choisie d'un coup, sans glisser : en glissant, il
  choisirait au passage les touches de son chemin.
- **Tester sans manette** : la prise de test du robot sait faire « comme si la manette avait tourné »
  (`POST /gyro`, [robot testeur](../robot-testeur.md)).
- Le **deuxième clavier** (celui qui écrit dans la fenêtre d'un autre programme, dans le panneau) n'a pas le
  gyroscope.
- Une fenêtre ouverte met le focus sur son premier élément de contenu, pas sur sa flèche `‹` (la croix ✕ dans les DA de test)
  ([Modal.tsx](../../src/renderer/src/components/Modal.tsx)).

## Pour aller plus loin

- [Navigation : clavier, souris, manette](./navigation.md) · [Mur de jaquettes](./mur-de-jaquettes.md) ·
  [Gérer la bibliothèque](./gerer-la-bibliotheque.md) · [Paramètres](./parametres.md) ·
  [Décision 0030 : manettes PlayStation relayées par le main](../decisions/0030-manettes-playstation-relayees-par-le-main.md)
