# 0051. Le premier démarrage : dans le hub, dans la DA principale, et pas pour ceux qui ont déjà Gamer Room

- **Date :** 21/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Un nouveau joueur arrivait sur une étagère vide, sans savoir où ajouter ses jeux ni comment se faire des amis. Isaac a
choisi les écrans dans la maquette `maquettes/premier-demarrage` : accueil → Compte → Ton PC → Magasins → Jeux →
Style → Amis → « C'est prêt ». Restait à décider où les poser, pour quelles DA, et qui les voit.

## Décision

- **Dans la fenêtre du hub**, par-dessus le hub caché : seul le vrai fond animé reste visible. Le clavier virtuel, le
  panneau des fenêtres et les messages restent par-dessus lui.
- **Seulement dans la DA principale** (« classic »). Les DA de test n'ont pas d'écran prévu pour lui.
- **Un joueur qui avait déjà Gamer Room ne le voit pas** : un `settings.json` qui existe sans le réglage
  `firstRunDone` compte comme « vu ». Paramètres › Général permet de le revoir.
- **Reprise après un redémarrage** : l'écran en cours est noté (`firstRunStep`).

## Alternatives écartées

- **Une fenêtre à part** : il aurait fallu un deuxième fond animé (deux laves à synchroniser, refusé ailleurs :
  [fiche 0015](./0015-lancement-qui-passe-par-le-noir.md)), et l'étape Style n'aurait pas montré le vrai hub.
- **Le montrer à tout le monde après la mise à jour** : les joueurs actuels ont déjà leurs jeux et leurs amis ; leur
  imposer 6 écrans à la mise à jour, c'était les embêter pour rien.
- **Une version pour chaque DA** : trois fois le travail pour des DA qui sont des essais.

## Conséquences

- ✅ Le fond, les couleurs et les jeux ajoutés sont ceux du vrai hub : pas de raccord à cacher à la fin.
- ⚠️ Tant qu'il est ouvert, App.tsx lui envoie toute la manette et le clavier (`onAction`) : toute nouvelle touche
  globale doit le respecter.
- ⚠️ Un joueur en DA de test ne le voit jamais.

## Liens

- Fichiers concernés : `src/renderer/src/firstRun/`, `src/main/settings.ts`, `src/renderer/src/App.tsx`
- Page de la doc : [Le premier démarrage](../fonctionnalites/premier-demarrage.md)
