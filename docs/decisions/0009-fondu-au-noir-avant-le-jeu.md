# 0009. Fondu au noir avant le jeu (le rideau ne devient jamais transparent pendant la partie)

- **Date :** 29/11/2026
- **Statut :** Acceptée
- **Qui :** Luca, Isaac

## Contexte

Ticket #37 : on voyait le bureau de Windows une fraction de seconde au lancement d'un jeu et quand il se fermait
tout seul (Decktamer, DREDGE, Celeste… sur les deux PC). Un détecteur et un « film » de l'écran ont montré deux causes :

- **Au lancement** : le rideau s'effaçait en fondu (transparence) par-dessus la fenêtre du jeu. Mais un jeu qui vient
  d'ouvrir sa fenêtre n'y a souvent encore **rien dessiné** (Decktamer, un jeu Unity : ~2 s). Une fenêtre vide laisse
  voir ce qu'il y a derrière elle : le bureau (le hub est caché pendant la partie).
- **À la sortie** : le rideau, déjà affiché derrière le jeu qui venait de se fermer, redevenait transparent pour
  refaire un fondu : ~250 ms de bureau.

## Décision

Pendant la partie, le rideau ne devient **jamais** transparent :

1. au lancement, l'écran de chargement passe au **noir** en fondu (le rideau reste opaque), puis le rideau passe
   derrière le jeu. Le jeu apparaît sur ce noir ; s'il n'a encore rien dessiné, on voit le noir à travers lui ;
2. dès que le jeu a dessiné une image (le centre de l'écran n'est plus noir), le rideau remet « Retour à Gamer
   Room… » derrière lui ;
3. à la sortie, si plus rien ne cache le rideau (`wm.isFullyCovered`), il passe devant sans fondu.

## Alternatives écartées

- **Garder le fondu par-dessus le jeu, mais attendre que le jeu ait dessiné** : Windows ne dit pas si une fenêtre a
  dessiné, et on ne peut pas regarder sous le rideau pendant qu'il couvre l'écran. Il aurait fallu deviner un délai
  par jeu : pas une solution générale.
- **Montrer le hub derrière le jeu pendant le fondu** : à travers un jeu encore vide, on aurait vu l'étagère (et le
  hub doit rester caché pendant la partie, pour ne rien prendre à la carte graphique).
- **Rendre la fenêtre du jeu transparente pour faire le fondu sur elle** : toucher à la transparence de la fenêtre
  d'un autre programme peut casser l'affichage des jeux DirectX.

## Conséquences

- ✅ Plus de bureau au lancement ni à la sortie, quel que soit le jeu ou le PC.
- ⚠️ Le passage écran de chargement → jeu se fait par un court noir (0,22 s) au lieu d'un fondu direct sur le jeu.
  Presque tous les jeux commencent par du noir : ça ne se remarque pas.
- ⚠️ Un jeu qui reste noir au centre longtemps : le rideau reste noir derrière lui (sans gravité : à la sortie,
  « Retour à Gamer Room… » s'affiche quand même).

## Liens

- Fichiers concernés : `src/main/curtain.ts` (`liftCurtain`, `undarkWhenGameDrawn`, `coverScreen`),
  `src/main/windowManager.ts` (`isFullyCovered`), `src/renderer/src/components/CurtainApp.tsx` (`.curtain-dark`)
- Page de la doc : [Le rideau des transitions](../fonctionnalites/rideau.md)
- Décision d'origine : [0003 · Le rideau](./0003-rideau-des-transitions.md)
