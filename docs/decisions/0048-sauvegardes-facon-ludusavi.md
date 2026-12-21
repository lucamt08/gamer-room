# 0048. Les sauvegardes façon Ludusavi, et un joueur = ses parties échangées au lancement

- **Date :** 20/12/2026
- **Statut :** Acceptée ; points 2 et 3 (joueurs, revenir en arrière) remplacés par [0052](./0052-sauvegardes-copies-seulement.md)
- **Qui :** Isaac

## Contexte

Isaac voulait un système de sauvegardes « comme Ludusavi », vraiment clair et dans l'appli : descendre sous les
boutons d'un jeu pour reprendre depuis un point (vu sur un menu de console). Avec trois exigences : **aucun problème
en revenant en arrière**, des interactions **claires avec le Cloud** (Steam…), et **plusieurs comptes** qui ont chacun
leurs parties, comme sur PlayStation. Maquette : `maquettes/sauvegardes` (choix : les points « sous les boutons »).

## Décision

1. **Notre propre code lit la liste de Ludusavi** (le « manifeste », licence MIT) : téléchargée, lue dans un fil à
   part, et seulement les jeux de la bibliothèque gardés. Les copies, retours et vérifications sont faits par Gamer
   Room (`src/main/saves/`).
2. **Un joueur = ses parties, échangées au lancement** : un jeu ne lit qu'une partie, celle qui est dans ses
   dossiers. Avant de lancer, Gamer Room range celle du dernier joueur (un point à lui) et met en place celle du
   joueur choisi (ou rien : une nouvelle partie).
3. **Revenir en arrière garde toujours la partie d'avant d'abord** (« Avant le retour », 30 jours), vérifie chaque
   fichier, et remet tout comme avant au moindre souci. Jamais pendant que le jeu tourne.
4. **Le Cloud n'est jamais touché** : on vérifie seulement, au lancement, que c'est bien notre point qui est chargé ;
   sinon le jeu est arrêté avant d'avoir rien écrit.

## Alternatives écartées

- **Livrer Ludusavi lui-même** (son .exe en ligne de commande) : un programme de plus à installer et mettre à jour,
  ses propres dossiers de copies, et aucun moyen simple d'ajouter « Avant le retour », la vérification au lancement ou
  les joueurs. La liste seule suffit, c'est elle le vrai travail.
- **Un dossier de parties par joueur pour de bon** (rediriger le jeu vers un autre dossier, liens symboliques…) :
  les jeux, Steam et les anti-triche n'aiment pas qu'on déplace leurs dossiers, et un lien cassé perdrait la partie.
  Échanger les fichiers au lancement ne change rien pour le jeu.
- **Toucher au Cloud** (le couper soi-même, écrire dans les fichiers de Steam) : risqué et propre à chaque magasin ;
  on se contente d'expliquer « choisis ce PC » et de vérifier.
- **Les points dans `%APPDATA%\Gamer Room`** : invisibles pour le joueur, effacés avec l'appli. Les Documents se
  retrouvent, survivent, et OneDrive peut les copier.

## Conséquences

- ✅ Des centaines de jeux reconnus sans rien faire (215 sur 241 dans la bibliothèque d'Isaac le 20/12).
- ✅ Rien n'est jamais perdu : chaque changement de partie passe par une copie vérifiée de celle d'avant.
- ⚠️ Les réglages du jeu, le Cloud et les succès restent communs à tous les joueurs (c'est le compte du magasin).
- ⚠️ Un jeu lancé sans Gamer Room prend la partie du dernier joueur.
- ⚠️ Le registre de Windows n'est pas encore gardé (quelques vieux jeux y rangent leurs parties).

## Liens

- Fichiers concernés : `src/main/saves/`, `src/renderer/src/components/saves/`, `src/shared/saves.ts`
- Page de la doc : [Sauvegardes](../fonctionnalites/sauvegardes.md)
