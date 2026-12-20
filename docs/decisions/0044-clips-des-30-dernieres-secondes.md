# 0044. Les clips : une fenêtre cachée qui filme, et seule l'image part chez les amis

- **Date :** 19/12/2026
- **Statut :** Acceptée
- **Qui :** Isaac

## Contexte

Isaac voulait un carnet « plus vivant », avec quelque chose à publier : en jeu, rester appuyé sur le bouton PS,
choisir « clip des 30 dernières secondes » dans le menu, et pouvoir le publier tout de suite dans son carnet. Comme le
bouton « Partager » d'une console.

Trois questions se posaient :

1. **Qui filme ?** Le processus principal de Gamer Room ne sait pas faire une vidéo.
2. **Comment garder « les 30 dernières secondes »** alors qu'on ne sait pas d'avance quand le joueur voudra un clip ?
3. **Comment l'envoyer aux amis ?** Gamer Room n'a pas de serveur ([décision 0027](./0027-amis-sans-serveur-par-nostr.md)) :
   les amis se parlent par de petits messages chiffrés de 64 Ko au plus. Un clip pèse 20 à 40 Mo.

## Décision

1. **Une fenêtre cachée de Gamer Room filme l'écran du jeu** (`#clips`), comme la fenêtre cachée de la partie
   vocale. Elle seule a le droit de capturer l'écran, et elle n'existe que pendant une partie.
2. **Deux enregistreurs décalés de 30 s**, qui repartent de zéro toutes les 60 s : le plus ancien a toujours filmé
   entre 30 et 60 secondes. Tout reste en mémoire ; rien n'est écrit sur le disque sans que le joueur le demande.
3. **Les amis reçoivent l'image du clip et ses quelques mots, pas la vidéo.** La vidéo reste sur le PC de son auteur.
4. **Éteint au départ.** La première fois, la ligne du menu en jeu allume les clips au lieu d'enregistrer.

## Alternatives écartées

- **Un programme à part pour filmer (ffmpeg)** : il faudrait le livrer avec l'appli (des dizaines de Mo en plus) et
  le piloter. Chromium, déjà là, sait capturer un écran et fabriquer une vidéo.
- **Les enregistrements de la Xbox Game Bar ou de la carte graphique** (Nvidia, AMD) : pas les mêmes sur tous les PC,
  pas de moyen propre de les commander depuis une autre appli, et la Game Bar est justement ce qu'on écarte du bouton
  Xbox.
- **Un seul enregistreur dont on jette le début** : une vidéo en cours d'enregistrement ne se coupe pas par le début
  (son premier morceau contient ce qu'il faut pour la lire). Le fichier serait illisible.
- **Filmer sans fin et couper après coup** : le fichier grossirait pendant toute la partie (plusieurs Go pour une
  soirée), sur le disque ou en mémoire.
- **Envoyer la vidéo par les messages des amis, en morceaux** : avec nos morceaux de 22 000 caractères, un clip de
  20 Mo fait plus d'un millier de messages par ami. Les relais publics refuseraient ou ralentiraient tout, y compris
  la présence et les invitations.
- **Envoyer la vidéo par la liaison directe de la partie vocale (WebRTC)** : possible, mais seulement entre deux amis
  **connectés en même temps**, et il faudrait une file d'attente, des reprises, de la place chez chacun. Gardé comme
  idée pour plus tard.
- **Un site d'hébergement de vidéos** : ce serait un serveur à nous, ou le compte de quelqu'un. Contraire au choix
  « pas de serveur ».
- **Allumé pour tout le monde dès l'installation** : filmer en continu prend un peu de carte graphique, et personne
  ne veut être filmé sans l'avoir demandé.

## Conséquences

- ✅ Rien à installer en plus.
- ✅ Le menu en jeu **gèle** le film en s'ouvrant : le clip finit juste avant le menu, jamais sur lui.
- ✅ Le fil des amis reste léger : une publication pèse quelques Ko (une image de 320 px).
- ⚠️ **Un ami ne peut pas regarder la vidéo**, seulement son image. L'écran du clip le dit (« la vidéo reste sur le
  PC de … »).
- ⚠️ **Le son du PC est enregistré tel quel** (musique, appel vocal sur les enceintes).
- ⚠️ Le fichier contient un peu plus que le clip (de 30 à 60 s) : le lecteur ne joue que le bon passage.
- ⚠️ 40 clips gardés au plus ; les plus anciens non publiés sont effacés.

## Liens

- Fichiers concernés : `src/main/clips/`, `src/renderer/src/clips/clipRecorder.ts`, `src/shared/clips.ts`,
  `src/renderer/src/carnet/ClipScreen.tsx`
- Page de la doc : [Les clips](../fonctionnalites/clips.md) · [Carnet de jeux](../fonctionnalites/carnet.md)
