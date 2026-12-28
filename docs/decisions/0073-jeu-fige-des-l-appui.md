# 0073. Le jeu est figé dès l'appui ; s'il tient l'écran, il le rend d'abord

- **Date :** 27/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac (avec Claude)

## Contexte

Avec Baldur's Gate 3, le menu en jeu et les allers-retours avec le hub étaient cassés de plusieurs façons, l'une après l'autre :

- le menu s'ouvrait **sans que personne le voie** ;
- au retour du hub, le jeu se montrait une seconde, puis **écran noir** ;
- le menu arrivait en **saccadant**, avec un « dézoom » ;
- une fois, le jeu est revenu en **640 × 480**, et tout Windows avec lui ;
- au retour, l'image du jeu **se décalait** un tiers de seconde.

Une seule cause derrière tout ça : ce jeu prend l'écran **pour lui**, et range sa fenêtre à sa façon quand il perd la main. Avant,
on figeait le jeu **après** lui avoir pris la main (à cause de Divinity: Original Sin 2, qui restait par-dessus tout) : il était
donc déjà en train de réagir.

## Décision

1. **Figé à l'instant de l'appui**, pour le menu comme pour le hub. Il n'a rien remarqué, il ne réagit à rien.
2. **Sa photo prend sa place** : l'image exacte de l'écran. Tout se passe derrière elle, à l'aller et au retour.
3. **Un jeu qui tient l'écran** le rend d'abord, derrière sa photo. Il est réveillé juste pour ça, et figé de nouveau seulement
   quand il a **fini** de se ranger, jamais au milieu.
4. **Au retour**, notre image reste devant pendant qu'il rouvre sa fenêtre ordinaire ; il passe par-dessus en reprenant l'écran.
   Ensuite, plus aucune de nos fenêtres ne bouge.
5. **Au démarrage**, quand Gamer Room lance lui-même le jeu, il lui demande de ne pas se réduire (réglages officiels de SDL).

Un jeu dans une fenêtre normale, c'est-à-dire presque tous, ne passe que par les points 1 et 2.

## Alternatives écartées

La plupart ont été essayées, puis regardées image par image :

- **Ne jamais figer un jeu avant qu'il soit derrière nous** (la règle d'avant) : il réagit en pleine animation, et on le voit.
- **Le laisser figé dans son plein écran, avec le menu par-dessus** : rien ne se voit par-dessus lui, même notre fenêtre « toujours
  au-dessus », même quand Windows dit qu'il n'est pas « exclusif ».
- **Juste poser le menu par-dessus, sans rien faire d'autre** (l'idée d'Isaac, la plus simple) : c'est ce que voit le joueur
  maintenant. Mais il faut la photo derrière : sans elle, un jeu qui a l'écran cache le menu, et les autres se réduisent dessous.
- **Le figer dès qu'il a rendu l'écran** : figé au milieu de sa réduction, il se croit en 640 × 480 à son réveil.
- **Le hub « toujours au-dessus » du jeu figé** : la dernière image du jeu reste sur l'écran (Divinity: Original Sin 2).
- **Une photo en JPEG** : 50 ms de plus, et les petits textes colorés bavent. On la voyait arriver.

## Conséquences

- ✅ Le même geste pour tous les jeux, sans aucune liste de jeux.
- ✅ Menu ouvert en 0,13 s, hub en 1 s, retour au jeu en 1,3 s (Baldur's Gate 3, chez Isaac, le 28/12/2026).
- ✅ L'animation a toute la carte graphique pour elle.
- ⚠️ Avec un jeu qui tient l'écran, **Alt+Tab juste après un retour** peut montrer un peu de noir (environ 0,1 s).
- ⚠️ Un jeu figé ne doit jamais rester devant : le garde-fou (`watchPausedGame`) est indispensable.
- ⚠️ Le vrai plein écran exclusif n'a été essayé qu'avec de faux jeux.

## Liens

- Fichiers concernés : `src/main/gameScreen.ts`, `src/main/gamePhoto.ts`, `src/main/gameOverlay.ts`, `src/main/gameLauncher.ts`,
  `src/main/curtain.ts`, `src/main/curtainBacking.ts`, `src/main/film/filmCurtain.ts`, `src/main/gameEnvironment.ts`
- Page de la doc :
  [Bouton Xbox / PS et menu en jeu](../fonctionnalites/bouton-xbox-ps-et-menu-en-jeu.md#le-principe-le-jeu-se-fige-sa-photo-prend-sa-place)
