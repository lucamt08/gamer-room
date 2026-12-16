# Recherche et clavier virtuel (tout le hub à la manette)

**Mots-clés :** rechercher, recherche, chercher un jeu, faute de frappe, orthographe, abréviation, clavier virtuel,
clavier à l'écran, QWERTY, majuscule, manette dans les menus, barre du haut, navigation spatiale, Ctrl+F, L3,
Damerau-Levenshtein

**Fichiers :**
[TopBar.tsx](../../src/renderer/src/components/TopBar.tsx) ·
[SearchPanel.tsx](../../src/renderer/src/components/SearchPanel.tsx) ·
[fuzzySearch.ts](../../src/shared/fuzzySearch.ts) ·
[VirtualKeyboard.tsx](../../src/renderer/src/components/VirtualKeyboard.tsx) ·
[virtualKeyboard.ts](../../src/renderer/src/input/virtualKeyboard.ts) ·
[keyboardLayout.ts](../../src/shared/keyboardLayout.ts) ·
[focusNav.ts](../../src/renderer/src/input/focusNav.ts) ·
[Modal.tsx](../../src/renderer/src/components/Modal.tsx)

## En une phrase

Tout le hub s'utilise à la manette : la barre du haut (« haut » depuis l'étagère), toutes les fenêtres
(Paramètres, Jeux de ce PC, Gérer…), et les champs de texte grâce à un **clavier virtuel** ; et une fenêtre
**Rechercher** retrouve un jeu même mal orthographié.

## Ce que voit le joueur

- **Barre du haut** : elle n'a qu'un bouton « ☰ Menu ». Au clavier, `↑` depuis l'étagère y monte, `Entrée` descend dans
  les [étages du hub](./etages-du-hub.md) (Raccourcis : Rechercher, Jeux de ce PC, Vue d'ensemble, Paramètres…), `↓` ou
  Échap redescendent. À la manette, il est caché : le bouton Menu ☰ (ou le stick vers le bas) mène aux mêmes étages. Dans le mur de jaquettes,
  « haut » sur la première rangée monte aussi sur ce bouton.
- **Dans les fenêtres** : la manette va à l'élément le plus proche dans la direction poussée (comme sur une
  console). A clique, coche une case ou ouvre le clavier virtuel sur un champ de texte. Gauche / droite changent
  une jauge ou une liste déroulante. LB / RB changent d'onglet dans les Paramètres. B ferme la fenêtre.
- **Pendant une partie** (hub ouvert avec le bouton Xbox / PS), « Forcer la fermeture » est le dernier bouton sous
  le jeu (droite après « Jaquette »).
- **Rechercher** : bouton en haut, `Ctrl+F` au clavier, clic du stick gauche (**L3**) à la manette. Les résultats
  s'affichent pendant qu'on tape, le plus ressemblant en premier, dans toute la bibliothèque. A / Entrée = aller au
  jeu sur l'étagère ; `→` puis A sur ▶ = le lancer directement. Sans rien taper : les jeux joués récemment.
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
| LT | Symboles et accents (é è à ç…) |
| LB / RB | Déplacer le curseur dans le texte |

Le bouton de la manette est écrit en petit sur la touche qui fait la même chose (« X » sur ⌫, « Y » sur Espace,
« RT » sur ⇧…) : pas besoin de retenir le tableau.

Dans « Rechercher », OK descend dans les résultats ; dans la fenêtre Jaquette, OK lance la recherche.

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
React ne voit pas un simple `input.value = …` : on passe par le « setter » d'origine du navigateur puis on envoie
l'événement `input`, exactement comme une vraie frappe. Pendant qu'il est ouvert, [App.tsx](../../src/renderer/src/App.tsx)
lui envoie tous les boutons de la manette (étape « 0 ter » de `onAction`).

**La navigation spatiale** ([focusNav.ts](../../src/renderer/src/input/focusNav.ts)) mesure la position des éléments à
l'écran. Haut / bas : la rangée la plus proche, puis l'élément le plus proche sur le côté. Gauche / droite : la même
ligne seulement ; s'il n'y a rien, l'élément précédent / suivant.

## Pièges et choses à savoir

- **Manette ou clavier ?** Les actions de la manette arrivent dans `onAction` sans touche (`key` absente) : c'est ainsi
  qu'on sait s'il faut ouvrir le clavier virtuel (« Rechercher » ouvert à la manette). Au vrai clavier, on tape
  directement dans le champ, et `Échap` ferme le clavier virtuel.
- **Le choix de la touche « Tab »** : dans une fenêtre, `Tab` garde son effet normal (champ suivant) ; LB / RB et
  `Page↑` / `Page↓` changent d'onglet.
- **Écrire dans la fenêtre d'un autre programme** (page de connexion d'un launcher montrée dans le panneau) : ce
  clavier-ci ne le peut pas, il écrit dans les champs de Gamer Room. C'est un deuxième clavier, avec les mêmes
  touches ([keyboardLayout.ts](../../src/shared/keyboardLayout.ts)) et les mêmes boutons, qui « tape » comme un vrai
  clavier : voir [Panneau des fenêtres](./panneau-des-fenetres.md) (« Écrire dans la fenêtre à la manette »).
- **Les fenêtres de Windows** (choisir un .exe avec « + Ajouter », « + Dossier de jeux… ») ne se pilotent pas à la
  manette : ce ne sont pas des pages de Gamer Room.
- Une fenêtre ouverte met maintenant le focus sur son premier élément de contenu, pas sur la croix ✕
  ([Modal.tsx](../../src/renderer/src/components/Modal.tsx)).

## Pour aller plus loin

- [Navigation : clavier, souris, manette](./navigation.md) · [Mur de jaquettes](./mur-de-jaquettes.md) ·
  [Gérer la bibliothèque](./gerer-la-bibliotheque.md)
